/**
 * ۵.۱۱ review requests — lifecycle, ownership and stats.
 *
 * A tiny explicit store, so every seeded row is deterministic. The point is
 * the use cases' rails: role → scope, legal transitions, resolved immutability.
 */

import { describe, expect, it } from "vitest";

import {
  CreateReviewRequestUseCase,
  ListReviewRequestsUseCase,
  ReviewRequestStatsUseCase,
  TransitionReviewRequestUseCase,
} from "@/modules/advising/application/review-request";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/modules/advising/domain/errors";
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
import { PrismaReviewRequestRepository } from "@/modules/advising/infrastructure/prisma-review-request-repository";

class ReviewStore implements ReviewRequestRepositoryPort {
  readonly rows: PlanReviewRequest[] = [];
  readonly counselorOf = new Map<string, string>();
  private nextId = 1;

  seed(input: {
    studentId: string;
    counselorId: string;
    status?: ReviewRequestStatus;
    createdAt: Date;
  }): PlanReviewRequest {
    this.counselorOf.set(input.studentId, input.counselorId);
    const status = input.status ?? "open";
    const row: PlanReviewRequest = {
      id: `r${this.nextId++}`,
      studentId: input.studentId,
      studentName: `دانش‌آموز ${input.studentId}`,
      status,
      message: "درخواست بازبینی",
      response: status === "resolved" ? "یادداشت" : null,
      handledBy: status === "open" ? null : input.counselorId,
      resolvedAt: status === "resolved" ? input.createdAt : null,
      createdAt: input.createdAt,
      updatedAt: input.createdAt,
    };
    this.rows.push(row);
    return row;
  }

