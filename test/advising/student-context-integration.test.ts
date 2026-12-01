/**
 * Student-context integration against real Postgres (skipped when unreachable).
 *
 * Proves the aggregator assembles every block for one student only, and that
 * `listForExams` is a real batch read: requested ids only, and empty ids short
 * circuits without a query.
 */

import { randomUUID } from "node:crypto";

import { afterAll, describe, expect, it, vi } from "vitest";

import { prisma } from "@/shared/prisma";
import { iranDayKey, weekStartKey } from "@/modules/advising/domain/day-key";
import { GetStudentContextUseCase } from "@/modules/advising/application/student-context";
import { GetStudentStudyPlanUseCase } from "@/modules/advising/application/study-plan";
import { ListHomeworkUseCase } from "@/modules/advising/application/homework";
import { GetNutritionOverviewUseCase } from "@/modules/advising/application/nutrition";
import { GetDayBudgetUseCase } from "@/modules/advising/application/free-time";
import { PrismaUserRepository } from "@/modules/advising/infrastructure/prisma-user-repository";
import { PrismaExamEntryRepository } from "@/modules/advising/infrastructure/prisma-exam-entry-repository";
import { PrismaSchoolGradeRepository } from "@/modules/advising/infrastructure/prisma-school-grade-repository";
import { PrismaWeeklyGoalRepository } from "@/modules/advising/infrastructure/prisma-weekly-goal-repository";
import { PrismaChapterRepository } from "@/modules/advising/infrastructure/prisma-chapter-repository";
import { PrismaExamBudgetRepository } from "@/modules/advising/infrastructure/prisma-exam-budget-repository";
import { PrismaScheduleRepository } from "@/modules/advising/infrastructure/prisma-schedule-repository";
import { PrismaHomeworkRepository } from "@/modules/advising/infrastructure/prisma-homework-repository";
import { PrismaFreeTimeBudgetRepository } from "@/modules/advising/infrastructure/prisma-free-time-budget-repository";
import { PrismaHomeworkPlanRepository } from "@/modules/advising/infrastructure/prisma-homework-plan-repository";
import { PrismaMealPlanRepository } from "@/modules/advising/infrastructure/prisma-meal-plan-repository";
import { PrismaStudyPlanRepository } from "@/modules/advising/infrastructure/prisma-study-plan-repository";
import { PrismaSchoolProgramRepository } from "@/modules/advising/infrastructure/prisma-school-program-repository";

const live = await (async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
})();
const EXAM_PREFIX = "__test_context_exam__";
const USER_PREFIX = "__test_context_user__";
const DAY = "2026-11-25";

async function makeUser(
  role: "student" | "counselor",
  counselorId: string | null = null,
): Promise<string> {
  const user = await prisma.user.create({
    data: {
      username: `${USER_PREFIX}${randomUUID()}`,
      passwordHash: "x",
      role,
      fullName: "test",
      counselorId,
    },
    select: { id: true },
  });
  return user.id;
}

async function makeExam(label: string): Promise<string> {
  const exam = await prisma.exam.create({
    data: {
      code: `${EXAM_PREFIX}${randomUUID()}`,
      label,
      grade: "دوازدهم",
      field: "علوم تجربی",
      examDate: new Date("2026-11-20T00:00:00+03:30"),
      publisher: "test",
    },
    select: { id: true },
  });
  return exam.id;
}

function makeContext(): GetStudentContextUseCase {
  const users = new PrismaUserRepository();
  const examEntries = new PrismaExamEntryRepository();
  const schoolGrades = new PrismaSchoolGradeRepository();
  const goals = new PrismaWeeklyGoalRepository();
  const chapters = new PrismaChapterRepository();
  const examBudgets = new PrismaExamBudgetRepository();
  const schedule = new PrismaScheduleRepository();
  const homework = new PrismaHomeworkRepository();
  const budget = new PrismaFreeTimeBudgetRepository();
  const homeworkPlans = new PrismaHomeworkPlanRepository();
  const mealPlans = new PrismaMealPlanRepository();

  return new GetStudentContextUseCase(
    users,
    examEntries,
    schoolGrades,
    goals,
    chapters,
    examBudgets,
    new GetStudentStudyPlanUseCase(
      users,
      new PrismaStudyPlanRepository(),
      new PrismaSchoolProgramRepository(),
      schedule,
      goals,
    ),
    new ListHomeworkUseCase(users, homework),
    new GetNutritionOverviewUseCase(users, mealPlans),
    new GetDayBudgetUseCase(users, schedule, homework, budget, homeworkPlans),
  );
}

afterAll(async () => {
  if (live) {
    await prisma.user.deleteMany({ where: { username: { startsWith: USER_PREFIX } } });
    await prisma.exam.deleteMany({ where: { code: { startsWith: EXAM_PREFIX } } });
  }
  await prisma.$disconnect();
});

