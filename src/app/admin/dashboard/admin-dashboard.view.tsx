import type { ReactNode } from "react";
import { Empty, Progress, Skeleton, Tag } from "antd";
import type { TableProps } from "antd";
import Link from "next/link";

import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TEST_IDS } from "@/constants/test-ids";
import type {
  AdminMetricsBlock,
  GetAdminDashboardOutput,
  SupervisionFilters,
} from "@/modules/advising/application/admin-dashboard";
import type { ReviewRequestStats, Role } from "@/modules/advising/domain/models";

import { SupervisionTable } from "./_components/supervision-table.vm";

export type BlockState = "ok" | "empty" | "failed";

export type AdminDashboardStates = {
  users: BlockState;
  coverage: BlockState;
  ingestion: BlockState;
  rag: BlockState;
  supervision: BlockState;
  reviewRequests: BlockState;
};

const ROLE_LABELS: Record<Role, string> = {
  student: "دانش‌آموز",
  counselor: "مشاور",
  admin: "مدیر",
  operator: "اپراتور",
};

const ROLE_ORDER: Role[] = ["student", "counselor", "admin", "operator"];

const UPSTREAM_LABELS: Record<string, string> = {
  chroma: "Chroma",
  postgres: "Postgres",
};

const COVERAGE_ROWS = [
  { key: "withExams", label: "دارای نتیجهٔ آزمون" },
  { key: "withGrades", label: "دارای نمرهٔ مدرسه" },
  { key: "withTests", label: "دارای ثبت تست" },
] as const;

const DATE_FORMAT = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

type IngestionRow = Extract<
  GetAdminDashboardOutput["ingestion"],
  { status: "ok" }
>["data"]["recent"][number];

function Metric({ label, value }: { label: string; value: number }): ReactNode {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
      <p className="m-0 text-xs text-slate-500">{label}</p>
      <p className="m-0 mt-1 text-2xl font-bold tabular-nums text-slate-900">
        {value.toLocaleString("fa-IR")}
      </p>
    </div>
  );
}

function Section({
  title,
  testId,
  children,
}: {
  title: string;
  testId: string;
  children: ReactNode;
}): ReactNode {
  return (
    <section
      aria-label={title}
      data-testid={testId}
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <h2 className="m-0 text-lg font-semibold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function BlockBody({
  block,
  state,
  emptyText,
  children,
}: {
  block: string;
  state: BlockState;
  emptyText: string;
  children: ReactNode;
}): ReactNode {
  if (state === "failed") {
    return (
      <p
        role="alert"
        data-testid={TEST_IDS.ADMIN.DASHBOARD_BLOCK_FAILED(block)}
        className="m-0 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900"
      >
        خواندن ناموفق
      </p>
    );
  }
  if (state === "empty") {
    return (
      <div data-testid={TEST_IDS.ADMIN.DASHBOARD_BLOCK_EMPTY(block)}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
      </div>
    );
  }
  return children;
}

function UsersSection({
  block,
  state,
}: {
  block: GetAdminDashboardOutput["usersByRole"];
  state: BlockState;
}): ReactNode {
  return (
    <Section title="کاربران به تفکیک نقش" testId={TEST_IDS.ADMIN.DASHBOARD_USERS}>
      <BlockBody block="users" state={state} emptyText="بدون داده — هنوز کاربری ثبت نشده است">
        {block.status === "ok" ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {ROLE_ORDER.map((role) => (
              <Metric
                key={role}
                label={ROLE_LABELS[role]}
                value={block.data.find((row) => row.role === role)?.count ?? 0}
              />
            ))}
          </div>
        ) : null}
      </BlockBody>
    </Section>
  );
}

