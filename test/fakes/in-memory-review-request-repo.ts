/**
 * In-memory review-request store for the `UI_MOCK=1` branch (UI gate only).
 *
 * Rows are seeded lazily per scope with real types, so the use cases' ownership
 * rails run untouched; the adapter swap at the backend stage leaves the pages
 * and actions unchanged. `empty` demos the honest empty state, `fail` makes
 * every read and write reject.
 */

import { isSameIranWeek } from "@/modules/advising/domain/day-key";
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
import type { StudentLookup } from "@/modules/advising/application/planning-access";

export interface ReviewRequestMockOptions {
  /** `UI_MOCK_EMPTY=1`: no rows, zero stats. */
  empty?: boolean;
  /** `UI_MOCK_FAIL=1`: reads and writes reject. */
  fail?: boolean;
}

type LookupStudent = { id: string; fullName: string; counselorId: string | null };

const STUDENT_NAMES = [
  "سارا محمدی",
  "رضا کریمی",
  "نیلوفر احمدی",
  "علی نادری",
  "مریم شریفی",
] as const;

const MESSAGES = [
  "برنامهٔ این هفته با آزمون آزمایشی هم‌خوان نیست؛ لطفاً بازبینی کنید.",
  "ساعت مطالعهٔ زیست کمتر از هدف است و نمی‌رسانم.",
  "برای درس شیمی تست بیشتری لازم دارم.",
  "می‌خواهم تعداد تست‌های هدف را افزایش دهم.",
  "برنامهٔ روزهای مدرسه واقع‌بینانه نیست.",
] as const;

/** `-1` and `-8` days: one row falls in the previous Iran week. */
function daysAgo(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

export class InMemoryReviewRequests implements ReviewRequestRepositoryPort {
  private readonly rows: PlanReviewRequest[] = [];
  private readonly students = new Map<string, LookupStudent>();
  private readonly seeded = new Set<string>();
  private readonly empty: boolean;
  private readonly fail: boolean;
  private nextId = 1;

  /** The `StudentLookup` the transition rail needs (ownership by counselor). */
  readonly lookup: StudentLookup = {
    findById: async (id) => {
      const student = this.students.get(id);
      return student
        ? {
            id: student.id,
            role: "student" as const,
            counselorId: student.counselorId,
          }
        : null;
    },
  };

  constructor(options: ReviewRequestMockOptions = {}) {
    this.empty = options.empty ?? false;
    this.fail = options.fail ?? false;
  }

  async findById(id: string): Promise<PlanReviewRequest | null> {
    this.guard();
    return this.rows.find((row) => row.id === id) ?? null;
  }

  async create(input: {
    studentId: string;
    message: string;
  }): Promise<PlanReviewRequest> {
    this.guard();
    const now = new Date();
    const row: PlanReviewRequest = {
      id: `mock-review-${this.nextId++}`,
      studentId: input.studentId,
      studentName: this.students.get(input.studentId)?.fullName ?? "شما",
      status: "open",
      message: input.message,
      response: null,
      handledBy: null,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.unshift(row);
    return row;
  }

  async list(query: ReviewRequestQuery): Promise<Page<PlanReviewRequest>> {
    this.guard();
    await this.seed(query.scope);

    const matching = this.rows.filter(
      (row) =>
        this.inScope(row, query.scope) &&
        (!query.studentId || row.studentId === query.studentId) &&
        (query.status === "all" || row.status === query.status),
    );
    const total = matching.length;
    const lastPage = Math.max(1, Math.ceil(total / query.pageSize));
    const page = Math.min(Math.max(1, query.page), lastPage);
    const start = (page - 1) * query.pageSize;
    return {
      items: matching.slice(start, start + query.pageSize),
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
    this.guard();
    const index = this.rows.findIndex((row) => row.id === input.id);
    if (index < 0) throw new Error("mock: unknown review request");
    const current = this.rows[index];
    if (current.status !== input.from) {
      throw new Error("mock: review request moved");
    }
    const next: PlanReviewRequest = {
      ...current,
      status: input.to,
      response: input.response,
      handledBy: input.handledBy,
      resolvedAt: input.to === "resolved" ? new Date() : current.resolvedAt,
      updatedAt: new Date(),
    };
    this.rows[index] = next;
    return next;
  }

  async stats(scope: ReviewRequestScope): Promise<ReviewRequestStats> {
    this.guard();
    await this.seed(scope);
    const scoped = this.rows.filter((row) => this.inScope(row, scope));
    const now = new Date();
    return {
      open: scoped.filter((row) => row.status === "open").length,
      thisWeek: scoped.filter((row) => isSameIranWeek(row.createdAt, now))
        .length,
    };
  }

  private guard(): void {
    if (this.fail) throw new Error("mock: review request store failed");
  }

  private inScope(row: PlanReviewRequest, scope: ReviewRequestScope): boolean {
    if (scope.kind === "admin") return true;
    if (scope.kind === "student") return row.studentId === scope.studentId;
    return (
      this.students.get(row.studentId)?.counselorId === scope.counselorId
    );
  }

  private async seed(scope: ReviewRequestScope): Promise<void> {
    if (this.empty) return;
    const key =
      scope.kind === "student"
        ? `student:${scope.studentId}`
        : scope.kind === "counselor"
          ? `counselor:${scope.counselorId}`
          : "admin";
    if (!this.seeded.has(key)) {
      this.seeded.add(key);
      if (scope.kind === "student") this.seedStudent(scope.studentId);
      else this.seedQueue(scope.kind === "admin" ? "demo-counselor" : scope.counselorId);
    }
  }

  private seedStudent(studentId: string): void {
    this.students.set(studentId, {
      id: studentId,
      fullName: "دانش‌آموز نمونه",
      counselorId: null,
    });
    const statuses: ReviewRequestStatus[] = ["open", "in_review", "resolved"];
    for (const [index, status] of statuses.entries()) {
      this.push({
        studentId,
        studentName: "دانش‌آموز نمونه",
        status,
        message: MESSAGES[index],
        createdAt: daysAgo(index === 2 ? 8 : index),
        response: status === "resolved" ? "برنامه اصلاح و با شما هم‌اهنگ شد." : null,
      });
    }
  }

  private seedQueue(counselorId: string): void {
    const statuses: ReviewRequestStatus[] = [
      "open",
      "open",
      "in_review",
      "resolved",
    ];
    for (let index = 0; index < 14; index += 1) {
      const studentId = `${counselorId}:demo-${(index % 5) + 1}`;
      const fullName = STUDENT_NAMES[index % STUDENT_NAMES.length];
      if (!this.students.has(studentId)) {
        this.students.set(studentId, { id: studentId, fullName, counselorId });
      }
      const status = statuses[index % statuses.length];
      this.push({
        studentId,
        studentName: fullName,
        status,
        message: MESSAGES[index % MESSAGES.length],
        createdAt: daysAgo(index === 13 ? 9 : index % 6),
        response: status === "resolved" ? "یادداشت مشاور: برنامه بازبینی شد." : null,
      });
    }
  }

  private push(input: {
    studentId: string;
    studentName: string;
    status: ReviewRequestStatus;
    message: string;
    createdAt: Date;
    response: string | null;
  }): void {
    this.rows.push({
      id: `mock-review-${this.nextId++}`,
      studentId: input.studentId,
      studentName: input.studentName,
      status: input.status,
      message: input.message,
      response: input.response,
      handledBy: input.status === "open" ? null : "demo-counselor",
      resolvedAt: input.status === "resolved" ? input.createdAt : null,
      createdAt: input.createdAt,
      updatedAt: input.createdAt,
    });
  }
}