describe.skipIf(!live)("student context integration", () => {
  it("assembles every block for one student only", async () => {
    const counselorId = await makeUser("counselor");
    const studentId = await makeUser("student", counselorId);
    const otherStudentId = await makeUser("student", counselorId);
    const examId = await makeExam("context exam");
    const otherExamId = await makeExam("other context exam");

    await prisma.examSubjectBudget.createMany({
      data: [
        {
          examId,
          subject: "zist",
          volume: 1,
          kind: "budget",
          topic: "فصل ۱",
          status: "confirmed",
          sortOrder: 0,
        },
        {
          examId,
          subject: "zist",
          volume: 2,
          kind: "budget",
          topic: "فصل ۲",
          status: "confirmed",
          sortOrder: 1,
        },
      ],
    });
    await prisma.examSubjectWeight.createMany({
      data: [
        { examId, subject: "zist", weight: 4 },
        { examId, subject: "shimi", weight: 3 },
      ],
    });
    await prisma.studentExamResult.create({ data: { studentId, examId, taraz: 6100 } });
    await prisma.studentExamResult.create({
      data: { studentId: otherStudentId, examId: otherExamId, taraz: 7000 },
    });
    await prisma.schoolGrade.create({
      data: { studentId, term: "نوبت اول", subject: "zist", score: 18, maxScore: 20 },
    });
    await prisma.weeklyGoal.create({
      data: {
        studentId,
        weekKey: weekStartKey(iranDayKey(new Date())),
        testsDone: 120,
        completedBlocks: ["a", "b"],
      },
    });
    await prisma.homework.create({
      data: {
        studentId,
        title: "تمرین زمینه",
        priority: 2,
        deadline: new Date("2026-12-01T00:00:00.000Z"),
      },
    });
    await prisma.studyPlan.create({
      data: { studentId, counselorId, testsTarget: 100 },
    });

    const view = await makeContext().execute({
      actor: { id: counselorId, role: "counselor" },
      studentId,
      dayKey: DAY,
    });

    expect(view.canWrite).toBe(true);
    expect(view.plan.plan?.studentId).toBe(studentId);
    if (view.exams.status !== "ok") throw new Error("exams must read");
    expect(view.exams.data.map((row) => row.examId)).toEqual([examId]);
    if (view.grades.status !== "ok") throw new Error("grades must read");
    expect(view.grades.data[0].rows.map((row) => row.subject)).toEqual(["zist"]);
    if (view.weeklyHistory.status !== "ok") throw new Error("weeks must read");
    expect(view.weeklyHistory.data[0].testsDone).toBe(120);
    if (view.homework.status !== "ok") throw new Error("homework must read");
    expect(view.homework.data.items.map((item) => item.title)).toEqual(["تمرین زمینه"]);
    expect(view.nutrition.status).toBe("ok");
    expect(view.freeTime.status).toBe("ok");
    if (view.examContexts.status !== "ok") throw new Error("contexts must read");
    expect(view.examContexts.data.map((row) => row.examId)).toEqual([examId]);
    expect(view.examContexts.data[0].budgets).toHaveLength(2);
    expect(view.examContexts.data[0].weights).toHaveLength(2);
  });

  it("listForExams reads exactly the requested ids and short-circuits empty", async () => {
    const examId = await makeExam("batch exam");
    const otherExamId = await makeExam("unrequested exam");
    const rowlessExamId = await makeExam("rowless exam");
    await prisma.examSubjectBudget.create({
      data: {
        examId,
        subject: "zist",
        volume: null,
        kind: "budget",
        status: "confirmed",
        sortOrder: 0,
      },
    });
    const repo = new PrismaExamBudgetRepository();

    const empty = await repo.listForExams([]);
    expect(empty).toEqual([]);

    const findMany = vi.spyOn(prisma.examSubjectBudget, "findMany");
    await repo.listForExams([]);
    expect(findMany).not.toHaveBeenCalled();
    findMany.mockRestore();

    const rows = await repo.listForExams([examId]);
    expect(rows.map((row) => row.examId)).toEqual([examId]);
    expect(rows.map((row) => row.examId)).not.toContain(otherExamId);
    expect(rows[0].budgets).toHaveLength(1);
    expect(rows[0].weights).toEqual([]);

    // A requested exam with zero budget/weight rows is present, not dropped.
    const withRowless = await repo.listForExams([examId, rowlessExamId]);
    expect(withRowless.map((row) => row.examId).sort()).toEqual(
      [examId, rowlessExamId].sort(),
    );
    const rowless = withRowless.find((row) => row.examId === rowlessExamId);
    expect(rowless?.budgets).toEqual([]);
    expect(rowless?.weights).toEqual([]);
  });
});
