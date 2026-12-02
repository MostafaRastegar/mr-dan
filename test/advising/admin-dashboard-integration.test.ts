/**
 * Admin-metrics integration tests against real Postgres.
 *
 * Skips when Postgres is unreachable. Rows are namespaced by `RUN` (usernames,
 * ingestion-run and exam ids) and removed afterwards.
 */

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "@/shared/prisma";
import { PrismaAdminMetricsRepository } from "@/modules/advising/infrastructure/prisma-admin-metrics";

const metrics = new PrismaAdminMetricsRepository();

const RUN = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const PASSWORD_HASH = `scrypt$16384$8$1$${"a".repeat(22)}$${"b".repeat(64)}`;
const createdUsernames: string[] = [];
const createdRunIds: string[] = [];
const createdExamIds: string[] = [];

let live = false;

beforeAll(async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    live = true;
  } catch {
    live = false;
  }
});

afterAll(async () => {
  if (live) {
    if (createdRunIds.length > 0) {
      await prisma.ingestionRun.deleteMany({
        where: { id: { in: createdRunIds } },
      });
    }
    if (createdExamIds.length > 0) {
      await prisma.exam.deleteMany({ where: { id: { in: createdExamIds } } });
    }
    if (createdUsernames.length > 0) {
      await prisma.user.deleteMany({
        where: { username: { in: createdUsernames } },
      });
    }
  }
  await prisma.$disconnect();
});

async function createUser(role: "student" | "counselor", label: string) {
  const username = `it-admin-metrics-${label}-${RUN}`;
  createdUsernames.push(username);
  return prisma.user.create({
    data: {
      username,
      email: null,
      passwordHash: PASSWORD_HASH,
      role,
      fullName: `متریک ${label}`,
      grade: role === "student" ? "دهم" : null,
      fieldOfStudy: role === "student" ? "ریاضی فیزیک" : null,
      schoolName: null,
      groupId: null,
      counselorId: null,
    },
    select: { id: true },
  });
}

async function createRun(label: string, status: string, startedAt: Date) {
  const id = `it-admin-metrics-${label}-${RUN}`;
  createdRunIds.push(id);
  return prisma.ingestionRun.create({
    data: { id, status, startedAt, chunkCount: 0, error: null, documentId: null },
    select: { id: true },
  });
}

async function createExam(label: string) {
  const exam = await prisma.exam.create({
    data: {
      code: `it-admin-metrics-${label}-${RUN}`,
      label: `آزمون ${label}`,
    },
    select: { id: true },
  });
  createdExamIds.push(exam.id);
  return exam;
}

