/**
 * Counselor dashboard: one read-only, glance-level row per own student.
 *
 * Scope is the roster's `mine` page and is re-checked here
 * (`counselorId === actor.id`) so a repository regression can never list a
 * foreign student. Every signal is derived from recorded data in this file — a
 * view never computes one. A failed per-student read keeps the card and sets
 * `blockFailed`; it never renders as "no alerts".
 */

import { hasCapability } from "@/modules/advising/domain/capabilities";
import {
  iranDayKey,
  shiftDayKey,
  weekStartKey,
} from "@/modules/advising/domain/day-key";
import type { StudentSummary } from "@/modules/advising/domain/models";
import type { UserRepositoryPort } from "@/modules/advising/domain/ports";
import type { Actor } from "@/modules/advising/application/planning-access";
import type {
  GetStudentContextUseCase,
  StudentContextView,
} from "@/modules/advising/application/student-context";
import type { BatchGeneration } from "@/modules/advising/application/ai-advisor";
import type { ReviewStatsBlock, ReviewStatsReader } from "@/modules/advising/application/review-request";

/** Roster page size: the rest stays on `/counselor/students`. */
export const DASHBOARD_LIMIT = 50;
/** S3 window: the last N Iran weeks. */
export const UNLOGGED_WINDOW_WEEKS = 2;
/** Context reads run in chunks of this size: bounded fan-out per refresh tick. */
const CONTEXT_CHUNK_SIZE = 5;

export type StudentAlertSignal = "S1" | "S2" | "S3" | "S4" | "S5";

export type StudentAlert = {
  signal: StudentAlertSignal;
  count: number;
  label: string;
};

export type StudentAlertRow = {
  student: StudentSummary;
  alerts: StudentAlert[];
  blockFailed: boolean;
};

export type CounselorDashboardView = {
  students: StudentAlertRow[];
  /** Assignment stays on the roster; the dashboard never lists unassigned students. */
  unassigned: null;
  /** Null when the reader is not wired (backend stage adds it). */
  reviewRequests: ReviewStatsBlock | null;
  /** Remaining eligible students for the batch button; null = not wired. */
  batchRemaining: number | null;
};

export const STUDENT_ALERT_LABELS: Record<StudentAlertSignal, string> = {
  S1: "تکلیف سررسیدشده",
  S2: "عقب‌ماندگی از پلن",
  S3: "جلسات ثبت‌نشده",
  S4: "تست عقب‌افتاده از هدف",
  S5: "پلن مطالعه ندارد",
};

export function deriveStudentAlerts(
  context: StudentContextView,
  todayKey: string,
): StudentAlert[] {
  const alerts: StudentAlert[] = [];
  const push = (signal: StudentAlertSignal, count: number) => {
    if (count > 0) alerts.push({ signal, count, label: STUDENT_ALERT_LABELS[signal] });
  };

  // S1 — pending homework whose Iran day is already past.
  if (context.homework.status === "ok") {
    push(
      "S1",
      context.homework.data.items.filter(
        (item) => item.completedAt === null && iranDayKey(item.deadline) < todayKey,
      ).length,
    );
  }

  // S2 — subjects whose planned minutes exceed studied minutes.
  push(
    "S2",
    context.plan.rows.filter((row) => row.shortfallMinutes > 0).length,
  );

  // S3 — a plan exists but a recent week has no logged study block.
  const hasPlan = context.plan.plan !== null;
  if (hasPlan && context.weeklyHistory.status === "ok") {
    const currentWeek = weekStartKey(todayKey);
    const from = shiftDayKey(currentWeek, -7 * (UNLOGGED_WINDOW_WEEKS - 1));
    push(
      "S3",
      context.weeklyHistory.data.filter(
        (week) =>
          week.weekKey >= from &&
          week.weekKey <= currentWeek &&
          week.loggedBlocks === 0,
      ).length,
    );
  }

  // S4 — tests still owed against this week's target.
  if (hasPlan) {
    push(
      "S4",
      context.plan.totals.testsTarget - context.plan.totals.testsDone,
    );
  }

  // S5 — counselor-side: nothing to monitor until a plan exists.
  if (!hasPlan) push("S5", 1);

  return alerts;
}

export class GetCounselorDashboardUseCase {
  constructor(
    private readonly users: Pick<UserRepositoryPort, "listStudentsPaged">,
    private readonly context: Pick<GetStudentContextUseCase, "execute">,
    private readonly reviewStats?: ReviewStatsReader,
    private readonly batch?: Pick<BatchGeneration, "remaining">,
  ) {}

  async execute(input: {
    actor: Actor;
    /** Test seam for the Iran day boundary; defaults to today. */
    todayKey?: string;
  }): Promise<CounselorDashboardView> {
    // A student/operator without `group:manage` gets the honest empty state.
    // Admin does hold `group:manage`, but owns no students; the ownership
    // filter below keeps them from ever seeing another counselor's rows.
    if (!hasCapability(input.actor.role, "group:manage")) {
      return {
        students: [],
        unassigned: null,
        reviewRequests: null,
        batchRemaining: null,
      };
    }

    const todayKey = input.todayKey ?? iranDayKey(new Date());
    const page = await this.users.listStudentsPaged(
      "mine",
      input.actor.id,
      1,
      DASHBOARD_LIMIT,
    );

    const students: StudentAlertRow[] = [];
    const owned = page.items.filter(
      (student) => student.counselorId === input.actor.id,
    );
    for (let start = 0; start < owned.length; start += CONTEXT_CHUNK_SIZE) {
      const chunk = owned.slice(start, start + CONTEXT_CHUNK_SIZE);
      students.push(
        ...(await Promise.all(
          chunk.map((student) => this.readRow(input.actor, student, todayKey)),
        )),
      );
    }

    const reviewRequests: ReviewStatsBlock | null = this.reviewStats
      ? await this.reviewStats
          .execute({ actor: input.actor })
          .then((data) => ({ status: "ok" as const, data }))
          .catch(() => ({ status: "failed" as const }))
      : null;
    const batchRemaining = this.batch
      ? await this.batch.remaining({ actor: input.actor }).catch(() => null)
      : null;

    return { students, unassigned: null, reviewRequests, batchRemaining };
  }

  private async readRow(
    actor: Actor,
    student: StudentSummary,
    todayKey: string,
  ): Promise<StudentAlertRow> {
    try {
      const context = await this.context.execute({
        actor,
        studentId: student.id,
      });
      return {
        student,
        alerts: deriveStudentAlerts(context, todayKey),
        blockFailed:
          context.homework.status === "failed" ||
          context.weeklyHistory.status === "failed",
      };
    } catch {
      // Per-student isolation: one unreadable student never hides the others,
      // and the failure is surfaced instead of rendering as "no alerts".
      return { student, alerts: [], blockFailed: true };
    }
  }
}
