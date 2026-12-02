/**
 * Pure view-model helpers for the admin dashboard's supervision table.
 *
 * The table is client-side: the supervisor snapshot is bounded by the
 * counselor count, so filtering and paging run on the full list the use case
 * returned and the use case never pretends to page.
 */

import type { SupervisionCounselor } from "@/modules/advising/domain/ports";

export type CounselorStatusFilter = "all" | "overdue" | "planless" | "empty";

export type CounselorFilter = {
  name: string;
  status: CounselorStatusFilter;
};

export const COUNSELOR_STATUS_OPTIONS: ReadonlyArray<{
  value: CounselorStatusFilter;
  label: string;
}> = [
  { value: "all", label: "همه" },
  { value: "overdue", label: "دارای تکلیف عقب‌افتاده" },
  { value: "planless", label: "دارای دانش‌آموز بدون پلن" },
  { value: "empty", label: "بدون دانش‌آموز" },
];

/** Name search AND status are combined; an empty filter matches every row. */
export function matchesCounselorFilter(
  row: SupervisionCounselor,
  filter: CounselorFilter,
): boolean {
  const needle = filter.name.trim().toLowerCase();
  if (needle && !row.fullName.toLowerCase().includes(needle)) return false;
  if (filter.status === "overdue") return row.hasOverdueHomework;
  if (filter.status === "planless") return row.studentsWithoutPlan > 0;
  if (filter.status === "empty") return row.studentCount === 0;
  return true;
}
