/**
 * درخواست بازبینی use cases.
 *
 * Ownership lives here, never in a view: a student reads/creates only their
 * own requests, a counselor only their own students', and an admin only reads
 * (global scope). Transitions are `open → in_review → resolved`; a resolved
 * request is immutable and a resolution always carries a note.
 */

import { hasCapability } from "@/modules/advising/domain/capabilities";
import { ForbiddenError, NotFoundError, ValidationError } from "@/modules/advising/domain/errors";
import {
  REVIEW_REQUEST_MESSAGE_MAX,
  type Page,
  type PlanReviewRequest,
  type ReviewRequestStats,
  type ReviewRequestStatus,
} from "@/modules/advising/domain/models";
import type {
  ReviewRequestRepositoryPort,
  ReviewRequestScope,
} from "@/modules/advising/domain/ports";
import {
  assertCounselorOfStudent,
  type Actor,
  type StudentLookup,
} from "@/modules/advising/application/planning-access";

/** One queue page; 10 is the house table size. */
export const REVIEW_QUEUE_PAGE_SIZE = 10;

export type ReviewQueueView = {
  page: Page<PlanReviewRequest>;
  /** Actor may start/resolve; admin (and any read-only scope) is false. */
  canTriage: boolean;
};

/** Dashboard stats block: `null` means the reader is not wired at all. */
export type ReviewStatsBlock =
  | { status: "ok"; data: ReviewRequestStats }
  | { status: "failed" };

export interface ReviewStatsReader {
  execute(input: { actor: Actor }): Promise<ReviewRequestStats>;
}

/** Default deny: the role decides the scope, never a URL param. */
function scopeFor(actor: Actor): ReviewRequestScope | null {
  if (actor.role === "student") {
    return { kind: "student", studentId: actor.id };
  }
  if (hasCapability(actor.role, "supervise:read")) return { kind: "admin" };
  if (hasCapability(actor.role, "plan:write")) {
    return { kind: "counselor", counselorId: actor.id };
  }
  return null;
}

export class CreateReviewRequestUseCase {
  constructor(private readonly requests: ReviewRequestRepositoryPort) {}

  async execute(input: {
    actor: Actor;
    message: string;
  }): Promise<PlanReviewRequest> {
    if (input.actor.role !== "student") throw new ForbiddenError();

    const message = input.message.trim();
    if (message.length === 0) {
      throw new ValidationError("توضیح درخواست بازبینی الزامی است");
    }
    if (message.length > REVIEW_REQUEST_MESSAGE_MAX) {
      throw new ValidationError("message");
    }

    return this.requests.create({ studentId: input.actor.id, message });
  }
}

export class ListReviewRequestsUseCase {
  constructor(private readonly requests: ReviewRequestRepositoryPort) {}

  async execute(input: {
    actor: Actor;
    status?: ReviewRequestStatus | "all";
    /** Per-student section on the counselor student page. */
    studentId?: string;
    page?: number;
    pageSize?: number;
  }): Promise<ReviewQueueView> {
    const scope = scopeFor(input.actor);
    if (!scope) throw new ForbiddenError();

    const page = Math.max(1, Math.floor(input.page ?? 1));
    const result = await this.requests.list({
      scope,
      status: input.status ?? "all",
      studentId: input.studentId,
      page,
      pageSize: input.pageSize ?? REVIEW_QUEUE_PAGE_SIZE,
    });
    return { page: result, canTriage: scope.kind === "counselor" };
  }
}

export class TransitionReviewRequestUseCase {
  constructor(
    private readonly requests: ReviewRequestRepositoryPort,
    private readonly users: StudentLookup,
  ) {}

  async execute(input: {
    actor: Actor;
    id: string;
    to: ReviewRequestStatus;
    response?: string | null;
  }): Promise<PlanReviewRequest> {
    // Admin transitions and student transitions are both forbidden.
    if (input.actor.role !== "counselor") throw new ForbiddenError();

    const request = await this.requests.findById(input.id);
    if (!request) throw new NotFoundError("review_request");

    await assertCounselorOfStudent(this.users, input.actor, request.studentId);

    const legal =
      (request.status === "open" && input.to === "in_review") ||
      (request.status === "in_review" && input.to === "resolved");
    if (!legal) throw new ValidationError("تغییر وضعیت درخواست مجاز نیست");

    const note = (input.response ?? "").trim();
    if (input.to === "resolved" && note.length === 0) {
      throw new ValidationError("response");
    }

    return this.requests.transition({
      id: request.id,
      from: request.status,
      to: input.to,
      response: input.to === "resolved" ? note : null,
      handledBy: input.actor.id,
    });
  }
}

export class ReviewRequestStatsUseCase implements ReviewStatsReader {
  constructor(private readonly requests: ReviewRequestRepositoryPort) {}

  async execute(input: { actor: Actor }): Promise<ReviewRequestStats> {
    const scope = scopeFor(input.actor);
    if (!scope) throw new ForbiddenError();
    return this.requests.stats(scope);
  }
}
