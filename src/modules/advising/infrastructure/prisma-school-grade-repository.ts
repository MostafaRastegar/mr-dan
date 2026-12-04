/**
 * Prisma implementation of SchoolGradeRepositoryPort.
 *
 * `goalType` lives on `User`; grades are keyed by the unique
 * `(studentId, term, subject)` so re-saving updates one row.
 */

import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/shared/prisma";
import type { SchoolGradeRow } from "@/modules/advising/domain/models";
import type {
  SchoolGradeListQuery,
  SchoolGradeRepositoryPort,
} from "@/modules/advising/domain/ports";

const GRADE_SELECT = {
  id: true,
  term: true,
  subject: true,
  score: true,
  maxScore: true,
  updatedAt: true,
} as const;

export class PrismaSchoolGradeRepository implements SchoolGradeRepositoryPort {
  constructor(private readonly client: PrismaClient = prisma) {}

  async getForStudent(
    studentId: string,
    query?: SchoolGradeListQuery,
  ): Promise<{ goalType: string | null; rows: SchoolGradeRow[] }> {
    const where: Prisma.SchoolGradeWhereInput = { studentId };
    if (query?.subject) where.subject = query.subject;
    const [user, rows] = await Promise.all([
      this.client.user.findUnique({
        where: { id: studentId },
        select: { goalType: true },
      }),
      this.client.schoolGrade.findMany({
        where,
        select: GRADE_SELECT,
        orderBy: { updatedAt: "desc" },
      }),
    ]);
    // Prisma has no field arithmetic, so the Q1 pass/fail predicate
    // (`score*2 >= maxScore`) runs on the already student-scoped full read.
    const filtered = query?.status
      ? rows.filter((row) =>
          query.status === "pass"
            ? row.score * 2 >= row.maxScore
            : row.score * 2 < row.maxScore,
        )
      : rows;
    return { goalType: user?.goalType ?? null, rows: filtered };
  }

  async upsert(input: {
    studentId: string;
    term: string;
    subject: string;
    score: number;
    maxScore: number;
  }): Promise<SchoolGradeRow> {
    return this.client.schoolGrade.upsert({
      where: {
        studentId_term_subject: {
          studentId: input.studentId,
          term: input.term,
          subject: input.subject,
        },
      },
      create: {
        studentId: input.studentId,
        term: input.term,
        subject: input.subject,
        score: input.score,
        maxScore: input.maxScore,
      },
      update: { score: input.score, maxScore: input.maxScore },
      select: GRADE_SELECT,
    });
  }
}
