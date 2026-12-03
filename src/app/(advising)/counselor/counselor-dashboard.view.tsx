import Link from "next/link";
import { Button, Empty, Input, Select, Skeleton, Tag } from "antd";
import type { TableProps } from "antd";
import { IconFilter, IconRefresh } from "@tabler/icons-react";

import { FormSheet } from "@/app/_components/form-sheet";
import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TEST_IDS } from "@/constants/test-ids";
import type { ReviewStatsBlock } from "@/modules/advising/application/review-request";
import { BatchGeneratePanel } from "./_components/batch-generate.vm";
import {
  DASHBOARD_LIMIT,
  STUDENT_ALERT_LABELS,
  type StudentAlertRow,
  type StudentAlertSignal,
} from "@/modules/advising/application/counselor-dashboard";
import {
  ALERT_FILTER_OPTIONS,
  EMPTY_FILTERS,
  SIGNAL_ORDER,
  buildFilterUrl,
  cellState,
  compareSignal,
  matchesAlertFilter,
  toAlertFilters,
  type AlertFilterState,
  type AlertFilterValue,
  type DashboardSummary,
  type SortField,
  type SortOrder,
  type TableFilters,
} from "@/modules/advising/presentation/counselor-dashboard-table";

import type { ReactNode } from "react";

export type DashboardTableRow = StudentAlertRow & { id: string };

const BASE_PATH = "/counselor";
const SCOPE = "همهٔ دانش‌آموزان من";

const LINK_CLASS =
  "inline-flex min-h-11 items-center text-sm font-semibold text-teal-700 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";

/** Column headers use the product wording, not the alert body label. */
const ALERT_TITLES: Record<StudentAlertSignal, string> = {
  S1: "تکلیف سررسیدشده",
  S2: "کسری پلن",
  S3: "جلسات ثبت‌نشده",
  S4: "فاصلهٔ تست تا هدف",
  S5: "پلن مطالعه",
};

const STATUS_OPTIONS = [
  { value: "", label: "همه" },
  { value: "any", label: "دارای هشدار" },
  { value: "none", label: "بدون هشدار" },
  ...SIGNAL_ORDER.map((signal) => ({
    value: signal,
    label: STUDENT_ALERT_LABELS[signal],
  })),
];

function AlertCell({
  row,
  signal,
}: {
  row: DashboardTableRow;
  signal: StudentAlertSignal;
}): ReactNode {
  const { count, unknown } = cellState(row, signal);
  if (count === 0) {
    return unknown ? (
      <span className="text-slate-400" aria-label="نامشخص — خواندن ناموفق">
        نامشخص
      </span>
    ) : (
      <span className="text-slate-400" aria-label="ندارد">
        —
      </span>
    );
  }
  return (
    <Tag
      color={signal === "S5" ? "blue" : "gold"}
      className="m-0 font-semibold tabular-nums"
      aria-label={`${STUDENT_ALERT_LABELS[signal]}: ${count}`}
      data-testid={TEST_IDS.COUNSELOR_DASHBOARD.ALERT(signal, row.student.id)}
    >
      {count.toLocaleString("fa-IR")}
    </Tag>
  );
}

/** antd's own order token, derived from the applied URL sort. */
function sortOrderFor(
  field: SortField,
  applied: TableFilters,
): "ascend" | "descend" | null {
  const current = applied.sort === "" ? "alerts" : applied.sort;
  if (current !== field) return null;
  return applied.order === "asc" ? "ascend" : "descend";
}

function alertColumns(applied: TableFilters): NonNullable<
  TableProps<DashboardTableRow>["columns"]
> {
  return SIGNAL_ORDER.map((signal) => ({
    title: ALERT_TITLES[signal],
    key: signal,
    width: 132,
    align: "center" as const,
    filters: ALERT_FILTER_OPTIONS.map((option) => ({
      text: option.text,
      value: option.value,
    })),
    onFilter: (value, row) =>
      matchesAlertFilter(row, signal, [value as AlertFilterValue]),
    sorter: compareSignal(signal),
    // Sort is URL state: antd renders the arrow from the applied field/order.
    sortOrder: sortOrderFor(signal, applied),
    // antd hardcodes tabIndex=-1 on its filter trigger; this focusable button
    // restores keyboard access (Enter/Space bubbles to the click trigger).
    filterIcon: (filtered: boolean) => (
      <button
        type="button"
        aria-label={`فیلتر ${ALERT_TITLES[signal]}`}
        className={`inline-flex h-6 w-6 items-center justify-center rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
          filtered ? "text-teal-700" : "text-slate-400"
        }`}
      >
        <IconFilter size={14} aria-hidden />
      </button>
    ),
    render: (_: unknown, row: DashboardTableRow) => (
      <AlertCell row={row} signal={signal} />
    ),
  }));
}

