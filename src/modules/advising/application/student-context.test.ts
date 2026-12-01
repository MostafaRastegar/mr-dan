/**
 * Student-context authorization and read-shape tests.
 *
 * Fakes implement the real read ports and the four read use cases stay real, so
 * the aggregator runs without a database: the ownership rail, per-student
 * scoping, honest empty/failed blocks, the plan anchor, weak-chapter fallback,
 * exam ordering and the joined budget/weight block.
 */

import { describe, expect, it, vi } from "vitest";

import { GetStudentContextUseCase } from "@/modules/advising/application/student-context";
import { GetStudentStudyPlanUseCase } from "@/modules/advising/application/study-plan";
import { ListHomeworkUseCase } from "@/modules/advising/application/homework";
import { GetNutritionOverviewUseCase } from "@/modules/advising/application/nutrition";
import { GetDayBudgetUseCase } from "@/modules/advising/application/free-time";
import { ForbiddenError } from "@/modules/advising/domain/errors";
import { iranDayKey, shiftDayKey, weekStartKey } from "@/modules/advising/domain/day-key";
import type {
  ExamContext,
  ExamResultDetail,
  SchoolGradeRow,
  StudyPlan,
  WeeklyGoal,
} from "@/modules/advising/domain/models";
import { FakeUserRepository } from "../../../../test/fakes/advising";
import {
  FakeChapterRepository,
  FakeSchoolProgramRepository,
  FakeStudyPlanRepository,
} from "../../../../test/fakes/advisor-program";
import {
  FakeFreeTimeBudgetRepository,
  FakeHomeworkPlanRepository,
  FakeHomeworkRepository,
  FakeScheduleRepository,
} from "../../../../test/fakes/planning";
import { FakeMealPlanRepository } from "../../../../test/fakes/nutrition-leisure";
import { FakeWeeklyGoalRepository } from "../../../../test/fakes/weekly-goal";
import { InMemoryStudentSnapshot } from "../../../../test/fakes/in-memory-student-snapshot";

const DAY = "2026-11-25";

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

