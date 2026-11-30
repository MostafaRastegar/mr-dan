/**
 * Counselor snapshot authorization and read-shape tests.
 *
 * Fakes implement the real read ports, so the use case runs without a
 * database: the ownership rail, per-student scoping, honest empty/failed
 * blocks, weak-chapter fallback and exam ordering.
 */

import { describe, expect, it } from "vitest";

import { GetStudentSnapshotUseCase } from "@/modules/advising/application/student-snapshot";
import { ForbiddenError } from "@/modules/advising/domain/errors";
import { iranDayKey, shiftDayKey, weekStartKey } from "@/modules/advising/domain/day-key";
import type {
  ExamResultDetail,
  SchoolGradeRow,
  WeeklyGoal,
} from "@/modules/advising/domain/models";
import { FakeUserRepository } from "../../../../test/fakes/advising";
import { FakeChapterRepository } from "../../../../test/fakes/advisor-program";
import { InMemoryStudentSnapshot } from "../../../../test/fakes/in-memory-student-snapshot";

const COUNSELOR_A = { id: "counselor-a", role: "counselor" as const };
const COUNSELOR_B = { id: "counselor-b", role: "counselor" as const };
const ADMIN = { id: "admin-1", role: "admin" as const };
const OPERATOR = { id: "operator-1", role: "operator" as const };
const STUDENT = { id: "student-s", role: "student" as const };
const OTHER_STUDENT = { id: "student-other", role: "student" as const };

async function makeUsers(): Promise<FakeUserRepository> {
  const users = new FakeUserRepository({
    groupNames: new Map(),
    groupCounts: new Map(),
  });
  for (const [id, role, counselorId] of [
    [COUNSELOR_A.id, "counselor", null],
    [COUNSELOR_B.id, "counselor", null],
    [ADMIN.id, "admin", null],
    [OPERATOR.id, "operator", null],
    [STUDENT.id, "student", COUNSELOR_A.id],
    [OTHER_STUDENT.id, "student", COUNSELOR_B.id],
    ["student-empty", "student", COUNSELOR_A.id],
  ] as const) {
    await users.create({
      id,
      username: id,
      email: null,
      role,
      fullName: id,
      grade: "دوازدهم",
      fieldOfStudy: "علوم تجربی",
      schoolName: null,
      groupId: null,
      counselorId,
      passwordHash: "x",
    });
  }
  return users;
}

function exam(
  examId: string,
  examDate: Date | null,
  taraz: number,
): ExamResultDetail {
  return {
    examId,
    examLabel: examId,
    examDate,
    taraz,
    subjectCount: 1,
    updatedAt: new Date(2026, 10, 1),
    note: null,
    rows: [
      {
        subject: "zist",
        volume: 3,
        percent: 70,
        wrongCount: 10,
        totalCount: 40,
        blankCount: 1,
        timeStatus: "ok",
        errorType: "conceptual",
        weakChapterIds: ["zist-12-1", "retired-chapter"],
      },
    ],
  };
}

function grade(id: string, term: string, subject: string, updatedAt: Date): SchoolGradeRow {
  return { id, term, subject, score: 18, maxScore: 20, updatedAt };
}

function week(studentId: string, weekKey: string, testsDone: number): WeeklyGoal {
  return {
    id: `${studentId}:${weekKey}`,
    studentId,
    weekKey,
    testsDone,
    completedBlocks: ["a", "b"],
    createdAt: new Date(2026, 10, 1),
    updatedAt: new Date(2026, 10, 1),
  };
}

function makeChapters(): FakeChapterRepository {
  const chapters = new FakeChapterRepository();
  chapters.seed([
    {
      id: "zist-12-1",
      subject: "zist",
      grade: "دوازدهم",
      field: "علوم تجربی",
      number: 1,
      title: "مولکول‌های اطلاعاتی",
      active: true,
    },
  ]);
  return chapters;
}

function currentWeek(offset: number): string {
  return shiftDayKey(weekStartKey(iranDayKey(new Date())), -7 * offset);
}

