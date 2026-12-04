"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { CounselorDashboardView } from "@/modules/advising/application/counselor-dashboard";
import {
  EMPTY_FILTERS,
  buildFilterUrl,
  gradeOptions,
  summarize,
  type TableFilters,
} from "@/modules/advising/presentation/counselor-dashboard-table";

import {
  CounselorDashboardView as DashboardView,
  type DashboardTableRow,
} from "./counselor-dashboard.view";

// The page (a server component) renders these two as Suspense fallback / error
// boundary, so it must not import the view module directly: the view sits in
// the client-only graph behind `ResponsiveTable`.
export {
  CounselorDashboardError,
  CounselorDashboardSkeleton,
} from "./counselor-dashboard.view";

const BASE_PATH = "/counselor";
const PAGE_SIZE = 10;
const REFRESH_INTERVAL_MS = 180_000;

export function CounselorDashboardWrapper({
  dashboard,
  rows,
  filters,
  page,
  canManageStudents,
  canGenerate,
}: {
  dashboard: CounselorDashboardView;
  rows: DashboardTableRow[];
  filters: TableFilters;
  page: number;
  canManageStudents: boolean;
  canGenerate: boolean;
}) {
  const router = useRouter();
  const [filterValues, setFilterValues] = useState<TableFilters>(filters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(() => new Date());
  const [navigating, startNavigation] = useTransition();
  const [refreshing, startRefresh] = useTransition();

  // The URL is the applied filter state: an external navigation rewrites the
  // inputs, while the server returns the already-filtered rows.
  useEffect(() => {
    setFilterValues(filters);
  }, [filters.q, filters.status, filters.grade]);

  useEffect(() => {
    setLastUpdated(new Date());
  }, [dashboard]);

  // One timer for the 3-minute auto-refresh; a landed refresh is a new
  // `dashboard` prop, which bumps the timestamp above.
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [router]);

  const summary = useMemo(
    () => summarize(dashboard.students),
    [dashboard.students],
  );
  const grades = useMemo(
    () => gradeOptions(dashboard.students),
    [dashboard.students],
  );

  return (
    <DashboardView
      rows={rows}
      summary={summary}
      appliedFilters={filters}
      filterValues={filterValues}
      grades={grades}
      page={page}
      pageSize={PAGE_SIZE}
      loading={navigating}
      lastUpdated={lastUpdated.toLocaleTimeString("fa-IR", {
        hour: "2-digit",
        minute: "2-digit",
      })}
      refreshing={refreshing}
      filterOpen={filterOpen}
      onFilterOpenChange={setFilterOpen}
      onFilterChange={(patch) =>
        setFilterValues((current) => ({ ...current, ...patch }))
      }
      onApplyFilters={() => {
        startNavigation(() => router.push(buildFilterUrl(BASE_PATH, filterValues)));
      }}
      onReset={() => {
        setFilterValues(EMPTY_FILTERS);
        startNavigation(() => router.push(BASE_PATH));
      }}
      onPageChange={(next) =>
        startNavigation(() => router.push(buildFilterUrl(BASE_PATH, filters, next)))
      }
      onSortChange={(sort, order) => {
        // Sorting is URL state too, and a new order lands on page 1.
        startNavigation(() =>
          router.push(buildFilterUrl(BASE_PATH, { ...filters, sort, order }, 1)),
        );
      }}
      onRefresh={() => startRefresh(() => router.refresh())}
      canManageStudents={canManageStudents}
      reviewRequests={dashboard.reviewRequests}
      batchRemaining={dashboard.batchRemaining}
      canGenerate={canGenerate}
    />
  );
}
