/**
 * Prisma implementation of SchoolGradeRepositoryPort.
 *
 * `goalType` lives on `User`; grades are keyed by the unique
 * `(studentId, term, subject)` so re-saving updates one row.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/shared/prisma";
import type { SchoolGradeRow } from "@/modules/advising/domain/models";
import type { SchoolGradeRepositoryPort } from "@/modules/advising/domain/ports";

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
  ): Promise<{ goalType: string | null; rows: SchoolGradeRow[] }> {
    const [user, rows] = await Promise.all([
      this.client.user.findUnique({
        where: { id: studentId },
        select: { goalType: true },
      }),
      this.client.schoolGrade.findMany({
        where: { studentId },
        select: GRADE_SELECT,
        orderBy: { updatedAt: "desc" },
      }),
    ]);
    return { goalType: user?.goalType ?? null, rows };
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