async function setup(options: { failExams?: boolean } = {}) {
  const users = await makeUsers();
  const store = new InMemoryStudentSnapshot(options);
  store.seed(STUDENT.id, {
    exams: [
      exam("exam-old", new Date("2026-09-25T00:00:00.000Z"), 5600),
      exam("exam-legacy", null, 5000),
      exam("exam-new", new Date("2026-11-20T00:00:00.000Z"), 6100),
    ],
    grades: {
      goalType: "termim",
      rows: [
        grade("g1", "نوبت اول", "zist", new Date(2026, 9, 2)),
        grade("g2", "نوبت اول", "shimi", new Date(2026, 9, 1)),
        grade("g3", "نوبت دوم", "zist", new Date(2026, 10, 2)),
      ],
    },
    weeks: [week(STUDENT.id, currentWeek(0), 120), week(STUDENT.id, currentWeek(1), 90)],
  });
  store.seed(OTHER_STUDENT.id, {
    exams: [exam("other-exam", new Date("2026-11-20T00:00:00.000Z"), 7000)],
    grades: {
      goalType: "both",
      rows: [grade("other-grade", "نوبت اول", "fizik", new Date(2026, 9, 2))],
    },
    weeks: [week(OTHER_STUDENT.id, currentWeek(0), 500)],
  });

  const useCase = new GetStudentSnapshotUseCase(
    users,
    store,
    store,
    store,
    makeChapters(),
  );
  return { useCase };
}

describe("student snapshot ownership", () => {
  it("lets the counselor of record read writable", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({ actor: COUNSELOR_A, studentId: STUDENT.id });
    expect(view.canWrite).toBe(true);
    if (view.exams.status !== "ok") throw new Error("exams must read");
    expect(view.exams.data.length).toBe(3);
  });

  it("rejects a counselor who is not the student's counselor", async () => {
    const { useCase } = await setup();
    await expect(
      useCase.execute({ actor: COUNSELOR_B, studentId: STUDENT.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rejects a student and an operator", async () => {
    const { useCase } = await setup();
    await expect(
      useCase.execute({ actor: STUDENT, studentId: STUDENT.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      useCase.execute({ actor: OPERATOR, studentId: STUDENT.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("gives admin a read-only view", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({ actor: ADMIN, studentId: STUDENT.id });
    expect(view.canWrite).toBe(false);
    if (view.exams.status !== "ok") throw new Error("exams must read");
    expect(view.exams.data.length).toBe(3);
  });
});

describe("student snapshot scoping and shape", () => {
  it("never returns another student's rows", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({ actor: COUNSELOR_A, studentId: STUDENT.id });
    if (view.exams.status !== "ok" || view.weeklyHistory.status !== "ok") {
      throw new Error("blocks must read");
    }
    const examIds = view.exams.data.map((row) => row.examId);
    expect(examIds).not.toContain("other-exam");
    expect(view.weeklyHistory.data).toHaveLength(2);
    expect(view.weeklyHistory.data.map((row) => row.testsDone)).not.toContain(500);
  });

  it("snapshot_empty: no exams, no grades, no weekly rows", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({
      actor: COUNSELOR_A,
      studentId: "student-empty",
    });
    expect(view.goalType).toBeNull();
    expect(view.exams).toEqual({ status: "ok", data: [] });
    expect(view.grades).toEqual({ status: "ok", data: [] });
    expect(view.weeklyHistory).toEqual({ status: "ok", data: [] });
  });

  it("reports a failed block honestly and keeps the others", async () => {
    const { useCase } = await setup({ failExams: true });
    const view = await useCase.execute({ actor: COUNSELOR_A, studentId: STUDENT.id });
    expect(view.exams).toEqual({ status: "failed" });
    expect(view.grades.status).toBe("ok");
    expect(view.weeklyHistory.status).toBe("ok");
  });

  it("falls back to the raw id for a missing weak chapter", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({ actor: COUNSELOR_A, studentId: STUDENT.id });
    if (view.exams.status !== "ok") throw new Error("exams must read");
    const row = view.exams.data[0].rows[0];
    expect(row.weakChapters).toEqual([
      { id: "zist-12-1", title: "مولکول‌های اطلاعاتی" },
      { id: "retired-chapter", title: "retired-chapter" },
    ]);
  });

  it("sorts newest exam first and the legacy null date last", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({ actor: COUNSELOR_A, studentId: STUDENT.id });
    if (view.exams.status !== "ok") throw new Error("exams must read");
    expect(view.exams.data.map((row) => row.examId)).toEqual([
      "exam-new",
      "exam-old",
      "exam-legacy",
    ]);
  });

  it("groups grades per term, newest term first", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({ actor: COUNSELOR_A, studentId: STUDENT.id });
    if (view.grades.status !== "ok") throw new Error("grades must read");
    expect(view.grades.data.map((term) => term.term)).toEqual([
      "نوبت دوم",
      "نوبت اول",
    ]);
    expect(view.grades.data[1].rows).toHaveLength(2);
  });
});
