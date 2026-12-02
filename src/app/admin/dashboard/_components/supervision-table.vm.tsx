"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import type { SupervisionFilters } from "@/modules/advising/application/admin-dashboard";
import type {
  SupervisionCounselor,
  SupervisionStatusFilter,
} from "@/modules/advising/domain/ports";
import { buildSupervisionFilterUrl } from "@/modules/advising/presentation/admin-dashboard-table";

import { SupervisionTableView } from "./supervision-table.view";

/**
 * The URL is the applied filter state; this component only keeps the text
 * being typed and pushes a new URL, so the server refilters and repages.
 */
export function SupervisionTable({
  rows,
  total,
  page,
  pageSize,
  filters,
}: {
  rows: readonly SupervisionCounselor[];
  total: number;
  page: number;
  pageSize: number;
  filters: SupervisionFilters;
}) {
  const router = useRouter();
  const [name, setName] = useState(filters.name);
  const [navigating, startNavigation] = useTransition();

  // An external navigation (back/forward) rewrites the input.
  useEffect(() => {
    setName(filters.name);
  }, [filters.name]);

  // A filter change lands on page 1; a pager move carries the requested page.
  const go = (next: Partial<SupervisionFilters>) =>
    startNavigation(() =>
      router.push(
        buildSupervisionFilterUrl({ ...filters, ...next }, next.page ?? 1),
      ),
    );

  return (
    <SupervisionTableView
      rows={rows}
      total={total}
      page={page}
      pageSize={pageSize}
      name={name}
      status={filters.status}
      loading={navigating}
      onNameChange={(value) => {
        setName(value);
        go({ name: value });
      }}
      onStatusChange={(value: SupervisionStatusFilter) => go({ status: value })}
      onPageChange={(next) => go({ page: next })}
    />
  );
}