function CoverageSection({
  block,
  state,
}: {
  block: GetAdminDashboardOutput["coverage"];
  state: BlockState;
}): ReactNode {
  const coverage = block.status === "ok" ? block.data : null;
  return (
    <Section title="پوشش کارنامه و نمره" testId={TEST_IDS.ADMIN.DASHBOARD_COVERAGE}>
      <BlockBody
        block="coverage"
        state={state}
        emptyText="بدون داده — هنوز دانش‌آموزی ثبت نشده است"
      >
        {coverage ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {COVERAGE_ROWS.map(({ key, label }) => {
              const count = coverage[key];
              const percent =
                coverage.students === 0
                  ? 0
                  : Math.min(100, Math.round((count / coverage.students) * 100));
              return (
                <div key={key}>
                  <p className="m-0 text-sm text-slate-700">{label}</p>
                  <Progress
                    percent={percent}
                    size="small"
                    format={(value) => `${(value ?? 0).toLocaleString("fa-IR")}٪`}
                  />
                  <p className="m-0 text-xs text-slate-500">
                    {count.toLocaleString("fa-IR")} از{" "}
                    {coverage.students.toLocaleString("fa-IR")} دانش‌آموز
                  </p>
                </div>
              );
            })}
          </div>
        ) : null}
      </BlockBody>
    </Section>
  );
}

function ingestionColumns(): NonNullable<TableProps<IngestionRow>["columns"]> {
  return [
    {
      title: "وضعیت",
      dataIndex: "status",
      key: "status",
      render: (value: string) =>
        value === "failed" ? <Tag color="red">ناموفق</Tag> : value,
    },
    {
      title: "خطا",
      dataIndex: "error",
      key: "error",
      render: (value: string | null) => (
        <span className="break-words">{value ?? "—"}</span>
      ),
    },
    {
      title: "شروع",
      dataIndex: "startedAt",
      key: "startedAt",
      render: (value: Date) => (
        <span className="whitespace-nowrap">{DATE_FORMAT.format(value)}</span>
      ),
    },
    {
      title: "سند",
      dataIndex: "documentId",
      key: "documentId",
      render: (value: string | null) =>
        value ? <span className="dir-ltr text-xs">{value}</span> : "—",
    },
  ];
}

