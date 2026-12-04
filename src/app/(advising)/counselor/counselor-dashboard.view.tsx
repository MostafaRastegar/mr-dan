import Link from "next/link";
import { Alert, Button, Card, Empty, Input, Select, Skeleton, Tag } from "antd";
import Title from "antd/es/typography/Title";
import Text from "antd/es/typography/Text";

import type { TableProps } from "antd";
import { IconFilter, IconRefresh } from "@tabler/icons-react";

import { FormSheet } from "@/app/_components/form-sheet";
import { ResponsiveTable } from "@/app/_components/responsive-table";
import {
  TableFilter,
  type TableFilterItem,
} from "@/app/_components/table-filter";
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
  EMPTY_FILTERS,
  SIGNAL_ORDER,
  buildFilterUrl,
  cellState,
  compareSignal,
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
  "inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700";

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
      <span className="text-slate-500" aria-label="نامشخص — خواندن ناموفق">
        نامشخص
      </span>
    ) : (
      <span className="text-slate-500" aria-label="ندارد">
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

function alertColumns(
  applied: TableFilters,
): NonNullable<TableProps<DashboardTableRow>["columns"]> {
  return SIGNAL_ORDER.map((signal) => ({
    title: ALERT_TITLES[signal],
    key: signal,
    width: 132,
    align: "center" as const,
    sorter: compareSignal(signal),
    // Sort is URL state: antd renders the arrow from the applied field/order.
    sortOrder: sortOrderFor(signal, applied),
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
      sorter: (a, b) =>
        a.student.fullName.localeCompare(b.student.fullName, "fa"),
      sortOrder: sortOrderFor("name", applied),
      render: (_, row) => (
        <div
          data-testid={TEST_IDS.COUNSELOR_DASHBOARD.CARD(row.student.id)}
          className="flex flex-col"
        >
          <Link
            href={`${BASE_PATH}/students/${row.student.id}`}
            className={LINK_CLASS}
          >
            {row.student.fullName}
          </Link>
          <span className="text-xs text-slate-500">
            {row.student.grade ?? "—"} · {row.student.fieldOfStudy ?? "—"}
          </span>
          {row.blockFailed ? (
            <span
              data-testid={TEST_IDS.COUNSELOR_DASHBOARD.BLOCK_FAILED(
                row.student.id,
              )}
              className="mt-1 text-xs"
            >
              <Text type="danger">
                خواندن اطلاعات عقب‌ماندگی این دانش‌آموز ناموفق بود
              </Text>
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
          className="inline-flex min-h-11 items-center whitespace-nowrap text-sm text-brand-700 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          data-testid={TEST_IDS.COUNSELOR_DASHBOARD.ACTION(row.student.id)}
        >
          مشاهده
        </Link>
      ),
    },
  ];
}

function filterCount(filters: TableFilters): number {
  return [filters.q.trim(), filters.status, filters.grade].filter(Boolean)
    .length;
}

function filterItems(
  filters: TableFilters,
  grades: readonly string[],
  onFilterChange: (patch: Partial<TableFilters>) => void,
  suffix: string,
): TableFilterItem[] {
  return [
    {
      key: "grade",
      label: "پایه تحصیلی",
      id: `counselor-filter-grade${suffix}`,
      control: (
        <Select<string>
          id={`counselor-filter-grade${suffix}`}
          size="large"
          className="!h-11 min-w-40"
          value={filters.grade}
          options={[
            { value: "", label: "همه" },
            ...grades.map((grade) => ({ value: grade, label: grade })),
          ]}
          onChange={(grade) => onFilterChange({ grade })}
          data-testid={
            suffix ? undefined : TEST_IDS.COUNSELOR_DASHBOARD.FILTER_GRADE
          }
        />
      ),
    },
    {
      key: "status",
      label: "وضعیت",
      id: `counselor-filter-status${suffix}`,
      control: (
        <Select<string>
          id={`counselor-filter-status${suffix}`}
          size="large"
          className="!h-11 min-w-40"
          value={filters.status}
          options={STATUS_OPTIONS}
          onChange={(value) =>
            onFilterChange({ status: value as TableFilters["status"] })
          }
          data-testid={
            suffix ? undefined : TEST_IDS.COUNSELOR_DASHBOARD.FILTER_STATUS
          }
        />
      ),
    },
    {
      key: "q",
      label: "جستجو",
      id: `counselor-filter-q${suffix}`,
      control: (
        <Input
          id={`counselor-filter-q${suffix}`}
          size="large"
          className="min-h-11 min-w-56"
          placeholder="نام دانش‌آموز"
          value={filters.q}
          onChange={(event) => onFilterChange({ q: event.target.value })}
          data-testid={suffix ? undefined : TEST_IDS.COUNSELOR_DASHBOARD.SEARCH}
        />
      ),
    },
  ];
}

function StatCard({
  card,
  href,
  label,
  scope,
  value,
}: {
  card: "students" | "alerted" | "without-plan";
  href: string;
  label: string;
  scope: string;
  value: number;
}): ReactNode {
  return (
    <div data-testid={TEST_IDS.COUNSELOR_DASHBOARD.OVERVIEW(card)}>
      <Link
        href={href}
        aria-label={`نمایش ${label}`}
        data-testid={TEST_IDS.COUNSELOR_DASHBOARD.OVERVIEW_LINK(card)}
        className="block min-h-11 rounded-2xl border border-hairline bg-white p-4 text-inherit no-underline hover:border-brand-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        <p className="m-0 text-xs text-slate-500">{label}</p>
        <p className="m-0 mt-1 text-2xl font-bold tabular-nums text-ink">
          {value.toLocaleString("fa-IR")}
        </p>
        <p className="m-0 mt-1 text-xs text-slate-500">{scope}</p>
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
    <Card className="rounded-2xl">
      <div
        role="region"
        aria-label="درخواست‌های بازبینی"
        data-testid={TEST_IDS.COUNSELOR_DASHBOARD.REVIEW_STATS}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-lg font-semibold text-ink">
            درخواست‌های بازبینی
          </h2>
          <Link href="/counselor/requests" className={LINK_CLASS}>
            مشاهدهٔ صف
          </Link>
        </div>
        {block.status === "failed" ? (
          <div
            data-testid={TEST_IDS.COUNSELOR_DASHBOARD.REVIEW_STATS_FAILED}
            className="mt-3"
          >
            <Alert
              type="error"
              showIcon
              message="خواندن آمار درخواست‌ها ناموفق بود."
            />
          </div>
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
            <div className="rounded-lg border border-hairline bg-cream p-3">
              <dt className="m-0 text-xs text-slate-500">باز</dt>
              <dd className="m-0 mt-1 text-2xl font-bold tabular-nums text-ink">
                {block.data.open.toLocaleString("fa-IR")}
              </dd>
            </div>
            <div className="rounded-lg border border-hairline bg-cream p-3">
              <dt className="m-0 text-xs text-slate-500">این هفته</dt>
              <dd className="m-0 mt-1 text-2xl font-bold tabular-nums text-ink">
                {block.data.thisWeek.toLocaleString("fa-IR")}
              </dd>
            </div>
          </dl>
        )}
      </div>
    </Card>
  );
}

export function CounselorDashboardView({
  rows,
  summary,
  appliedFilters,
  filterValues,
  grades,
  page,
  pageSize,
  loading,
  lastUpdated,
  refreshing,
  filterOpen,
  onFilterOpenChange,
  onFilterChange,
  onApplyFilters,
  onReset,
  onPageChange,
  onSortChange,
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
  grades: readonly string[];
  page: number;
  pageSize: number;
  loading: boolean;
  lastUpdated: string;
  refreshing: boolean;
  filterOpen: boolean;
  onFilterOpenChange: (open: boolean) => void;
  onFilterChange: (patch: Partial<TableFilters>) => void;
  onApplyFilters: () => void;
  onReset: () => void;
  onPageChange: (page: number) => void;
  onSortChange: (field: SortField, order: SortOrder) => void;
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
        className="flex flex-col items-center gap-4 rounded-2xl border border-hairline bg-white p-6 text-center"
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
          <Title level={3} className="!mb-0">
            داشبورد مشاور
          </Title>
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
        />
        <StatCard
          card="alerted"
          href={buildFilterUrl(BASE_PATH, { ...EMPTY_FILTERS, status: "any" })}
          label="دارای هشدار"
          scope={scope}
          value={summary.alerted}
        />
        <StatCard
          card="without-plan"
          href={buildFilterUrl(BASE_PATH, { ...EMPTY_FILTERS, status: "S5" })}
          label="بدون پلن مطالعه"
          scope={scope}
          value={summary.withoutPlan}
        />
        <div
          data-testid={TEST_IDS.COUNSELOR_DASHBOARD.OVERVIEW("signals")}
          className="rounded-2xl border border-hairline bg-white p-4"
        >
          <p className="m-0 text-xs text-slate-500">هشدارها به تفکیک سیگنال</p>
          <dl className="m-0 mt-1 grid gap-0.5 text-sm">
            {SIGNAL_ORDER.map((entry) => (
              <div
                key={entry}
                className="flex items-baseline justify-between gap-2"
              >
                <dt className="m-0 text-slate-600">
                  <Link
                    href={buildFilterUrl(BASE_PATH, {
                      ...EMPTY_FILTERS,
                      status: entry,
                    })}
                    aria-label={
                      entry === "S5"
                        ? "نمایش دانش‌آموزان بدون پلن مطالعه"
                        : `نمایش دانش‌آموزان با ${STUDENT_ALERT_LABELS[entry]}`
                    }
                    data-testid={TEST_IDS.COUNSELOR_DASHBOARD.OVERVIEW_LINK(
                      entry,
                    )}
                    className="inline-flex min-h-11 items-center underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                  >
                    {STUDENT_ALERT_LABELS[entry]}
                  </Link>
                </dt>
                <dd className="m-0 font-semibold tabular-nums text-ink">
                  {summary.bySignal[entry].toLocaleString("fa-IR")}
                </dd>
              </div>
            ))}
          </dl>
          <p className="m-0 mt-1 text-xs text-slate-500">{scope}</p>
        </div>
      </section>

      <div data-testid={TEST_IDS.COUNSELOR_DASHBOARD.FILTER_FORM}>
        <Card className="rounded-2xl">
          <div className="mb-4 flex items-center justify-between gap-2 md:hidden">
            <h2 className="text-lg font-semibold text-ink">
              فیلتر دانش‌آموزان
            </h2>
            <Button
              icon={<IconFilter size={16} stroke={2} aria-hidden="true" />}
              onClick={() => onFilterOpenChange(true)}
              data-testid={TEST_IDS.COUNSELOR_DASHBOARD.FILTER_OPEN}
            >
              فیلتر
              {filterCount(appliedFilters)
                ? ` (${filterCount(appliedFilters)})`
                : ""}
            </Button>
          </div>
          <div className="hidden md:block">
            <TableFilter
              items={filterItems(filterValues, grades, onFilterChange, "")}
              extra={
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
              }
            />
          </div>

          <FormSheet
            open={filterOpen}
            onClose={() => onFilterOpenChange(false)}
            title="فیلتر دانش‌آموزان"
          >
            <TableFilter
              items={filterItems(filterValues, grades, onFilterChange, "-m")}
            />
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
        </Card>
      </div>

      <Card className="rounded-2xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-lg font-semibold text-ink">
            وضعیت دانش‌آموزان
          </h2>
          <p className="m-0 text-sm text-slate-600" aria-live="polite">
            {rows.length.toLocaleString("fa-IR")} از{" "}
            {summary.students.toLocaleString("fa-IR")} دانش‌آموز
          </p>
        </div>

        <ResponsiveTable<DashboardTableRow>
          key={`${appliedFilters.q}|${appliedFilters.status}|${appliedFilters.grade}`}
          testId={TEST_IDS.COUNSELOR_DASHBOARD.TABLE}
          rowKey="id"
          size="small"
          columns={buildColumns(appliedFilters)}
          dataSource={rows}
          loading={loading}
          emptyText="دانش‌آموزی با این فیلتر پیدا نشد"
          onChange={(_pagination, _filters, sorter, extra) => {
            // Sorting is URL state; paging too. A sort change lands on page 1
            // instead of an empty page.
            if (extra.action === "sort") {
              const result = Array.isArray(sorter) ? sorter[0] : sorter;
              if (!result) return;
              const key = String(result.columnKey ?? result.field ?? "");
              const field: SortField =
                key === "student"
                  ? "name"
                  : (SIGNAL_ORDER.find((signal) => signal === key) ?? "");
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
      </Card>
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
        <Card key={key} className="rounded-2xl">
          <Skeleton active title paragraph={{ rows: 2 }} />
        </Card>
      ))}
    </div>
  );
}

export function CounselorDashboardError(): ReactNode {
  return (
    <div role="alert" data-testid={TEST_IDS.COUNSELOR_DASHBOARD.ERROR}>
      <Alert
        type="error"
        showIcon
        message="خواندن داشبورد مشاور ناموفق بود. صفحه را دوباره باز کنید."
      />
    </div>
  );
}