describe("PrismaAdminMetricsRepository (real Postgres)", () => {
  it("counts users by role, including the freshly created ones", async () => {
    if (!live) return;

    await createUser("student", "student-1");
    await createUser("counselor", "counselor-1");

    const rows = await metrics.countUsersByRole();
    const byRole = new Map(rows.map((row) => [row.role, row.count]));

    expect(byRole.get("student")).toBeGreaterThanOrEqual(1);
    expect(byRole.get("counselor")).toBeGreaterThanOrEqual(1);
    for (const [role, count] of byRole) {
      expect(["student", "counselor", "admin", "operator"]).toContain(role);
      expect(count).toBeGreaterThan(0);
    }
  });

  it("returns failed runs newest-first, respects the limit and ignores other statuses", async () => {
    if (!live) return;

    const first = await createRun("run-1", "failed", new Date("2031-01-01T09:00:00.000Z"));
    const second = await createRun("run-2", "failed", new Date("2031-01-01T10:00:00.000Z"));
    await createRun("run-3", "failed", new Date("2031-01-01T08:00:00.000Z"));
    await createRun("run-4", "succeeded", new Date("2031-01-01T11:00:00.000Z"));

    const result = await metrics.failedIngestionRuns(2);

    expect(result.recent.map((run) => run.id)).toEqual([second.id, first.id]);
    expect(result.recent.every((run) => run.status === "failed")).toBe(true);
    expect(result.failedCount).toBeGreaterThanOrEqual(3);
  });

  it("counts coverage for students only, ignoring non-student rows", async () => {
    if (!live) return;

    const before = await metrics.countStudentCoverage();

    const student = await createUser("student", "coverage-student");
    const counselor = await createUser("counselor", "coverage-counselor");
    const exam = await createExam("coverage");

    await prisma.studentExamResult.createMany({
      data: [
        { studentId: student.id, examId: exam.id, taraz: 1000 },
        { studentId: counselor.id, examId: exam.id, taraz: 1000 },
      ],
    });

    const after = await metrics.countStudentCoverage();

    expect(after.students).toBe(before.students + 1);
    expect(after.withExams).toBe(before.withExams + 1);
  });

  it("supervision snapshot counts student gaps only and excludes stale non-student rows", async () => {
    if (!live) return;

    const before = await metrics.readSupervisionSnapshot({ name: "" });

    const counselorA = await createUser("counselor", "supervision-a");
    const counselorB = await createUser("counselor", "supervision-b");
    const withPlan = await createUser("student", "supervision-with-plan");
    const withoutPlan = await createUser("student", "supervision-without-plan");
    await createUser("student", "supervision-unassigned");
    const staleNonStudent = await createUser("counselor", "supervision-stale");

    await prisma.studyPlan.create({
      data: { studentId: withPlan.id, counselorId: counselorA.id },
    });
    await prisma.user.update({
      where: { id: withPlan.id },
      data: { counselorId: counselorA.id },
    });
    await prisma.user.update({
      where: { id: withoutPlan.id },
      data: { counselorId: counselorA.id },
    });
    // A non-student row with a stale counselorId must never count.
    await prisma.user.update({
      where: { id: staleNonStudent.id },
      data: { counselorId: counselorB.id },
    });
    await prisma.homework.create({
      data: {
        studentId: withoutPlan.id,
        title: "عقب‌افتاده",
        subject: null,
        priority: 2,
        deadline: new Date("2020-01-01T00:00:00.000Z"),
        completedAt: null,
      },
    });

    const after = await metrics.readSupervisionSnapshot({ name: "" });
    const rowA = after.counselors.find((row) => row.id === counselorA.id);
    const rowB = after.counselors.find((row) => row.id === counselorB.id);

    expect(after.studentsWithoutCounselor).toBe(
      before.studentsWithoutCounselor + 1,
    );
    expect(after.studentsWithoutPlan).toBe(before.studentsWithoutPlan + 1);
    // B and the stale non-student counselor both legitimately have zero students.
    expect(after.counselorsWithoutStudents).toBe(
      before.counselorsWithoutStudents + 2,
    );
    const staleRow = after.counselors.find(
      (row) => row.id === staleNonStudent.id,
    );
    expect(staleRow).toMatchObject({
      studentCount: 0,
      studentsWithoutPlan: 0,
      hasOverdueHomework: false,
    });
    expect(rowA).toMatchObject({
      studentCount: 2,
      studentsWithoutPlan: 1,
      hasOverdueHomework: true,
    });
    expect(rowB).toMatchObject({
      studentCount: 0,
      studentsWithoutPlan: 0,
      hasOverdueHomework: false,
    });

    // Name search is DB-level and never touches the gap counters.
    const filtered = await metrics.readSupervisionSnapshot({
      name: "متریک supervision-a",
    });
    expect(filtered.counselors.map((row) => row.id)).toContain(counselorA.id);
    expect(filtered.counselors.map((row) => row.id)).not.toContain(counselorB.id);
    expect(filtered.studentsWithoutCounselor).toBe(after.studentsWithoutCounselor);
    expect(filtered.studentsWithoutPlan).toBe(after.studentsWithoutPlan);
  });
});