function IngestionSection({
  block,
  state,
}: {
  block: GetAdminDashboardOutput["ingestion"];
  state: BlockState;
}): ReactNode {
  return (
    <Section
      title="ingestionهای ناموفق"
      testId={TEST_IDS.ADMIN.DASHBOARD_INGESTION}
    >
      <BlockBody
        block="ingestion"
        state={state}
        emptyText="بدون داده — ingestion ناموفقی ثبت نشده است"
      >
        {block.status === "ok" ? (
          <div className="flex flex-col gap-3">
            <Metric label="تعداد کل ناموفق" value={block.data.failedCount} />
            <ResponsiveTable<IngestionRow>
              testId={TEST_IDS.ADMIN.DASHBOARD_INGESTION_TABLE}
              rowKey="id"
              dataSource={block.data.recent}
              columns={ingestionColumns()}
              emptyText="بدون داده"
              size="small"
              pagination={false}
            />
          </div>
        ) : null}
      </BlockBody>
    </Section>
  );
}
function RagSection({
  block,
  state,
}: {
  block: AdminMetricsBlock<
    Extract<GetAdminDashboardOutput["rag"], { status: "ok" }>["data"]
  >;
  state: BlockState;
}): ReactNode {
  const rag = block.status === "ok" ? block.data : null;
  return (
    <Section title="دانش RAG و سلامت کش" testId={TEST_IDS.ADMIN.DASHBOARD_RAG}>
      <BlockBody
        block="rag"
        state={state}
        emptyText="بدون داده — هنوز سند یا مکالمه‌ای ثبت نشده است"
      >
        {rag ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <Metric label="سندها" value={rag.documents} />
              <Metric label="chunkها" value={rag.chunks} />
              <Metric label="مکالمه‌ها" value={rag.conversations} />
              <Metric label="کش دقیق" value={rag.cache.exact} />
              <Metric label="کش معنایی" value={rag.cache.semantic} />
            </div>
            <dl className="m-0 flex flex-wrap gap-3 text-sm">
              {Object.entries(rag.upstream).map(([name, status]) => (
                <div key={name} className="flex items-center gap-2">
                  <dt className="m-0 text-slate-600">
                    {UPSTREAM_LABELS[name] ?? name}
                  </dt>
                  <dd className="m-0">
                    <Tag color={status === "ok" ? "green" : "red"}>
                      {status === "ok" ? "در دسترس" : "خارج از دسترس"}
                    </Tag>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </BlockBody>
    </Section>
  );
}

function SupervisionSection({
  block,
  state,
  filters,
}: {
  block: GetAdminDashboardOutput["supervision"];
  state: BlockState;
  filters: SupervisionFilters;
}): ReactNode {
  return (
    <Section
      title="پوشش نظارتی مشاوره"
      testId={TEST_IDS.ADMIN.DASHBOARD_SUPERVISION}
    >
      <BlockBody
        block="supervision"
        state={state}
        emptyText="بدون داده — هنوز دانش‌آموز یا مشاوری ثبت نشده است"
      >
        {block.status === "ok" ? (
          <div className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Metric
                label="دانش‌آموز بدون مشاور"
                value={block.data.studentsWithoutCounselor}
              />
              <Metric
                label="دانش‌آموز با مشاورِ بدون پلن"
                value={block.data.studentsWithoutPlan}
              />
              <Metric
                label="مشاور بدون دانش‌آموز"
                value={block.data.counselorsWithoutStudents}
              />
            </div>
            <SupervisionTable
              rows={block.data.counselors}
              total={block.data.total}
              page={block.data.page}
              pageSize={block.data.pageSize}
              filters={filters}
            />
          </div>
        ) : null}
      </BlockBody>
    </Section>
  );
}

function ReviewRequestsSection({
  block,
  state,
}: {
  block: AdminMetricsBlock<ReviewRequestStats> | null;
  state: BlockState;
}): ReactNode {
  if (!block) return null;
  return (
    <Section
      title="درخواست‌های بازبینی"
      testId={TEST_IDS.ADMIN.DASHBOARD_REVIEW_REQUESTS}
    >
      <BlockBody
        block="review-requests"
        state={state}
        emptyText="درخواست بازبینی ثبت نشده است"
      >
        {block.status === "ok" ? (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Metric label="باز" value={block.data.open} />
              <Metric label="این هفته" value={block.data.thisWeek} />
            </div>
            <Link
              href="/counselor/requests"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-teal-700 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              مشاهدهٔ صف — فقط خواندنی
            </Link>
          </div>
        ) : null}
      </BlockBody>
    </Section>
  );
}

export function AdminDashboardView({
  dashboard,
  states,
  supervisionFilters,
}: {
  dashboard: GetAdminDashboardOutput;
  states: AdminDashboardStates;
  supervisionFilters: SupervisionFilters;
}): ReactNode {
  return (
    <div
      className="flex flex-col gap-6"
      data-testid={TEST_IDS.ADMIN.DASHBOARD}
    >
      <header className="flex flex-col gap-1">
        <h1 className="m-0 text-2xl font-bold">داشبورد نظارتی</h1>
        <p className="m-0 text-sm text-slate-600">آمار سامانه — فقط خواندنی</p>
      </header>
      <UsersSection block={dashboard.usersByRole} state={states.users} />
      <CoverageSection block={dashboard.coverage} state={states.coverage} />
      <IngestionSection block={dashboard.ingestion} state={states.ingestion} />
      <RagSection block={dashboard.rag} state={states.rag} />
      <ReviewRequestsSection
        block={dashboard.reviewRequests}
        state={states.reviewRequests}
      />
      <SupervisionSection
        block={dashboard.supervision}
        state={states.supervision}
        filters={supervisionFilters}
      />
    </div>
  );
}

export function AdminDashboardSkeleton(): ReactNode {
  return (
    <div
      data-testid={TEST_IDS.ADMIN.DASHBOARD_LOADING}
      aria-busy
      className="flex flex-col gap-4"
    >
      {[0, 1, 2, 3, 4].map((key) => (
        <div key={key} className="rounded-xl border border-slate-200 bg-white p-4">
          <Skeleton active title paragraph={{ rows: 2 }} />
        </div>
      ))}
    </div>
  );
}

export function AdminDashboardError(): ReactNode {
  return (
    <p
      role="alert"
      data-testid={TEST_IDS.ADMIN.DASHBOARD_ERROR}
      className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900"
    >
      خواندن داشبورد نظارتی ناموفق بود. صفحه را دوباره باز کنید.
    </p>
  );
}
