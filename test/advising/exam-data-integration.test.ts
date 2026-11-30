/**
 * Exam-data integration against real Postgres (skipped when unreachable).
 *
 * Proves the FK cascades, the unique `(studentId, examId)` upsert with
 * replace-not-duplicate subject rows, the SchoolGrade unique key, and the
 * budget-scoped chapter query.
 */

import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "@/shared/prisma";
import { chaptersForExam } from "@/modules/advising/application/exam-entry";
import { PrismaChapterRepository } from "@/modules/advising/infrastructure/prisma-chapter-repository";
import { PrismaExamBudgetRepository } from "@/modules/advising/infrastructure/prisma-exam-budget-repository";
import { PrismaExamEntryRepository } from "@/modules/advising/infrastructure/prisma-exam-entry-repository";
import { PrismaSchoolGradeRepository } from "@/modules/advising/infrastructure/prisma-school-grade-repository";

let live = false;
const PREFIX = "__test_exam__";
const USER_PREFIX = "__test_exam_user__";

async function makeUser(): Promise<string> {
  const user = await prisma.user.create({
    data: {
      username: `${USER_PREFIX}${randomUUID()}`,
      email: null,
      passwordHash: "x",
      role: "student",
      fullName: "test",
      grade: "دوازدهم",
      fieldOfStudy: "علوم تجربی",
    },
    select: { id: true },
  });
  return user.id;
}

async function makeExam(): Promise<string> {
  const exam = await prisma.exam.create({
    data: {
      code: `${PREFIX}${randomUUID()}`,
      label: "test occurrence",
      grade: "دوازدهم",
      field: "علوم تجربی",
      examDate: new Date("2026-10-30T00:00:00+03:30"),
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
    await prisma.exam.deleteMany({ where: { code: { startsWith: PREFIX } } });
    await prisma.user.deleteMany({ where: { username: { startsWith: USER_PREFIX } } });
    await prisma.chapter.deleteMany({ where: { subject: PREFIX } });
  }
  await prisma.$disconnect();
});

describe("exam-data integration", () => {
  it("cascades budgets, weights, results and subject rows from an exam", async () => {
    if (!live) return;
    const examId = await makeExam();
    const studentId = await makeUser();
    await prisma.examSubjectBudget.create({
      data: { examId, subject: "zist", volume: 3, kind: "budget", status: "confirmed" },
    });
    await prisma.examSubjectWeight.create({ data: { examId, subject: "zist", weight: 5 } });
    const result = await prisma.studentExamResult.create({
      data: { studentId, examId, taraz: 5000 },
      select: { id: true },
    });
    await prisma.studentExamSubjectResult.create({
      data: {
        resultId: result.id,
        subject: "zist",
        volume: 3,
        percent: 40,
        timeStatus: "ok",
        weakChapterIds: [],
      },
    });

    await prisma.exam.delete({ where: { id: examId } });

    expect(await prisma.examSubjectBudget.count({ where: { examId } })).toBe(0);
    expect(await prisma.examSubjectWeight.count({ where: { examId } })).toBe(0);
    expect(await prisma.studentExamResult.count({ where: { examId } })).toBe(0);
    expect(
      await prisma.studentExamSubjectResult.count({ where: { resultId: result.id } }),
    ).toBe(0);
    await prisma.user.delete({ where: { id: studentId } });
  });

  it("updates one result and replaces its subject rows on re-save", async () => {
    if (!live) return;
    const examId = await makeExam();
    const studentId = await makeUser();
    const repo = new PrismaExamEntryRepository();

    const first = await repo.saveResult({
      studentId,
      examId,
      taraz: 5000,
      note: null,
      rows: [
        {
          subject: "zist",
          volume: 3,
          percent: 40,
          wrongCount: 10,
          totalCount: 30,
          blankCount: 2,
          timeStatus: "ok",
          errorType: null,
          weakChapterIds: [],
        },
        {
          subject: "zist",
          volume: 2,
          percent: 50,
          wrongCount: null,
          totalCount: null,
          blankCount: null,
          timeStatus: "ok",
          errorType: null,
          weakChapterIds: [],
        },
      ],
    });
    const second = await repo.saveResult({
      studentId,
      examId,
      taraz: 5100,
      note: "ok",
      rows: [
        {
          subject: "zist",
          volume: 3,
          percent: 60,
          wrongCount: 5,
          totalCount: 30,
          blankCount: 0,
          timeStatus: "low",
          errorType: "conceptual",
          weakChapterIds: [],
        },
      ],
    });

    expect(second.resultId).toBe(first.resultId);
    expect(await prisma.studentExamResult.count({ where: { studentId, examId } })).toBe(1);
    expect(
      await prisma.studentExamSubjectResult.count({ where: { resultId: first.resultId } }),
    ).toBe(1);
    await prisma.exam.delete({ where: { id: examId } });
    await prisma.user.delete({ where: { id: studentId } });
  });

  it("keeps one SchoolGrade per (student, term, subject)", async () => {
    if (!live) return;
    const studentId = await makeUser();
    const repo = new PrismaSchoolGradeRepository();

    await repo.upsert({ studentId, term: "نوبت اول ۱۴۰۵–۱۴۰۶", subject: "zist", score: 18, maxScore: 20 });
    await repo.upsert({ studentId, term: "نوبت اول ۱۴۰۵–۱۴۰۶", subject: "zist", score: 19, maxScore: 20 });

    const rows = await prisma.schoolGrade.findMany({ where: { studentId } });
    expect(rows).toHaveLength(1);
    expect(rows[0].score).toBe(19);
    await prisma.user.delete({ where: { id: studentId } });
  });

  it("scopes weak chapters to the exam budget rows", async () => {
    if (!live) return;
    const examId = await makeExam();
    const number = 9000 + Math.floor(Math.random() * 900);
    await prisma.chapter.create({
      data: { subject: PREFIX, field: "علوم تجربی", grade: "دوازدهم", number, title: "test" },
    });
    await prisma.examSubjectBudget.create({
      data: { examId, subject: PREFIX, volume: 3, kind: "budget", status: "confirmed" },
    });

    const data = await new PrismaExamBudgetRepository().getForExam(examId);
    expect(data).not.toBeNull();
    const chapters = await chaptersForExam(
      data!.exam,
      data!.budgets,
      new PrismaChapterRepository(),
    );
    expect(chapters.map((chapter) => chapter.title)).toEqual(["test"]);

    await prisma.exam.delete({ where: { id: examId } });
    await prisma.chapter.deleteMany({ where: { subject: PREFIX } });
  });

  it("returns not_found when replacing rows of an unknown exam", async () => {
    if (!live) return;
    const repo = new PrismaExamBudgetRepository();
    await expect(repo.replaceRows(`missing-${randomUUID()}`, [])).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(
      repo.replaceWeights(`missing-${randomUUID()}`, []),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});