  async create(input: {
    studentId: string;
    message: string;
  }): Promise<PlanReviewRequest> {
    const row: PlanReviewRequest = {
      id: `r${this.nextId++}`,
      studentId: input.studentId,
      studentName: `دانش‌آموز ${input.studentId}`,
      status: "open",
      message: input.message,
      response: null,
      handledBy: null,
      resolvedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.push(row);
    return { ...row };
  }

  async findById(id: string): Promise<PlanReviewRequest | null> {
    return this.rows.find((row) => row.id === id) ?? null;
  }

  async list(query: ReviewRequestQuery): Promise<Page<PlanReviewRequest>> {
    const scoped = this.scope(query.scope)
      .filter((row) => !query.studentId || row.studentId === query.studentId)
      .filter((row) => query.status === "all" || row.status === query.status)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const total = scoped.length;
    const page = Math.max(1, query.page);
    const start = (page - 1) * query.pageSize;
    return {
      items: scoped.slice(start, start + query.pageSize),
      page,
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
    const row = this.rows.find((item) => item.id === input.id);
    if (!row) throw new NotFoundError("review_request");
    if (row.status !== input.from) throw new ConflictError("moved");
    const at = new Date();
    Object.assign(row, {
      status: input.to,
      response: input.response,
      handledBy: input.handledBy,
      resolvedAt: input.to === "resolved" ? at : row.resolvedAt,
      updatedAt: at,
    });
    return { ...row };
  }

  async stats(scope: ReviewRequestScope): Promise<ReviewRequestStats> {
    const rows = this.scope(scope);
    const now = new Date();
    return {
      open: rows.filter((row) => row.status === "open").length,
      thisWeek: rows.filter((row) => isSameWeek(row.createdAt, now)).length,
    };
  }

  private scope(scope: ReviewRequestScope): PlanReviewRequest[] {
    if (scope.kind === "admin") return [...this.rows];
    if (scope.kind === "student") {
      return this.rows.filter((row) => row.studentId === scope.studentId);
    }
    return this.rows.filter(
      (row) => this.counselorOf.get(row.studentId) === scope.counselorId,
    );
  }
}

function isSameWeek(a: Date, b: Date): boolean {
  return startOfIranWeek(a).getTime() === startOfIranWeek(b).getTime();
}

const NOW = new Date();
const THIS_WEEK = new Date(startOfIranWeek(NOW).getTime() + 2 * 60 * 60 * 1000);
const LAST_WEEK = new Date(startOfIranWeek(NOW).getTime() - 24 * 60 * 60 * 1000);

const c1 = { id: "c1", role: "counselor" } as const;
const c2 = { id: "c2", role: "counselor" } as const;
const admin = { id: "a1", role: "admin" } as const;
const s1 = { id: "s1", role: "student" } as const;

describe("review request lifecycle", () => {
  it("lifecycle: a student creates own-only and description is required", async () => {
    const store = new ReviewStore();
    store.counselorOf.set("s1", "c1");
    const create = new CreateReviewRequestUseCase(store);

    const row = await create.execute({ actor: s1, message: "  بازبینی  " });
    expect(row).toMatchObject({ studentId: "s1", message: "بازبینی", status: "open" });

    await expect(
      create.execute({ actor: c1, message: "بازبینی" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      create.execute({ actor: s1, message: "   " }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      create.execute({ actor: s1, message: "x".repeat(1001) }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("lifecycle: open → in_review → resolved, response required, resolved immutable", async () => {
    const store = new ReviewStore();
    const row = store.seed({
      studentId: "s1",
      counselorId: "c1",
      createdAt: THIS_WEEK,
    });
    store.counselorOf.set("s1", "c1");
    const transition = new TransitionReviewRequestUseCase(store, {
      findById: async (id) => ({
        id,
        role: "student" as const,
        counselorId: id === "s1" ? "c1" : null,
      }),
    });

    await expect(
      transition.execute({ actor: c1, id: row.id, to: "resolved" }),
    ).rejects.toBeInstanceOf(ValidationError);

    const started = await transition.execute({
      actor: c1,
      id: row.id,
      to: "in_review",
    });
    expect(started.status).toBe("in_review");

    await expect(
      transition.execute({ actor: c1, id: row.id, to: "resolved", response: "  " }),
    ).rejects.toBeInstanceOf(ValidationError);

    const resolved = await transition.execute({
      actor: c1,
      id: row.id,
      to: "resolved",
      response: "برنامه اصلاح شد.",
    });
    expect(resolved).toMatchObject({
      status: "resolved",
      response: "برنامه اصلاح شد.",
      handledBy: "c1",
    });
    expect(resolved.resolvedAt).toBeInstanceOf(Date);

    await expect(
      transition.execute({ actor: c1, id: row.id, to: "in_review" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("lifecycle: admin and non-owner counselor are denied; unknown id is not found", async () => {
    const store = new ReviewStore();
    const row = store.seed({
      studentId: "s1",
      counselorId: "c1",
      createdAt: THIS_WEEK,
    });
    const transition = new TransitionReviewRequestUseCase(store, {
      findById: async (id) => ({
        id,
        role: "student" as const,
        counselorId: id === "s1" ? "c1" : "c2",
      }),
    });

    await expect(
      transition.execute({ actor: admin, id: row.id, to: "in_review" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      transition.execute({ actor: c2, id: row.id, to: "in_review" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      transition.execute({ actor: c1, id: "missing", to: "in_review" }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect((await store.findById(row.id))?.status).toBe("open");
  });

  it("lifecycle: list is ownership-filtered with status filter and paging", async () => {
    const store = new ReviewStore();
    store.seed({ studentId: "s1", counselorId: "c1", createdAt: THIS_WEEK });
    store.seed({
      studentId: "s1",
      counselorId: "c1",
      status: "resolved",
      createdAt: LAST_WEEK,
    });
    store.seed({ studentId: "s2", counselorId: "c1", createdAt: THIS_WEEK });
    store.seed({ studentId: "sx", counselorId: "c2", createdAt: THIS_WEEK });

    const list = new ListReviewRequestsUseCase(store);

    const own = await list.execute({ actor: s1, status: "all" });
    expect(own.page.items.map((row) => row.studentId)).toEqual(["s1", "s1"]);
    expect(own.canTriage).toBe(false);

    const queue = await list.execute({ actor: c1, status: "all" });
    expect(queue.page.total).toBe(3);
    expect(queue.page.items.every((row) => row.studentId !== "sx")).toBe(true);
    expect(queue.canTriage).toBe(true);

    const all = await list.execute({ actor: admin, status: "all" });
    expect(all.page.total).toBe(4);
    expect(all.canTriage).toBe(false);

    const open = await list.execute({ actor: c1, status: "open" });
    expect(open.page.items.map((row) => row.studentId).sort()).toEqual([
      "s1",
      "s2",
    ]);

    const paged = await list.execute({ actor: c1, page: 2, pageSize: 2 });
    expect(paged.page.total).toBe(3);
    expect(paged.page.items).toHaveLength(1);

    const perStudent = await list.execute({
      actor: c1,
      status: "all",
      studentId: "s2",
    });
    expect(perStudent.page.items.map((row) => row.studentId)).toEqual(["s2"]);
  });

  it("lifecycle: an operator has no review scope", async () => {
    const store = new ReviewStore();
    const list = new ListReviewRequestsUseCase(store);
    await expect(
      list.execute({ actor: { id: "op", role: "operator" } }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("review request stats", () => {
  it("stats: open and Iran-week counts per scope", async () => {
    const store = new ReviewStore();
    store.seed({ studentId: "s1", counselorId: "c1", createdAt: THIS_WEEK });
    store.seed({
      studentId: "s1",
      counselorId: "c1",
      status: "resolved",
      createdAt: THIS_WEEK,
    });
    store.seed({ studentId: "s1", counselorId: "c1", createdAt: LAST_WEEK });
    store.seed({ studentId: "s2", counselorId: "c1", createdAt: THIS_WEEK });
    store.seed({
      studentId: "sx",
      counselorId: "c2",
      status: "in_review",
      createdAt: THIS_WEEK,
    });

    const stats = new ReviewRequestStatsUseCase(store);

    expect(await stats.execute({ actor: s1 })).toEqual({
      open: 2,
      thisWeek: 2,
    });
    expect(await stats.execute({ actor: c1 })).toEqual({
      open: 3,
      thisWeek: 3,
    });
    expect(await stats.execute({ actor: admin })).toEqual({
      open: 3,
      thisWeek: 4,
    });
  });
});

describe("review request repository scope guard", () => {
  it("list: a student scope refuses a mismatched studentId (fail closed)", async () => {
    // No client access is reached: the guard throws before any query.
    const repo = new PrismaReviewRequestRepository({} as never);
    await expect(
      repo.list({
        scope: { kind: "student", studentId: "s1" },
        studentId: "s2",
        status: "all",
        page: 1,
        pageSize: 10,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