function buildColumns(
  applied: TableFilters,
): NonNullable<TableProps<DashboardTableRow>["columns"]> {
  return [
    {
      title: "دانش‌آموز",
      key: "student",
      sorter: (a, b) => a.student.fullName.localeCompare(b.student.fullName, "fa"),
      sortOrder: sortOrderFor("name", applied),
      render: (_, row) => (
        <div
          data-testid={TEST_IDS.COUNSELOR_DASHBOARD.CARD(row.student.id)}
          className="flex flex-col"
        >
          <Link href={`${BASE_PATH}/students/${row.student.id}`} className={LINK_CLASS}>
            {row.student.fullName}
          </Link>
          <span className="text-xs text-slate-500">
            {row.student.grade ?? "—"} · {row.student.fieldOfStudy ?? "—"}
          </span>
          {row.blockFailed ? (
            <span
              data-testid={TEST_IDS.COUNSELOR_DASHBOARD.BLOCK_FAILED(row.student.id)}
              className="mt-1 text-xs text-rose-800"
            >
              خواندن اطلاعات عقب‌ماندگی این دانش‌آموز ناموفق بود
            </span>
          ) : null}
        </div>
      ),
    },
    ...alertColumns(applied),
    {
      title: "عملیات",
      key: "actions",
      render: (_, row) => (
        <Link
          href={`${BASE_PATH}/students/${row.student.id}`}
          className="inline-flex min-h-11 items-center whitespace-nowrap text-sm text-teal-700 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          data-testid={TEST_IDS.COUNSELOR_DASHBOARD.ACTION(row.student.id)}
        >
          مشاهده
        </Link>
      ),
    },
  ];
}

function filterCount(filters: TableFilters): number {
  return [filters.q.trim(), filters.status, filters.grade].filter(Boolean).length;
}

function FilterFields({
  filters,
  grades,
  onFilterChange,
  suffix,
}: {
  filters: TableFilters;
  grades: readonly string[];
  onFilterChange: (patch: Partial<TableFilters>) => void;
  suffix: string;
}): ReactNode {
  return (
    <>
      <div className="space-y-1.5">
        <label htmlFor={`counselor-filter-grade${suffix}`} className="text-sm">
          پایه تحصیلی
        </label>
        <Select<string>
          id={`counselor-filter-grade${suffix}`}
          size="large"
          className="!h-11 w-full min-w-40 md:w-auto"
          value={filters.grade}
          options={[
            { value: "", label: "همه" },
            ...grades.map((grade) => ({ value: grade, label: grade })),
          ]}
          onChange={(grade) => onFilterChange({ grade })}
          data-testid={suffix ? undefined : TEST_IDS.COUNSELOR_DASHBOARD.FILTER_GRADE}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`counselor-filter-status${suffix}`} className="text-sm">
          وضعیت
        </label>
        <Select<string>
          id={`counselor-filter-status${suffix}`}
          size="large"
          className="!h-11 w-full min-w-40 md:w-auto"
          value={filters.status}
          options={STATUS_OPTIONS}
          onChange={(value) => onFilterChange({ status: value as TableFilters["status"] })}
          data-testid={suffix ? undefined : TEST_IDS.COUNSELOR_DASHBOARD.FILTER_STATUS}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`counselor-filter-q${suffix}`} className="text-sm">
          جستجو
        </label>
        <Input
          id={`counselor-filter-q${suffix}`}
          size="large"
          className="min-h-11 w-full min-w-56 md:w-auto"
          placeholder="نام دانش‌آموز"
          value={filters.q}
          onChange={(event) => onFilterChange({ q: event.target.value })}
          data-testid={suffix ? undefined : TEST_IDS.COUNSELOR_DASHBOARD.SEARCH}
        />
      </div>
    </>
  );
}

