/**
 * Prisma implementation of ExamEntryRepositoryPort.
 *
 * One `StudentExamResult` per `(studentId, examId)`; its subject rows are
 * replaced as a whole, so re-saving updates instead of duplicating.
 */

import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/shared/prisma";
import type {
  ExamErrorType,
  ExamResultDetail,
  ExamResultRecord,
  ExamResultSummary,
  ExamSubjectResultRow,
  ExamTimeStatus,
} from "@/modules/advising/domain/models";
import type {
  ExamEntryRepositoryPort,
  ExamResultListQuery,
} from "@/modules/advising/domain/ports";

const ROW_SELECT = {
  subject: true,
  volume: true,
  percent: true,
  wrongCount: true,
  totalCount: true,
  blankCount: true,
  timeStatus: true,
  errorType: true,
  weakChapterIds: true,
} as const;

function toTimeStatus(value: string): ExamTimeStatus {
  switch (value) {
    case "low":
    case "ok":
    case "high":
      return value;
    default:
      throw new Error(`unknown exam time status: ${value}`);
  }
}

function toErrorType(value: string | null): ExamErrorType | null {
  if (value === null) return null;
  switch (value) {
    case "conceptual":
    case "calculation":
    case "carelessness":
      return value;
    default:
      throw new Error(`unknown exam error type: ${value}`);
  }
}

export class PrismaExamEntryRepository implements ExamEntryRepositoryPort {
  constructor(private readonly client: PrismaClient = prisma) {}

  async listResults(
    studentId: string,
    query?: ExamResultListQuery,
  ): Promise<ExamResultSummary[]> {
    const where: Prisma.StudentExamResultWhereInput = { studentId };
    if (query?.q) {
      where.exam = { label: { contains: query.q, mode: "insensitive" } };
    }
    if (query?.status === "withSubjects") where.subjectResults = { some: {} };
    if (query?.status === "totalsOnly") where.subjectResults = { none: {} };
    const rows = await this.client.studentExamResult.findMany({
      where,
      select: {
        examId: true,
        taraz: true,
        updatedAt: true,
        exam: { select: { label: true, examDate: true } },
        _count: { select: { subjectResults: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((row) => ({
      examId: row.examId,
      examLabel: row.exam.label,
      examDate: row.exam.examDate,
      taraz: row.taraz,
      subjectCount: row._count.subjectResults,
      updatedAt: row.updatedAt,
    }));
  }

  async listResultsWithRows(studentId: string): Promise<ExamResultDetail[]> {
    const rows = await this.client.studentExamResult.findMany({
      where: { studentId },
      select: {
        examId: true,
        taraz: true,
        note: true,
        updatedAt: true,
        exam: { select: { label: true, examDate: true } },
        subjectResults: {
          select: ROW_SELECT,
          orderBy: [{ subject: "asc" }, { volume: "asc" }],
        },
      },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((row) => ({
      examId: row.examId,
      examLabel: row.exam.label,
      examDate: row.exam.examDate,
      taraz: row.taraz,
      subjectCount: row.subjectResults.length,
      updatedAt: row.updatedAt,
      note: row.note,
      rows: row.subjectResults.map((result) => ({
        ...result,
        timeStatus: toTimeStatus(result.timeStatus),
        errorType: toErrorType(result.errorType),
      })),
    }));
  }

  async findResult(input: {
    studentId: string;
    examId: string;
  }): Promise<ExamResultRecord | null> {
    const row = await this.client.studentExamResult.findUnique({
      where: {
        studentId_examId: {
          studentId: input.studentId,
          examId: input.examId,
        },
      },
      select: {
        taraz: true,
        note: true,
        subjectResults: { select: ROW_SELECT },
      },
    });
    if (!row) return null;
    return {
      taraz: row.taraz,
      note: row.note,
      rows: row.subjectResults.map((result) => ({
        ...result,
        timeStatus: toTimeStatus(result.timeStatus),
        errorType: toErrorType(result.errorType),
      })),
    };
  }

  async saveResult(input: {
    studentId: string;
    examId: string;
    taraz: number;
    note: string | null;
    rows: readonly ExamSubjectResultRow[];
  }): Promise<{ resultId: string }> {
    return this.client.$transaction(async (tx) => {
      const result = await tx.studentExamResult.upsert({
        where: {
          studentId_examId: {
            studentId: input.studentId,
            examId: input.examId,
          },
        },
        create: {
          studentId: input.studentId,
          examId: input.examId,
          taraz: input.taraz,
          note: input.note,
        },
        update: { taraz: input.taraz, note: input.note },
        select: { id: true },
      });

      await tx.studentExamSubjectResult.deleteMany({
        where: { resultId: result.id },
      });
      if (input.rows.length > 0) {
        await tx.studentExamSubjectResult.createMany({
          data: input.rows.map((row) => ({
            resultId: result.id,
            subject: row.subject,
            volume: row.volume,
            percent: row.percent,
            wrongCount: row.wrongCount,
            totalCount: row.totalCount,
            blankCount: row.blankCount,
            timeStatus: row.timeStatus,
            errorType: row.errorType,
            weakChapterIds: [...row.weakChapterIds],
          })),
        });
      }
      return { resultId: result.id };
    });
  }
}
