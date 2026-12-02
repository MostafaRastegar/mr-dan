/**
 * Admin supervisory dashboard: four independent read-only blocks.
 *
 * Each block is isolated, so a failing source marks only that block as failed
 * (`خواندن ناموفق`) and never blanks the page. The RAG block is a structural
 * dependency on the existing `AdminStatsUseCase`, not a cross-module import.
 */

import type {
  AdminMetricsPort,
  SupervisionCounselor,
  SupervisionSnapshot,
} from "@/modules/advising/domain/ports";

export const FAILED_INGESTION_LIMIT = 5;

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
  supervision: AdminMetricsBlock<SupervisionSnapshot>;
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

export class GetAdminDashboardUseCase {
  constructor(
    private readonly metrics: AdminMetricsPort,
    private readonly ragStats: RagStatsReader,
  ) {}

  async execute(): Promise<GetAdminDashboardOutput> {
    const [usersByRole, coverage, ingestion, rag, supervision] =
      await Promise.all([
        block(() => this.metrics.countUsersByRole()),
        block(() => this.metrics.countStudentCoverage()),
        block(() => this.metrics.failedIngestionRuns(FAILED_INGESTION_LIMIT)),
        block(() => this.ragStats.execute()),
        block(async () => {
          const snapshot = await this.metrics.readSupervisionSnapshot();
          return {
            ...snapshot,
            counselors: sortCounselors(snapshot.counselors),
          };
        }),
      ]);
    return { usersByRole, coverage, ingestion, rag, supervision };
  }
}
