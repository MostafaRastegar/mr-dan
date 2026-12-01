/**
 * Snapshot adapter integration against real Postgres (skipped when unreachable).
 *
 * Proves `listResultsWithRows` maps the schema faithfully: subject rows with
 * typed `timeStatus`/`errorType`, `weakChapterIds`, taraz and note, per-student
 * scoping, and newest-updated first.
 */

import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "@/shared/prisma";
import { PrismaExamEntryRepository } from "@/modules/advising/infrastructure/prisma-exam-entry-repository";

let live = false;
const EXAM_PREFIX = "__test_snapshot_exam__";
const USER_PREFIX = "__test_snapshot_user__";

async function makeStudent(): Promise<string> {
  const user = await prisma.user.create({
    data: {
      username: `${USER_PREFIX}${randomUUID()}`,
      passwordHash: "x",
      role: "student",
      fullName: "test",
    },
    select: { id: true },
  });
  return user.id;
}

async function makeExam(label: string, examDate: Date | null): Promise<string> {
  const exam = await prisma.exam.create({
    data: {
      code: `${EXAM_PREFIX}${randomUUID()}`,
      label,
      grade: "دوازدهم",
      field: "علوم تجربی",
      examDate,
      publisher: "test",
    },
    select: { id: true },
  });
  return exam.id;
}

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
    await prisma.exam.deleteMany({ where: { code: { startsWith: EXAM_PREFIX } } });
    await prisma.user.deleteMany({ where: { username: { startsWith: USER_PREFIX } } });
  }
  await prisma.$disconnect();
});

describe("student snapshot adapter", () => {
  it("maps subject rows, weak-chapter ids and taraz per student", async () => {
    if (!live) return;
    const studentId = await makeStudent();
    const otherStudentId = await makeStudent();
    const oldExamId = await makeExam("old occurrence", new Date("2026-10-01T00:00:00+03:30"));
    const newExamId = await makeExam("new occurrence", null);
    const repo = new PrismaExamEntryRepository();

    await prisma.studentExamResult.create({
      data: {
        studentId,
        examId: oldExamId,
        taraz: 5000,
        note: "یادداشت",
        subjectResults: {
          create: [
            {
              subject: "zist",
              volume: 3,
              percent: 70,
              wrongCount: 10,
              totalCount: 40,
              blankCount: 1,
              timeStatus: "ok",
              errorType: "conceptual",
              weakChapterIds: ["zist-12-1"],
            },
            {
              subject: "zist",
              volume: 2,
              percent: 40,
              timeStatus: "low",
              errorType: null,
              weakChapterIds: [],
            },
          ],
        },
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    await prisma.studentExamResult.create({
      data: { studentId, examId: newExamId, taraz: 6100 },
    });
    await prisma.studentExamResult.create({
      data: { studentId: otherStudentId, examId: oldExamId, taraz: 7000 },
    });

    const rows = await repo.listResultsWithRows(studentId);

    expect(rows.map((row) => row.taraz)).toEqual([6100, 5000]);
    expect(rows.map((row) => row.taraz)).not.toContain(7000);
    expect(rows[1].examDate).toEqual(new Date("2026-10-01T00:00:00+03:30"));
    expect(rows[0].examDate).toBeNull();
    expect(rows[1]).toMatchObject({
      examLabel: "old occurrence",
      note: "یادداشت",
      subjectCount: 2,
    });
    expect(rows[1].rows).toEqual([
      {
        subject: "zist",
        volume: 2,
        percent: 40,
        wrongCount: null,
        totalCount: null,
        blankCount: null,
        timeStatus: "low",
        errorType: null,
        weakChapterIds: [],
      },
      {
        subject: "zist",
        volume: 3,
        percent: 70,
        wrongCount: 10,
        totalCount: 40,
        blankCount: 1,
        timeStatus: "ok",
        errorType: "conceptual",
        weakChapterIds: ["zist-12-1"],
      },
    ]);
  });

  it("keeps the newest updated result first", async () => {
    if (!live) return;
    const studentId = await makeStudent();
    const firstExamId = await makeExam("first", new Date("2026-10-15T00:00:00+03:30"));
    const secondExamId = await makeExam("second", new Date("2026-09-15T00:00:00+03:30"));
    const repo = new PrismaExamEntryRepository();

    await prisma.studentExamResult.create({
      data: { studentId, examId: firstExamId, taraz: 5000 },
    });
    await prisma.studentExamResult.create({
      data: { studentId, examId: secondExamId, taraz: 6000 },
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    await prisma.studentExamResult.update({
      where: { studentId_examId: { studentId, examId: firstExamId } },
      data: { taraz: 5001 },
    });

    const rows = await repo.listResultsWithRows(studentId);
    expect(rows.map((row) => row.examId)).toEqual([firstExamId, secondExamId]);
  });
});
