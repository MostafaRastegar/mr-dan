/**
 * URL helpers for the admin dashboard's supervision table.
 *
 * The URL is the filter state: `?counselorQ=&counselorStatus=&counselorPage=`.
 * The server reads them, the use case filters/sorts/pages, and the client only
 * pushes a new URL (same idiom as the counselor dashboard).
 */

import type { SupervisionFilters } from "@/modules/advising/application/admin-dashboard";
import type { SupervisionStatusFilter } from "@/modules/advising/domain/ports";

export const SUPERVISION_BASE_PATH = "/admin/dashboard";

export const COUNSELOR_STATUS_OPTIONS: ReadonlyArray<{
  value: SupervisionStatusFilter;
  label: string;
}> = [
  { value: "all", label: "همه" },
  { value: "overdue", label: "دارای تکلیف عقب‌افتاده" },
  { value: "planless", label: "دارای دانش‌آموز بدون پلن" },
  { value: "no-students", label: "بدون دانش‌آموز" },
];

/** URL params are untrusted input: anything unknown degrades to «همه». */
export function parseCounselorStatus(
  raw: string | undefined,
): SupervisionStatusFilter {
  if (raw === "overdue" || raw === "planless" || raw === "no-students") {
    return raw;
  }
  return "all";
}

export function parseCounselorPage(raw: string | undefined): number {
  const page = Math.floor(Number(raw));
  return Number.isFinite(page) && page >= 1 ? page : 1;
}

export type SupervisionSearchParams = {
  counselorQ?: string;
  counselorStatus?: string;
  counselorPage?: string;
};

export function readSupervisionFilters(
  params: SupervisionSearchParams,
): SupervisionFilters {
  return {
    name: (params.counselorQ ?? "").trim(),
    status: parseCounselorStatus(params.counselorStatus),
    page: parseCounselorPage(params.counselorPage),
  };
}

/** Only non-default params are emitted; page 1 is implicit. */
export function buildSupervisionFilterUrl(
  filters: SupervisionFilters,
  page = 1,
): string {
  const query = new URLSearchParams();
  const name = filters.name.trim();
  if (name) query.set("counselorQ", name);
  if (filters.status !== "all") query.set("counselorStatus", filters.status);
  if (page > 1) query.set("counselorPage", String(page));
  const search = query.toString();
  return search ? `${SUPERVISION_BASE_PATH}?${search}` : SUPERVISION_BASE_PATH;
}
