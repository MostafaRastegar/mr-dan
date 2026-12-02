/**
 * Pure view-model helpers for the counselor dashboard table.
 *
 * The table is client-side: filtering (name search + per-signal column
 * filters), ordering and counting run on the full list the use case returned,
 * so the use case never pretends to page.
 */

import type {
  StudentAlertRow,
  StudentAlertSignal,
} from "@/modules/advising/application/counselor-dashboard";

export const SIGNAL_ORDER: readonly StudentAlertSignal[] = [
  "S1",
  "S2",
  "S3",
  "S4",
  "S5",
];

export type AlertFilterValue = "has" | "none";

/** Antd column `filters` entries shared by every signal column. */
export const ALERT_FILTER_OPTIONS: ReadonlyArray<{
  text: string;
  value: AlertFilterValue;
}> = [
  { text: "هشدار دارد", value: "has" },
  { text: "هشدار ندارد", value: "none" },
];

export function alertCount(row: StudentAlertRow): number {
  return row.alerts.length;
}

export function signalCount(
  row: StudentAlertRow,
  signal: StudentAlertSignal,
): number {
  return row.alerts.find((alert) => alert.signal === signal)?.count ?? 0;
}

/**
 * A cell's render state. Alerts are derived only from blocks that read
 * successfully, so a `blockFailed` row still shows a known count when one
 * block succeeded; an empty failed cell is unknown, never "no alert".
 */
export function cellState(
  row: StudentAlertRow,
  signal: StudentAlertSignal,
): { count: number; unknown: boolean } {
  const count = signalCount(row, signal);
  if (count > 0) return { count, unknown: false };
  return { count: 0, unknown: row.blockFailed };
}

/** Antd calls `onFilter` once per checked value and ORs the results. */
export function matchesAlertFilter(
  row: StudentAlertRow,
  signal: StudentAlertSignal,
  values?: readonly AlertFilterValue[],
): boolean {
  if (!values || values.length === 0) return true;
  const has = signalCount(row, signal) > 0;
  return values.some((value) => (value === "has" ? has : !has));
}

export type AlertFilterState = Partial<
  Record<StudentAlertSignal, AlertFilterValue[]>
>;

/** Antd hands back `Record<string, FilterValue | null>`; keep only our values. */
export function toAlertFilters(
  raw: Record<string, readonly unknown[] | null | undefined>,
): AlertFilterState {
  const next: AlertFilterState = {};
  for (const signal of SIGNAL_ORDER) {
    const values = (raw[signal] ?? []).filter(
      (value): value is AlertFilterValue => value === "has" || value === "none",
    );
    if (values.length > 0) next[signal] = values;
  }
  return next;
}

/** One entry per active column filter; columns AND, values inside OR. */
export function applyAlertFilters(
  rows: readonly StudentAlertRow[],
  filters: AlertFilterState,
): StudentAlertRow[] {
  const active = SIGNAL_ORDER.filter(
    (signal) => (filters[signal]?.length ?? 0) > 0,
  );
  if (active.length === 0) return [...rows];
  return rows.filter((row) =>
    active.every((signal) => matchesAlertFilter(row, signal, filters[signal])),
  );
}

export function filterRows(
  rows: readonly StudentAlertRow[],
  search: string,
): StudentAlertRow[] {
  const needle = search.trim().toLocaleLowerCase("fa");
  if (needle === "") return [...rows];
  return rows.filter((row) =>
    row.student.fullName.toLocaleLowerCase("fa").includes(needle),
  );
}

export type SortField = "" | "name" | "alerts" | StudentAlertSignal;
export type SortOrder = "asc" | "desc";

/** Default order is "most alerts first", name breaks ties. */
export function sortRows(
  rows: readonly StudentAlertRow[],
  field: SortField,
  order?: SortOrder,
): StudentAlertRow[] {
  const byName = (a: StudentAlertRow, b: StudentAlertRow) =>
    a.student.fullName.localeCompare(b.student.fullName, "fa");
  const direction = order ?? (field === "name" ? "asc" : "desc");
  const sign = direction === "asc" ? 1 : -1;
  const value = (row: StudentAlertRow): number => {
    if (field === "" || field === "alerts") return alertCount(row);
    if (field === "name") return 0;
    return signalCount(row, field);
  };
  const copy = [...rows];
  copy.sort((a, b) =>
    field === "name" ? sign * byName(a, b) : sign * (value(a) - value(b)) || byName(a, b),
  );
  return copy;
}

