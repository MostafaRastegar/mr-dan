/**
 * Prisma implementation of ReviewRequestRepositoryPort.
 *
 * Ownership scopes are translated here, never by the caller: a student sees
 * their own rows, a counselor only their own students', an admin all rows.
 * `transition` uses the unique `(id, status)` guard so a stale move loses with
 * ConflictError and a resolved row can never change again. Explicit `select`.
 */

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/shared/prisma";
import { ConflictError, ForbiddenError } from "@/modules/advising/domain/errors";
import { startOfIranWeek } from "@/modules/advising/domain/day-key";
import type {
  Page,
  PlanReviewRequest,
  ReviewRequestStats,
  ReviewRequestStatus,
} from "@/modules/advising/domain/models";
import type {
  ReviewRequestQuery,
  ReviewRequestRepositoryPort,
  ReviewRequestScope,
} from "@/modules/advising/domain/ports";

const SELECT = {
  id: true,
  studentId: true,
  status: true,
  message: true,
  response: true,
  handledBy: true,
  resolvedAt: true,
  createdAt: true,
  updatedAt: true,
  student: { select: { fullName: true } },
} as const;

type ReviewRow = {
  id: string;
  studentId: string;
  status: string;
  message: string;
  response: string | null;
  handledBy: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  student: { fullName: string };
};

function toStatus(value: string): ReviewRequestStatus {
  return value === "in_review" || value === "resolved" ? value : "open";
}

function mapRow(row: ReviewRow): PlanReviewRequest {
  return {
    id: row.id,
    studentId: row.studentId,
    studentName: row.student.fullName,
    status: toStatus(row.status),
    message: row.message,
    response: row.response,
    handledBy: row.handledBy,
    resolvedAt: row.resolvedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function scopeWhere(
  scope: ReviewRequestScope,
): Prisma.PlanReviewRequestWhereInput {
  if (scope.kind === "student") return { studentId: scope.studentId };
  if (scope.kind === "counselor") {
    return { student: { counselorId: scope.counselorId } };
  }
  return {};
}

export class PrismaReviewRequestRepository
  implements ReviewRequestRepositoryPort
{
  constructor(private readonly client: PrismaClient = prisma) {}

  async create(input: {
    studentId: string;
    message: string;
  }): Promise<PlanReviewRequest> {
    const row = await this.client.planReviewRequest.create({
      data: { studentId: input.studentId, message: input.message },
      select: SELECT,
    });
    return mapRow(row);
  }

  async findById(id: string): Promise<PlanReviewRequest | null> {
    const row = await this.client.planReviewRequest.findUnique({
      where: { id },
      select: SELECT,
    });
    return row ? mapRow(row) : null;
  }

  async list(query: ReviewRequestQuery): Promise<Page<PlanReviewRequest>> {
    // Fail closed: a student scope's own filter wins; a conflicting per-student
    // argument is a caller bug, never a wider read.
    if (
      query.scope.kind === "student" &&
      query.studentId &&
      query.studentId !== query.scope.studentId
    ) {
      throw new ForbiddenError();
    }
    const where: Prisma.PlanReviewRequestWhereInput = {
      ...scopeWhere(query.scope),
      ...(query.studentId ? { studentId: query.studentId } : {}),
      ...(query.status === "all" ? {} : { status: query.status }),
    };
    const [total, rows] = await this.client.$transaction([
      this.client.planReviewRequest.count({ where }),
      this.client.planReviewRequest.findMany({
        where,
        select: SELECT,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return {
      items: rows.map(mapRow),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async transition(input: {
    id: string;
    from: ReviewRequestStatus;
    to: ReviewRequestStatus;
    response: string | null;
    handledBy: string;
  }): Promise<PlanReviewRequest> {
    try {
      const row = await this.client.planReviewRequest.update({
        where: { id: input.id, status: input.from },
        data: {
          status: input.to,
          response: input.response,
          handledBy: input.handledBy,
          resolvedAt: input.to === "resolved" ? new Date() : null,
        },
        select: SELECT,
      });
      return mapRow(row);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      ) {
        throw new ConflictError("درخواست دیگر در آن وضعیت نیست", error);
      }
      throw error;
    }
  }

  async stats(scope: ReviewRequestScope): Promise<ReviewRequestStats> {
    const where = scopeWhere(scope);
    const [open, thisWeek] = await this.client.$transaction([
      this.client.planReviewRequest.count({
        where: { ...where, status: "open" },
      }),
      this.client.planReviewRequest.count({
        where: { ...where, createdAt: { gte: startOfIranWeek(new Date()) } },
      }),
    ]);
    return { open, thisWeek };
  }
}
