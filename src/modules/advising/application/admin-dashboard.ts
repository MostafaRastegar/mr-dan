/**
 * Admin supervisory dashboard: five independent read-only blocks.
 *
 * Each block is isolated, so a failing source marks only that block as failed
 * (`خواندن ناموفق`) and never blanks the page. The RAG block is a structural
 * dependency on the existing `AdminStatsUseCase`, not a cross-module import.
 * The supervision block's table filter/sort/page is applied here, over the
 * bounded aggregate rows the port returns.
 */

import type {
  AdminMetricsPort,
  SupervisionCounselor,
  SupervisionSnapshot,
  SupervisionStatusFilter,
} from "@/modules/advising/domain/ports";
import type { ReviewRequestStats } from "@/modules/advising/domain/models";
import { hasCapability } from "@/modules/advising/domain/capabilities";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { ReviewStatsReader } from "@/modules/advising/application/review-request";

export const FAILED_INGESTION_LIMIT = 5;

/** One page of the supervision table; 10 is the house table size. */
export const SUPERVISION_PAGE_SIZE = 10;

export type SupervisionFilters = {
  name: string;
  status: SupervisionStatusFilter;
  page: number;
};

export const DEFAULT_SUPERVISION_FILTERS: SupervisionFilters = {
  name: "",
  status: "all",
  page: 1,
};

/** The block's data: global gap counters plus exactly one page of rows. */
export type SupervisionTableData = SupervisionSnapshot & {
  total: number;
  page: number;
  pageSize: number;
};

export type AdminMetricsBlock<T> =
  | { status: "ok"; data: T }
  | { status: "failed" };

export interface RagStatsOutput {
  documents: number;
  chunks: number;
  conversations: number;
  cache: { exact: number; semantic: number };
  upstream: Record<string, "ok" | "unavailable">;
}

export interface RagStatsReader {
  execute(): Promise<RagStatsOutput>;
}

export type GetAdminDashboardOutput = {
  usersByRole: AdminMetricsBlock<
    Awaited<ReturnType<AdminMetricsPort["countUsersByRole"]>>
  >;
  coverage: AdminMetricsBlock<
    Awaited<ReturnType<AdminMetricsPort["countStudentCoverage"]>>
  >;
  ingestion: AdminMetricsBlock<
    Awaited<ReturnType<AdminMetricsPort["failedIngestionRuns"]>>
  >;
  rag: AdminMetricsBlock<RagStatsOutput>;
  supervision: AdminMetricsBlock<SupervisionTableData>;
  /** Null when unwired (backend stage injects the real stats reader). */
  reviewRequests: AdminMetricsBlock<ReviewRequestStats> | null;
};

async function block<T>(read: () => Promise<T>): Promise<AdminMetricsBlock<T>> {
  try {
    return { status: "ok", data: await read() };
  } catch {
    return { status: "failed" };
  }
}

/** Contract sort: most students-without-plan first, then roster size, then name. */
function sortCounselors(rows: SupervisionCounselor[]): SupervisionCounselor[] {
  return [...rows].sort(
    (a, b) =>
      b.studentsWithoutPlan - a.studentsWithoutPlan ||
      b.studentCount - a.studentCount ||
      a.fullName.localeCompare(b.fullName, "fa"),
  );
}

/** The table's status filter runs on the aggregate rows, never on students. */
export function matchesCounselorStatus(
  row: SupervisionCounselor,
  status: SupervisionStatusFilter,
): boolean {
  if (status === "overdue") return row.hasOverdueHomework;
  if (status === "planless") return row.studentsWithoutPlan > 0;
  if (status === "no-students") return row.studentCount === 0;
  return true;
}

/** A stale `?counselorPage=99` must not blank the table. */
function clampPage(page: number, total: number): number {
  const lastPage = Math.max(1, Math.ceil(total / SUPERVISION_PAGE_SIZE));
  return Math.min(Math.max(1, page), lastPage);
}

export class GetAdminDashboardUseCase {
  constructor(
    private readonly metrics: AdminMetricsPort,
    private readonly ragStats: RagStatsReader,
    private readonly reviewStats?: ReviewStatsReader,
  ) {}

  async execute(
    filters: SupervisionFilters = DEFAULT_SUPERVISION_FILTERS,
    actor?: Actor,
  ): Promise<GetAdminDashboardOutput> {
    const [usersByRole, coverage, ingestion, rag, supervision, reviewRequests] =
      await Promise.all([
        block(() => this.metrics.countUsersByRole()),
        block(() => this.metrics.countStudentCoverage()),
        block(() => this.metrics.failedIngestionRuns(FAILED_INGESTION_LIMIT)),
        block(() => this.ragStats.execute()),
        block(async () => {
          const snapshot = await this.metrics.readSupervisionSnapshot({
            name: filters.name.trim(),
          });
          // Counters stay global; only the table rows are filtered and paged.
          const matching = snapshot.counselors.filter((row) =>
            matchesCounselorStatus(row, filters.status),
          );
          const sorted = sortCounselors(matching);
          const total = sorted.length;
          const page = clampPage(filters.page, total);
          const start = (page - 1) * SUPERVISION_PAGE_SIZE;
          return {
            ...snapshot,
            total,
            page,
            pageSize: SUPERVISION_PAGE_SIZE,
            counselors: sorted.slice(start, start + SUPERVISION_PAGE_SIZE),
          };
        }),
        this.reviewStats &&
        actor &&
        hasCapability(actor.role, "supervise:read")
          ? block(() => this.reviewStats!.execute({ actor }))
          : null,
      ]);
    return { usersByRole, coverage, ingestion, rag, supervision, reviewRequests };
  }
}
