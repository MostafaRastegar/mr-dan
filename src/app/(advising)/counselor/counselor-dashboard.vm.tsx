"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { CounselorDashboardView } from "@/modules/advising/application/counselor-dashboard";
import {
  EMPTY_FILTERS,
  applyAlertFilters,
  applyFilters,
  buildFilterUrl,
  filterRows,
  gradeOptions,
  sortRows,
  summarize,
  type AlertFilterState,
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
  filters,
  page,
  canManageStudents,
  canGenerate,
}: {
  dashboard: CounselorDashboardView;
  filters: TableFilters;
  page: number;
  canManageStudents: boolean;
  canGenerate: boolean;
}) {
  const router = useRouter();
  const [filterValues, setFilterValues] = useState<TableFilters>(filters);
  const [alertFilters, setAlertFilters] = useState<AlertFilterState>({});
  const [filterOpen, setFilterOpen] = useState(false);
  // Bumped on every reset/apply so the table remounts and drops the antd-local
  // column filters even when the URL itself does not change.
  const [tableEpoch, setTableEpoch] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(() => new Date());
  const [navigating, startNavigation] = useTransition();
  const [refreshing, startRefresh] = useTransition();

  // The URL is the applied filter state: an external navigation rewrites the
  // inputs and clears the antd column filters (the table remounts on `key`).
  useEffect(() => {
    setFilterValues(filters);
    setAlertFilters({});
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
  // Client-side only: the use case returns the full list, so search → status →
  // grade → sort always run on that list (no fake server paging). Sort and
  // order come from the URL, like every other filter.
  const rows: DashboardTableRow[] = useMemo(
    () =>
      applyAlertFilters(
        sortRows(
          filterRows(applyFilters(dashboard.students, filters), filters.q),
          filters.sort,
          filters.order,
        ),
        alertFilters,
      ).map((row) => ({ ...row, id: row.student.id })),
    [dashboard.students, filters, alertFilters],
  );

  return (
    <DashboardView
      rows={rows}
      summary={summary}
      appliedFilters={filters}
      filterValues={filterValues}
      tableEpoch={tableEpoch}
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
      // A card whose href equals the current URL would otherwise not
      // re-render, leaving a stale column funnel in place.
      onOverviewNavigate={() => {
        setAlertFilters({});
        setTableEpoch((epoch) => epoch + 1);
      }}
      onFilterChange={(patch) =>
        setFilterValues((current) => ({ ...current, ...patch }))
      }
      onApplyFilters={() => {
        setAlertFilters({});
        setTableEpoch((epoch) => epoch + 1);
        startNavigation(() => router.push(buildFilterUrl(BASE_PATH, filterValues)));
      }}
      onReset={() => {
        setFilterValues(EMPTY_FILTERS);
        setAlertFilters({});
        setTableEpoch((epoch) => epoch + 1);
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
      onAlertFiltersChange={setAlertFilters}
      onRefresh={() => startRefresh(() => router.refresh())}
      canManageStudents={canManageStudents}
      reviewRequests={dashboard.reviewRequests}
      batchRemaining={dashboard.batchRemaining}
      canGenerate={canGenerate}
    />
  );
}