function examContext(examId: string, budgets: number, weights: number): ExamContext {
  return {
    examId,
    budgets: Array.from({ length: budgets }, (_, index) => ({
      id: `${examId}-budget-${index}`,
      subject: "zist",
      volume: index + 1,
      kind: "budget" as const,
      topic: null,
      pagesFrom: null,
      pagesTo: null,
      status: "confirmed" as const,
      sortOrder: index,
    })),
    weights: Array.from({ length: weights }, (_, index) => ({
      subject: ["zist", "shimi"][index] ?? "zist",
      weight: 4 - index,
    })),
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

function studyPlan(studentId: string, counselorId: string): StudyPlan {
  return {
    id: `plan-${studentId}`,
    studentId,
    counselorId,
    testsTarget: 100,
    entries: [],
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

async function setup(
  options: { failExams?: boolean; failExamBudgets?: boolean } = {},
) {
  const users = await makeUsers();
  const snapshot = new InMemoryStudentSnapshot(options);
  snapshot.seed(STUDENT.id, {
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
    examContexts: [
      examContext("exam-new", 2, 2),
      examContext("exam-old", 1, 1),
    ],
  });
  snapshot.seed(OTHER_STUDENT.id, {
    exams: [exam("other-exam", new Date("2026-11-20T00:00:00.000Z"), 7000)],
    grades: {
      goalType: "both",
      rows: [grade("other-grade", "نوبت اول", "fizik", new Date(2026, 9, 2))],
    },
    weeks: [week(OTHER_STUDENT.id, currentWeek(0), 500)],
    examContexts: [examContext("other-exam", 5, 5)],
  });

  const plans = new FakeStudyPlanRepository();
  plans.seed([studyPlan(STUDENT.id, COUNSELOR_A.id)]);
  const schoolProgram = new FakeSchoolProgramRepository();
  const schedule = new FakeScheduleRepository();
  const goals = new FakeWeeklyGoalRepository();
  const homework = new FakeHomeworkRepository();
  const budget = new FakeFreeTimeBudgetRepository();
  const homeworkPlans = new FakeHomeworkPlanRepository();
  const mealPlans = new FakeMealPlanRepository();

  budget.seed(STUDENT.id, DAY, 120);
  budget.seed(OTHER_STUDENT.id, DAY, 30);
  await homework.create({
    studentId: STUDENT.id,
    title: "تمرین ریاضی",
    priority: 2,
    deadline: new Date("2026-12-01T00:00:00.000Z"),
  });
  await homework.create({
    studentId: OTHER_STUDENT.id,
    title: "تکلیف دیگری",
    priority: 1,
    deadline: new Date("2026-12-01T00:00:00.000Z"),
  });
  await mealPlans.upsert({
    studentId: STUDENT.id,
    dayKey: DAY,
    targetCalories: 2000,
    meals: [],
  });

  const useCase = new GetStudentContextUseCase(
    users,
    snapshot,
    snapshot,
    snapshot,
    makeChapters(),
    snapshot,
    new GetStudentStudyPlanUseCase(users, plans, schoolProgram, schedule, goals),
    new ListHomeworkUseCase(users, homework),
    new GetNutritionOverviewUseCase(users, mealPlans),
    new GetDayBudgetUseCase(users, schedule, homework, budget, homeworkPlans),
  );
  return { useCase, snapshot };
}

describe("student context ownership", () => {
  it("ownership: counselor of record reads writable, admin read-only, everyone else forbidden", async () => {
    const { useCase } = await setup();

    const owner = await useCase.execute({ actor: COUNSELOR_A, studentId: STUDENT.id });
    expect(owner.canWrite).toBe(true);
    if (owner.exams.status !== "ok") throw new Error("exams must read");
    expect(owner.exams.data.length).toBe(3);

    const admin = await useCase.execute({ actor: ADMIN, studentId: STUDENT.id });
    expect(admin.canWrite).toBe(false);
    if (admin.exams.status !== "ok") throw new Error("exams must read");
    expect(admin.exams.data.length).toBe(3);

    await expect(
      useCase.execute({ actor: COUNSELOR_B, studentId: STUDENT.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      useCase.execute({ actor: STUDENT, studentId: STUDENT.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      useCase.execute({ actor: OPERATOR, studentId: STUDENT.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("ownership: rejects before any block read", async () => {
    const { useCase, snapshot } = await setup();
    const examsRead = vi.spyOn(snapshot, "listResultsWithRows");

    await expect(
      useCase.execute({ actor: COUNSELOR_B, studentId: STUDENT.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(examsRead).not.toHaveBeenCalled();
  });
});

describe("student context self_scoped", () => {
  it("self_scoped: never returns another student's rows in any block", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({
      actor: COUNSELOR_A,
      studentId: STUDENT.id,
      dayKey: DAY,
    });

    if (
      view.exams.status !== "ok" ||
      view.weeklyHistory.status !== "ok" ||
      view.homework.status !== "ok" ||
      view.examContexts.status !== "ok"
    ) {
      throw new Error("blocks must read");
    }
    expect(view.exams.data.map((row) => row.examId)).not.toContain("other-exam");
    expect(view.weeklyHistory.data.map((row) => row.testsDone)).not.toContain(500);
    expect(view.homework.data.items.map((item) => item.title)).toEqual([
      "تمرین ریاضی",
    ]);
    expect(view.examContexts.data.map((row) => row.examId)).not.toContain("other-exam");
  });
});

describe("student context shape", () => {
  it("whole_picture: one call returns plan, exams, grades, weekly, homework, nutrition, free time and exam contexts", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({
      actor: COUNSELOR_A,
      studentId: STUDENT.id,
      dayKey: DAY,
    });

    expect(view.plan.plan?.studentId).toBe(STUDENT.id);
    expect(view.exams.status).toBe("ok");
    expect(view.grades.status).toBe("ok");
    expect(view.weeklyHistory.status).toBe("ok");
    expect(view.homework.status).toBe("ok");
    expect(view.nutrition.status).toBe("ok");
    expect(view.freeTime.status).toBe("ok");
    expect(view.examContexts.status).toBe("ok");

    if (view.examContexts.status !== "ok") throw new Error("contexts must read");
    expect(
      view.examContexts.data.map((row) => [
        row.examId,
        row.budgets.length,
        row.weights.length,
      ]),
    ).toEqual([
      ["exam-legacy", 0, 0],
      ["exam-new", 2, 2],
      ["exam-old", 1, 1],
    ]);

    if (view.homework.status !== "ok" || view.freeTime.status !== "ok") {
      throw new Error("read blocks must read");
    }
    expect(view.homework.data.items).toHaveLength(1);
    expect(view.freeTime.data.freeMinutes).toBe(120);
  });

  it("context_empty: a student with no data gets valid empties, never a throw", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({
      actor: COUNSELOR_A,
      studentId: "student-empty",
      dayKey: DAY,
    });

    expect(view.goalType).toBeNull();
    expect(view.plan.plan).toBeNull();
    expect(view.exams).toEqual({ status: "ok", data: [] });
    expect(view.grades).toEqual({ status: "ok", data: [] });
    expect(view.weeklyHistory).toEqual({ status: "ok", data: [] });
    expect(view.examContexts).toEqual({ status: "ok", data: [] });
    if (view.homework.status !== "ok") throw new Error("homework must read");
    expect(view.homework.data.items).toEqual([]);
    if (view.nutrition.status !== "ok") throw new Error("nutrition must read");
    expect(view.nutrition.data.energy).toBeNull();
    expect(view.nutrition.data.todayPlan).toBeNull();
    expect(view.nutrition.data.profile.weightKg).toBeNull();
    if (view.freeTime.status !== "ok") throw new Error("free time must read");
    expect(view.freeTime.data.freeMinutes).toBeNull();
  });

  it("falls back to the raw id for a missing weak chapter", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({
      actor: COUNSELOR_A,
      studentId: STUDENT.id,
      dayKey: DAY,
    });
    if (view.exams.status !== "ok") throw new Error("exams must read");
    const row = view.exams.data[0].rows[0];
    expect(row.weakChapters).toEqual([
      { id: "zist-12-1", title: "مولکول‌های اطلاعاتی" },
      { id: "retired-chapter", title: "retired-chapter" },
    ]);
  });

  it("sorts newest exam first and the legacy null date last", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({
      actor: COUNSELOR_A,
      studentId: STUDENT.id,
      dayKey: DAY,
    });
    if (view.exams.status !== "ok") throw new Error("exams must read");
    expect(view.exams.data.map((row) => row.examId)).toEqual([
      "exam-new",
      "exam-old",
      "exam-legacy",
    ]);
  });

  it("groups grades per term, newest term first", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({
      actor: COUNSELOR_A,
      studentId: STUDENT.id,
      dayKey: DAY,
    });
    if (view.grades.status !== "ok") throw new Error("grades must read");
    expect(view.grades.data.map((term) => term.term)).toEqual([
      "نوبت دوم",
      "نوبت اول",
    ]);
    expect(view.grades.data[1].rows).toHaveLength(2);
  });
});

describe("student context block_failure", () => {
  it("block_failure: a failed budget read fails only that block, karname stays ok", async () => {
    const { useCase } = await setup({ failExamBudgets: true });
    const view = await useCase.execute({
      actor: COUNSELOR_A,
      studentId: STUDENT.id,
      dayKey: DAY,
    });
    expect(view.examContexts).toEqual({ status: "failed" });
    expect(view.exams.status).toBe("ok");
    expect(view.grades.status).toBe("ok");
    expect(view.weeklyHistory.status).toBe("ok");
    expect(view.homework.status).toBe("ok");
    expect(view.nutrition.status).toBe("ok");
    expect(view.freeTime.status).toBe("ok");
  });

  it("block_failure: a failed karname read keeps the other blocks", async () => {
    const { useCase } = await setup({ failExams: true });
    const view = await useCase.execute({
      actor: COUNSELOR_A,
      studentId: STUDENT.id,
      dayKey: DAY,
    });
    expect(view.exams).toEqual({ status: "failed" });
    expect(view.examContexts).toEqual({ status: "failed" });
    expect(view.grades.status).toBe("ok");
    expect(view.weeklyHistory.status).toBe("ok");
    expect(view.homework.status).toBe("ok");
  });

  it("block_failure: an empty block stays ok [], distinct from failed", async () => {
    const { useCase } = await setup();
    const view = await useCase.execute({
      actor: COUNSELOR_A,
      studentId: "student-empty",
      dayKey: DAY,
    });
    expect(view.exams).toEqual({ status: "ok", data: [] });
    expect(view.exams).not.toEqual({ status: "failed" });
  });
});

describe("student context plan_anchor", () => {
  it("plan_anchor: a plan-read failure propagates instead of becoming a failed block", async () => {
    const anchor = {
      execute: vi.fn().mockRejectedValue(new Error("plan read failed")),
    };
    const users = await makeUsers();
    const snapshot = new InMemoryStudentSnapshot();
    const context = new GetStudentContextUseCase(
      users,
      snapshot,
      snapshot,
      snapshot,
      makeChapters(),
      snapshot,
      anchor,
      { execute: vi.fn() },
      { execute: vi.fn() },
      { execute: vi.fn() },
    );

    await expect(
      context.execute({ actor: COUNSELOR_A, studentId: STUDENT.id }),
    ).rejects.toThrow("plan read failed");
    expect(anchor.execute).toHaveBeenCalledTimes(1);
  });
});
