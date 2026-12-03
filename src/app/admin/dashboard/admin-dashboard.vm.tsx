"use client";

import type {
  AdminMetricsBlock,
  GetAdminDashboardOutput,
  SupervisionFilters,
} from "@/modules/advising/application/admin-dashboard";

import {
  AdminDashboardView,
  type AdminDashboardStates,
  type BlockState,
} from "./admin-dashboard.view";

export { AdminDashboardError, AdminDashboardSkeleton } from "./admin-dashboard.view";

function stateOf<T>(
  block: AdminMetricsBlock<T>,
  isEmpty: (data: T) => boolean,
): BlockState {
  if (block.status === "failed") return "failed";
  return isEmpty(block.data) ? "empty" : "ok";
}

/** Resolves the per-block empty/failed states so the view stays declarative. */
export function AdminDashboardWrapper({
  dashboard,
  filters,
}: {
  dashboard: GetAdminDashboardOutput;
  filters: SupervisionFilters;
}) {
  const states: AdminDashboardStates = {
    users: stateOf(dashboard.usersByRole, (rows) => rows.length === 0),
    coverage: stateOf(dashboard.coverage, (coverage) => coverage.students === 0),
    ingestion: stateOf(
      dashboard.ingestion,
      (ingestion) => ingestion.failedCount === 0 && ingestion.recent.length === 0,
    ),
    rag: stateOf(
      dashboard.rag,
      (rag) =>
        rag.documents +
          rag.chunks +
          rag.conversations +
          rag.cache.exact +
          rag.cache.semantic ===
        0,
    ),
    supervision: stateOf(
      dashboard.supervision,
      (snapshot) =>
        snapshot.studentsWithoutCounselor === 0 &&
        snapshot.studentsWithoutPlan === 0 &&
        snapshot.counselorsWithoutStudents === 0 &&
        snapshot.counselors.length === 0,
    ),
    reviewRequests: dashboard.reviewRequests
      ? stateOf(
          dashboard.reviewRequests,
          (stats) => stats.open === 0 && stats.thisWeek === 0,
        )
      : "ok",
  };
  return (
    <AdminDashboardView
      dashboard={dashboard}
      states={states}
      supervisionFilters={filters}
    />
  );
}