/** Comparator for one signal column's own sorter. */
export function compareSignal(
  signal: StudentAlertSignal,
): (a: StudentAlertRow, b: StudentAlertRow) => number {
  return (a, b) => signalCount(a, signal) - signalCount(b, signal);
}

/** `""` = همه, `any` = any alert, `none` = no alert at all, `Sx` = that signal. */
export type StatusFilter = "" | "any" | "none" | StudentAlertSignal;

export type TableFilters = {
  q: string;
  status: StatusFilter;
  grade: string;
  sort: SortField;
  order: SortOrder;
};

const DEFAULT_SORT: SortField = "alerts";
const DEFAULT_ORDER: SortOrder = "desc";

export const EMPTY_FILTERS: TableFilters = {
  q: "",
  status: "",
  grade: "",
  sort: "",
  order: DEFAULT_ORDER,
};

/** URL params are untrusted input: anything unknown degrades to «همه». */
export function parseStatus(raw: string | undefined): StatusFilter {
  if (raw === "any" || raw === "none") return raw;
  return SIGNAL_ORDER.find((signal) => signal === raw) ?? "";
}

/** `""` means the default (`alerts`/`desc`); unknown values degrade to that. */
export function parseSort(raw: string | undefined): SortField {
  if (raw === "name" || raw === "alerts") return raw;
  return SIGNAL_ORDER.find((signal) => signal === raw) ?? "";
}

export function parseSortOrder(raw: string | undefined): SortOrder {
  return raw === "asc" ? "asc" : DEFAULT_ORDER;
}

export function readFilters(params: {
  q?: string;
  status?: string;
  grade?: string;
  sort?: string;
  order?: string;
}): TableFilters {
  return {
    q: params.q ?? "",
    status: parseStatus(params.status),
    grade: params.grade ?? "",
    sort: parseSort(params.sort),
    order: parseSortOrder(params.order),
  };
}

export function matchesStatus(
  row: StudentAlertRow,
  status: StatusFilter,
): boolean {
  if (status === "") return true;
  if (status === "any") return row.alerts.length > 0;
  if (status === "none") return row.alerts.length === 0;
  return signalCount(row, status) > 0;
}

/** Grades come from the loaded rows; null grades are simply not offered. */
export function gradeOptions(rows: readonly StudentAlertRow[]): string[] {
  const grades = new Set<string>();
  for (const row of rows) {
    if (row.student.grade) grades.add(row.student.grade);
  }
  return [...grades].sort((a, b) => a.localeCompare(b, "fa"));
}

export function matchesGrade(row: StudentAlertRow, grade: string): boolean {
  if (grade === "") return true;
  return row.student.grade === grade;
}

export function applyFilters(
  rows: readonly StudentAlertRow[],
  filters: TableFilters,
): StudentAlertRow[] {
  return rows.filter(
    (row) =>
      matchesStatus(row, filters.status) && matchesGrade(row, filters.grade),
  );
}

/** The URL is the filter state: `page` is 1-based and omitted when 1. */
export function buildFilterUrl(
  basePath: string,
  filters: TableFilters,
  page = 1,
): string {
  const query = new URLSearchParams();
  const q = filters.q.trim();
  const sort = filters.sort || DEFAULT_SORT;
  const order = filters.order || DEFAULT_ORDER;
  if (q) query.set("q", q);
  if (filters.status) query.set("status", filters.status);
  if (filters.grade) query.set("grade", filters.grade);
  // Default sort (alerts/desc) is implicit; only a deviation is in the URL.
  if (sort !== DEFAULT_SORT) query.set("sort", sort);
  if (sort !== DEFAULT_SORT || order !== DEFAULT_ORDER) {
    query.set("order", order);
  }
  if (page > 1) query.set("page", String(page));
  const search = query.toString();
  return search ? `${basePath}?${search}` : basePath;
}

export type DashboardSummary = {
  students: number;
  /** Students with at least one derived signal (a failed read is not an alert). */
  alerted: number;
  withoutPlan: number;
  bySignal: Record<StudentAlertSignal, number>;
};

export function summarize(rows: readonly StudentAlertRow[]): DashboardSummary {
  const bySignal: Record<StudentAlertSignal, number> = {
    S1: 0,
    S2: 0,
    S3: 0,
    S4: 0,
    S5: 0,
  };
  let alerted = 0;
  let withoutPlan = 0;
  for (const row of rows) {
    if (row.alerts.length > 0) alerted += 1;
    if (row.alerts.some((alert) => alert.signal === "S5")) withoutPlan += 1;
    for (const alert of row.alerts) bySignal[alert.signal] += alert.count;
  }
  return { students: rows.length, alerted, withoutPlan, bySignal };
}