function StatCard({
  card,
  href,
  label,
  scope,
  value,
  onNavigate,
}: {
  card: "students" | "alerted" | "without-plan";
  href: string;
  label: string;
  scope: string;
  value: number;
  onNavigate: () => void;
}): ReactNode {
  return (
    <div data-testid={TEST_IDS.COUNSELOR_DASHBOARD.OVERVIEW(card)}>
      <Link
        href={href}
        onClick={onNavigate}
        aria-label={`نمایش ${label}`}
        data-testid={TEST_IDS.COUNSELOR_DASHBOARD.OVERVIEW_LINK(card)}
        className="block min-h-11 rounded-xl border border-slate-200 bg-white p-4 text-inherit no-underline hover:border-teal-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
      >
        <p className="m-0 text-xs text-slate-500">{label}</p>
        <p className="m-0 mt-1 text-2xl font-bold tabular-nums text-slate-900">
          {value.toLocaleString("fa-IR")}
        </p>
        <p className="m-0 mt-1 text-xs text-slate-400">{scope}</p>
      </Link>
    </div>
  );
}

function ReviewStatsCard({
  block,
}: {
  block: ReviewStatsBlock | null;
}): ReactNode {
  if (!block) return null;
  return (
    <section
      aria-label="درخواست‌های بازبینی"
      data-testid={TEST_IDS.COUNSELOR_DASHBOARD.REVIEW_STATS}
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-lg font-semibold">درخواست‌های بازبینی</h2>
        <Link href="/counselor/requests" className={LINK_CLASS}>
          مشاهدهٔ صف
        </Link>
      </div>
      {block.status === "failed" ? (
        <p
          role="alert"
          data-testid={TEST_IDS.COUNSELOR_DASHBOARD.REVIEW_STATS_FAILED}
          className="m-0 mt-3 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900"
        >
          خواندن آمار درخواست‌ها ناموفق بود.
        </p>
      ) : block.data.open === 0 && block.data.thisWeek === 0 ? (
        <div
          data-testid={TEST_IDS.COUNSELOR_DASHBOARD.REVIEW_STATS_EMPTY}
          className="mt-3"
        >
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="درخواست بازبینی نیست"
          />
        </div>
      ) : (
        <dl className="m-0 mt-3 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <dt className="m-0 text-xs text-slate-500">باز</dt>
            <dd className="m-0 mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {block.data.open.toLocaleString("fa-IR")}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <dt className="m-0 text-xs text-slate-500">این هفته</dt>
            <dd className="m-0 mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {block.data.thisWeek.toLocaleString("fa-IR")}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}

export function CounselorDashboardView({
  rows,
  summary,
  appliedFilters,
  filterValues,
  tableEpoch,
  grades,
  page,
  pageSize,
  loading,
  lastUpdated,
  refreshing,
  filterOpen,
  onFilterOpenChange,
  onOverviewNavigate,
  onFilterChange,
  onApplyFilters,
  onReset,
  onPageChange,
  onSortChange,
  onAlertFiltersChange,
  onRefresh,
  canManageStudents,
  reviewRequests,
  batchRemaining,
  canGenerate,
}: {
  rows: DashboardTableRow[];
  summary: DashboardSummary;
  appliedFilters: TableFilters;
  filterValues: TableFilters;
  tableEpoch: number;
  grades: readonly string[];
  page: number;
  pageSize: number;
  loading: boolean;
  lastUpdated: string;
  refreshing: boolean;
  filterOpen: boolean;
  onFilterOpenChange: (open: boolean) => void;
  onOverviewNavigate: () => void;
  onFilterChange: (patch: Partial<TableFilters>) => void;
  onApplyFilters: () => void;
  onReset: () => void;
  onPageChange: (page: number) => void;
  onSortChange: (field: SortField, order: SortOrder) => void;
  onAlertFiltersChange: (filters: AlertFilterState) => void;
  onRefresh: () => void;
  canManageStudents: boolean;
  reviewRequests: ReviewStatsBlock | null;
  batchRemaining: number | null;
  canGenerate: boolean;
}): ReactNode {
  // Exactly DASHBOARD_LIMIT rows means the roster may continue past the cap.
  const scope =
    summary.students >= DASHBOARD_LIMIT
      ? `${DASHBOARD_LIMIT.toLocaleString("fa-IR")} دانش‌آموز اول`
      : SCOPE;

  if (summary.students === 0) {
    return (
      <div
        data-testid={TEST_IDS.COUNSELOR_DASHBOARD.EMPTY}
        className="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white p-6 text-center"
      >
        <Empty description="هنوز دانش‌آموزی به گروه شما اضافه نشده است" />
        {canManageStudents ? (
          <Link
            href={`${BASE_PATH}/students`}
            data-testid={TEST_IDS.COUNSELOR_DASHBOARD.ROSTER_LINK}
            className={LINK_CLASS}
          >
            مدیریت دانش‌آموزان
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className="flex flex-col gap-6"
      data-testid={TEST_IDS.COUNSELOR_DASHBOARD.PAGE}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-2xl font-bold">داشبورد مشاور</h1>
          <p className="m-0 text-sm text-slate-600">{scope}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="large"
            className="min-h-11"
            icon={<IconRefresh size={16} stroke={2} aria-hidden="true" />}
            onClick={onRefresh}
            loading={refreshing}
            disabled={refreshing}
            data-testid={TEST_IDS.COUNSELOR_DASHBOARD.REFRESH}
          >
            بروزرسانی
          </Button>
          <span
            aria-live="polite"
            data-testid={TEST_IDS.COUNSELOR_DASHBOARD.LAST_UPDATED}
            className="text-sm text-slate-600"
          >
            آخرین بروزرسانی: {lastUpdated}
          </span>
        </div>
      </header>

      {reviewRequests || (canGenerate && batchRemaining !== null) ? (
        <div className="grid gap-4 md:grid-cols-2">
          <ReviewStatsCard block={reviewRequests} />
          {canGenerate && batchRemaining !== null ? (
            <BatchGeneratePanel remaining={batchRemaining} />
          ) : null}
        </div>
      ) : null}

      <section
        aria-label="مرور کلی"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          card="students"
          href={BASE_PATH}
          label="دانش‌آموزان"
          scope={scope}
          value={summary.students}
          onNavigate={onOverviewNavigate}
        />
        <StatCard
          card="alerted"
          href={buildFilterUrl(BASE_PATH, { ...EMPTY_FILTERS, status: "any" })}
          label="دارای هشدار"
          scope={scope}
          value={summary.alerted}
          onNavigate={onOverviewNavigate}
        />
        <StatCard
          card="without-plan"
          href={buildFilterUrl(BASE_PATH, { ...EMPTY_FILTERS, status: "S5" })}
          label="بدون پلن مطالعه"
          scope={scope}
          value={summary.withoutPlan}
          onNavigate={onOverviewNavigate}
        />
        <div
          data-testid={TEST_IDS.COUNSELOR_DASHBOARD.OVERVIEW("signals")}
          className="rounded-xl border border-slate-200 bg-white p-4"
        >
          <p className="m-0 text-xs text-slate-500">هشدارها به تفکیک سیگنال</p>
          <dl className="m-0 mt-1 grid gap-0.5 text-sm">
            {SIGNAL_ORDER.map((entry) => (
              <div key={entry} className="flex items-baseline justify-between gap-2">
                <dt className="m-0 text-slate-600">
                  <Link
                    href={buildFilterUrl(BASE_PATH, { ...EMPTY_FILTERS, status: entry })}
                    aria-label={
                      entry === "S5"
                        ? "نمایش دانش‌آموزان بدون پلن مطالعه"
                        : `نمایش دانش‌آموزان با ${STUDENT_ALERT_LABELS[entry]}`
                    }
                    onClick={onOverviewNavigate}
                    data-testid={TEST_IDS.COUNSELOR_DASHBOARD.OVERVIEW_LINK(entry)}
                    className="inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                  >
                    {STUDENT_ALERT_LABELS[entry]}
                  </Link>
                </dt>
                <dd className="m-0 font-semibold tabular-nums text-slate-900">
                  {summary.bySignal[entry].toLocaleString("fa-IR")}
                </dd>
              </div>
            ))}
          </dl>
          <p className="m-0 mt-1 text-xs text-slate-400">{scope}</p>
        </div>
      </section>

      <section
        className="rounded-xl border border-slate-200 bg-white p-5"
        data-testid={TEST_IDS.COUNSELOR_DASHBOARD.FILTER_FORM}
      >
        <div className="mb-4 flex items-center justify-between gap-2 md:hidden">
          <h2 className="text-lg font-semibold">فیلتر دانش‌آموزان</h2>
          <Button
            icon={<IconFilter size={16} stroke={2} aria-hidden="true" />}
            onClick={() => onFilterOpenChange(true)}
            data-testid={TEST_IDS.COUNSELOR_DASHBOARD.FILTER_OPEN}
          >
            فیلتر
            {filterCount(appliedFilters) ? ` (${filterCount(appliedFilters)})` : ""}
          </Button>
        </div>
        <div className="hidden flex-col gap-3 md:flex md:flex-row md:flex-wrap md:items-end">
          <FilterFields
            filters={filterValues}
            grades={grades}
            onFilterChange={onFilterChange}
            suffix=""
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="primary"
              size="large"
              className="min-h-11"
              onClick={onApplyFilters}
              data-testid={TEST_IDS.COUNSELOR_DASHBOARD.FILTER_APPLY}
            >
              اعمال
            </Button>
            <Button
              size="large"
              className="min-h-11"
              onClick={onReset}
              data-testid={TEST_IDS.COUNSELOR_DASHBOARD.FILTER_RESET}
            >
              ریست
            </Button>
          </div>
        </div>

        <FormSheet
          open={filterOpen}
          onClose={() => onFilterOpenChange(false)}
          title="فیلتر دانش‌آموزان"
        >
          <div className="grid gap-3">
            <FilterFields
              filters={filterValues}
              grades={grades}
              onFilterChange={onFilterChange}
              suffix="-m"
            />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button
              type="primary"
              size="large"
              onClick={() => {
                onApplyFilters();
                onFilterOpenChange(false);
              }}
              data-testid={TEST_IDS.COUNSELOR_DASHBOARD.FILTER_APPLY_MOBILE}
            >
              اعمال
            </Button>
            <Button
              size="large"
              onClick={() => {
                onReset();
                onFilterOpenChange(false);
              }}
              data-testid={TEST_IDS.COUNSELOR_DASHBOARD.FILTER_RESET_MOBILE}
            >
              ریست
            </Button>
          </div>
        </FormSheet>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-lg font-semibold">وضعیت دانش‌آموزان</h2>
          <p className="m-0 text-sm text-slate-600" aria-live="polite">
            {rows.length.toLocaleString("fa-IR")} از{" "}
            {summary.students.toLocaleString("fa-IR")} دانش‌آموز
          </p>
        </div>

        <ResponsiveTable<DashboardTableRow>
          key={`${appliedFilters.q}|${appliedFilters.status}|${appliedFilters.grade}|${tableEpoch}`}
          testId={TEST_IDS.COUNSELOR_DASHBOARD.TABLE}
          rowKey="id"
          size="small"
          columns={buildColumns(appliedFilters)}
          dataSource={rows}
          loading={loading}
          emptyText="دانش‌آموزی با این فیلتر پیدا نشد"
          onChange={(_pagination, filters, sorter, extra) => {
            // Column filters and sorting are URL state; paging too. A filter or
            // sort change lands on page 1 instead of an empty page.
            if (extra.action === "filter") {
              onAlertFiltersChange(toAlertFilters(filters));
              onPageChange(1);
              return;
            }
            if (extra.action === "sort") {
              const result = Array.isArray(sorter) ? sorter[0] : sorter;
              if (!result) return;
              const key = String(result.columnKey ?? result.field ?? "");
              const field: SortField =
                key === "student"
                  ? "name"
                  : SIGNAL_ORDER.find((signal) => signal === key) ?? "";
              const order: SortOrder =
                result.order === "ascend" ? "asc" : "desc";
              onSortChange(field, order);
            }
          }}
          pagination={{
            current: page,
            pageSize,
            showSizeChanger: false,
            onChange: onPageChange,
          }}
        />
      </section>
    </div>
  );
}

export function CounselorDashboardSkeleton(): ReactNode {
  return (
    <div
      data-testid={TEST_IDS.COUNSELOR_DASHBOARD.LOADING}
      aria-busy
      className="flex flex-col gap-4"
    >
      {[0, 1, 2].map((key) => (
        <div key={key} className="rounded-xl border border-slate-200 bg-white p-4">
          <Skeleton active title paragraph={{ rows: 2 }} />
        </div>
      ))}
    </div>
  );
}

export function CounselorDashboardError(): ReactNode {
  return (
    <p
      role="alert"
      data-testid={TEST_IDS.COUNSELOR_DASHBOARD.ERROR}
      className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900"
    >
      خواندن داشبورد مشاور ناموفق بود. صفحه را دوباره باز کنید.
    </p>
  );
}
