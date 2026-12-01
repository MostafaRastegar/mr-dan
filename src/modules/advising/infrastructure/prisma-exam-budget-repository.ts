/**
 * Prisma implementation of ExamBudgetRepositoryPort.
 *
 * Occurrences are `Exam` rows with `examDate != null`; legacy publisher rows
 * (null date) stay in the catalog and never enter entry flows. Budget rows and
 * weights are replaced as a whole per exam inside one transaction.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/shared/prisma";
import {
  AppError,
  ExamCodeConflictError,
  NotFoundError,
} from "@/modules/advising/domain/errors";
import type {
  ExamBudgetRow,
  ExamBudgetRowInput,
  ExamContext,
  ExamOccurrence,
  ExamWeight,
} from "@/modules/advising/domain/models";
import type { ExamBudgetRepositoryPort } from "@/modules/advising/domain/ports";

const OCCURRENCE_SELECT = {
  id: true,
  code: true,
  label: true,
  grade: true,
  field: true,
  examDate: true,
  publisher: true,
  volume: true,
} as const;

const BUDGET_SELECT = {
  id: true,
  subject: true,
  volume: true,
  kind: true,
  topic: true,
  pagesFrom: true,
  pagesTo: true,
  status: true,
  sortOrder: true,
} as const;

const WEIGHT_SELECT = {
  subject: true,
  weight: true,
} as const;

const SCOPED_BUDGET_SELECT = { ...BUDGET_SELECT, examId: true } as const;
const SCOPED_WEIGHT_SELECT = { ...WEIGHT_SELECT, examId: true } as const;

type OccurrenceRow = {
  id: string;
  code: string;
  label: string;
  grade: string | null;
  field: string | null;
  examDate: Date | null;
  publisher: string | null;
  volume: number | null;
};

type BudgetRow = {
  id: string;
  subject: string;
  volume: number | null;
  kind: string;
  topic: string | null;
  pagesFrom: number | null;
  pagesTo: number | null;
  status: string;
  sortOrder: number;
};

function mapOccurrence(row: OccurrenceRow): ExamOccurrence {
  return { ...row };
}

function toBudgetKind(value: string): ExamBudgetRow["kind"] {
  switch (value) {
    case "budget":
    case "foundation":
      return value;
    default:
      throw new Error(`unknown exam budget kind: ${value}`);
  }
}

function toBudgetStatus(value: string): ExamBudgetRow["status"] {
  switch (value) {
    case "confirmed":
    case "needs_review":
      return value;
    default:
      throw new Error(`unknown exam budget status: ${value}`);
  }
}

function mapBudgets(rows: readonly BudgetRow[]): ExamBudgetRow[] {
  return rows.map((row) => ({
    ...row,
    kind: toBudgetKind(row.kind),
    status: toBudgetStatus(row.status),
  }));
}

function isP2002(error: unknown): error is { code: "P2002" } {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export class PrismaExamBudgetRepository implements ExamBudgetRepositoryPort {
  constructor(private readonly client: PrismaClient = prisma) {}

  async listOccurrences(input: {
    grade: string;
    field: string;
  }): Promise<ExamOccurrence[]> {
    const rows = await this.client.exam.findMany({
      where: {
        active: true,
        examDate: { not: null },
        grade: input.grade,
        field: input.field,
      },
      select: OCCURRENCE_SELECT,
      orderBy: { examDate: "desc" },
    });
    return rows.map(mapOccurrence);
  }

  async listAll(): Promise<ExamOccurrence[]> {
    const rows = await this.client.exam.findMany({
      where: { examDate: { not: null } },
      select: OCCURRENCE_SELECT,
      orderBy: { examDate: "desc" },
    });
    return rows.map(mapOccurrence);
  }

  async listPublisherLabels(): Promise<string[]> {
    const rows = await this.client.exam.findMany({
      where: { examDate: null, active: true },
      select: { label: true },
      orderBy: { label: "asc" },
    });
    return rows.map((row) => row.label);
  }

  async findOccurrenceByCode(code: string): Promise<ExamOccurrence | null> {
    const row = await this.client.exam.findUnique({
      where: { code },
      select: OCCURRENCE_SELECT,
    });
    return row ? mapOccurrence(row) : null;
  }

  async createOccurrence(input: {
    code: string;
    label: string;
    publisher: string;
    grade: string;
    field: string;
    examDate: Date;
    volume: number | null;
  }): Promise<ExamOccurrence> {
    try {
      const row = await this.client.exam.create({
        data: {
          code: input.code,
          label: input.label,
          publisher: input.publisher,
          grade: input.grade,
          field: input.field,
          examDate: input.examDate,
          volume: input.volume,
        },
        select: OCCURRENCE_SELECT,
      });
      return mapOccurrence(row);
    } catch (error) {
      if (isP2002(error)) throw new ExamCodeConflictError(error);
      throw error;
    }
  }

  async updateOccurrence(
    examId: string,
    input: {
      label: string;
      publisher: string;
      grade: string;
      field: string;
      examDate: Date;
      volume: number | null;
    },
  ): Promise<ExamOccurrence> {
    await this.assertExamExists(examId);
    const row = await this.client.exam.update({
      where: { id: examId },
      data: {
        label: input.label,
        publisher: input.publisher,
        grade: input.grade,
        field: input.field,
        examDate: input.examDate,
        volume: input.volume,
      },
      select: OCCURRENCE_SELECT,
    });
    return mapOccurrence(row);
  }

  async getForExam(examId: string): Promise<{
    exam: ExamOccurrence;
    budgets: ExamBudgetRow[];
    weights: ExamWeight[];
  } | null> {
    const exam = await this.client.exam.findUnique({
      where: { id: examId },
      select: OCCURRENCE_SELECT,
    });
    if (!exam) return null;

    const [budgets, weights] = await Promise.all([
      this.client.examSubjectBudget.findMany({
        where: { examId },
        select: BUDGET_SELECT,
        orderBy: { sortOrder: "asc" },
      }),
      this.client.examSubjectWeight.findMany({
        where: { examId },
        select: WEIGHT_SELECT,
        orderBy: { subject: "asc" },
      }),
    ]);
    return { exam: mapOccurrence(exam), budgets: mapBudgets(budgets), weights };
  }

  async listForExams(examIds: readonly string[]): Promise<ExamContext[]> {
    if (examIds.length === 0) return [];
    try {
      const [budgets, weights] = await Promise.all([
        this.client.examSubjectBudget.findMany({
          where: { examId: { in: [...examIds] } },
          select: SCOPED_BUDGET_SELECT,
          orderBy: [{ examId: "asc" }, { sortOrder: "asc" }],
        }),
        this.client.examSubjectWeight.findMany({
          where: { examId: { in: [...examIds] } },
          select: SCOPED_WEIGHT_SELECT,
          orderBy: [{ examId: "asc" }, { subject: "asc" }],
        }),
      ]);

      const byExam = new Map<string, ExamContext>();
      const entry = (examId: string): ExamContext => {
        const existing = byExam.get(examId);
        if (existing) return existing;
        const created: ExamContext = { examId, budgets: [], weights: [] };
        byExam.set(examId, created);
        return created;
      };
      for (const row of budgets) {
        entry(row.examId).budgets.push(...mapBudgets([row]));
      }
      for (const row of weights) {
        entry(row.examId).weights.push({ subject: row.subject, weight: row.weight });
      }
      // A requested exam with no rows is still a real answer: the port returns
      // exactly the requested ids, so it appears with empty arrays.
      for (const id of examIds) entry(id);
      return [...byExam.values()].sort((a, b) => a.examId.localeCompare(b.examId));
    } catch (error) {
      throw new AppError(
        "exam_context_read_failed",
        500,
        "Failed to read exam context",
        error,
      );
    }
  }

  async replaceRows(
    examId: string,
    rows: readonly ExamBudgetRowInput[],
  ): Promise<ExamBudgetRow[]> {
    await this.assertExamExists(examId);
    const created = await this.client.$transaction(async (tx) => {
      await tx.examSubjectBudget.deleteMany({ where: { examId } });
      const out: BudgetRow[] = [];
      for (const [index, row] of rows.entries()) {
        out.push(
          await tx.examSubjectBudget.create({
            data: {
              examId,
              subject: row.subject,
              volume: row.volume,
              kind: row.kind,
              topic: row.topic,
              pagesFrom: row.pagesFrom,
              pagesTo: row.pagesTo,
              status: row.status,
              sortOrder: index,
            },
            select: BUDGET_SELECT,
          }),
        );
      }
      return out;
    });
    return mapBudgets(created);
  }

  async replaceWeights(
    examId: string,
    weights: readonly ExamWeight[],
  ): Promise<ExamWeight[]> {
    await this.assertExamExists(examId);
    return this.client.$transaction(async (tx) => {
      await tx.examSubjectWeight.deleteMany({ where: { examId } });
      if (weights.length === 0) return [];
      await tx.examSubjectWeight.createMany({
        data: weights.map((row) => ({
          examId,
          subject: row.subject,
          weight: row.weight,
        })),
      });
      return weights.map((row) => ({ ...row }));
    });
  }

  private async assertExamExists(examId: string): Promise<void> {
    const row = await this.client.exam.findUnique({
      where: { id: examId },
      select: { id: true },
    });
    if (!row) throw new NotFoundError("exam");
  }
}
