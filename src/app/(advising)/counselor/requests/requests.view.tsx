import {
  Alert,
  Button,
  Card,
  Empty,
  Form,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Tag,
} from "antd";
import Title from "antd/es/typography/Title";
import type { FormInstance, TableProps } from "antd";
import Link from "next/link";
import type { ReactNode } from "react";

import type { ReviewQueueView } from "@/modules/advising/application/review-request";
import {
  REVIEW_REQUEST_RESPONSE_MAX,
  REVIEW_REQUEST_STATUS_LABELS,
  type PlanReviewRequest,
  type ReviewRequestStatus,
} from "@/modules/advising/domain/models";
import {
  REVIEW_STATUS_OPTIONS,
  type ReviewQueueFilters,
  type ReviewStatusFilter,
} from "@/modules/advising/presentation/review-queue-query";
import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TableFilter } from "@/app/_components/table-filter";
import { TEST_IDS } from "@/constants/test-ids";

const STATUS_COLOR: Record<ReviewRequestStatus, string> = {
  open: "gold",
  in_review: "blue",
  resolved: "green",
};

const DATE_FORMAT = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

export function ReviewQueueUnavailable(): ReactNode {
  return (
    <p
      role="status"
      data-testid={TEST_IDS.REVIEW_QUEUE.UNAVAILABLE}
      className="rounded-2xl border border-hairline bg-white p-4 text-sm text-slate-700"
    >
      این بخش در حال آماده‌سازی است.
    </p>
  );
}

export function ReviewQueueError(): ReactNode {
  return (
    <div role="alert" data-testid={TEST_IDS.REVIEW_QUEUE.ERROR}>
      <Alert
        type="error"
        showIcon
        message="خواندن صف درخواست‌ها ناموفق بود. صفحه را دوباره باز کنید."
      />
    </div>
  );
}

export function ReviewQueueSkeleton(): ReactNode {
  return (
    <div aria-busy data-testid={TEST_IDS.REVIEW_QUEUE.LOADING}>
      <Card className="rounded-2xl">
        <Skeleton active title paragraph={{ rows: 4 }} />
      </Card>
    </div>
  );
}

interface ReviewQueueViewProps {
  data: ReviewQueueView;
  filters: ReviewQueueFilters;
  pending: boolean;
  error: string | null;
  resolveRequest: PlanReviewRequest | null;
  resolveForm: FormInstance<{ response: string }>;
  resolveError: string | null;
  onStatusChange: (status: ReviewStatusFilter) => void;
  onPageChange: (page: number) => void;
  onStart: (id: string) => void;
  onResolve: (request: PlanReviewRequest | null) => void;
  onSubmitResolve: (values: { response: string }) => void;
}

export function ReviewQueueView(props: ReviewQueueViewProps): ReactNode {
  const {
    data,
    filters,
    pending,
    error,
    resolveRequest,
    resolveForm,
    resolveError,
    onStatusChange,
    onPageChange,
    onStart,
    onResolve,
    onSubmitResolve,
  } = props;
  const { page, canTriage } = data;
  const items = page.items;

  const columns: NonNullable<TableProps<PlanReviewRequest>["columns"]> = [
    {
      title: "دانش‌آموز",
      dataIndex: "studentName",
      key: "student",
      render: (_, row) => (
        <Link
          href={`/counselor/students/${row.studentId}`}
          title="مشاهدهٔ دانش‌آموز"
          aria-label={`مشاهدهٔ دانش‌آموز ${row.studentName}`}
          data-testid={TEST_IDS.REVIEW_QUEUE.STUDENT_LINK(row.studentId)}
          className="font-medium text-brand-800 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        >
          {row.studentName}
        </Link>
      ),
    },
    {
      title: "وضعیت",
      key: "status",
      render: (_, row) => (
        <Tag color={STATUS_COLOR[row.status]} className="m-0">
          {REVIEW_REQUEST_STATUS_LABELS[row.status]}
        </Tag>
      ),
    },
    {
      title: "توضیح",
      dataIndex: "message",
      key: "message",
      render: (value: string) => (
        <span className="whitespace-pre-wrap break-words">{value}</span>
      ),
    },
    {
      title: "تاریخ",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (value: Date) => (
        <span className="whitespace-nowrap">{DATE_FORMAT.format(value)}</span>
      ),
    },
    {
      title: "پاسخ",
      dataIndex: "response",
      key: "response",
      render: (value: string | null) =>
        value ? (
          <span className="whitespace-pre-wrap break-words">{value}</span>
        ) : (
          <span className="text-slate-500">—</span>
        ),
    },
    {
      title: "عملیات",
      key: "actions",
      render: (_, row) => {
        if (!canTriage) return <span className="text-slate-500">—</span>;
        if (row.status === "open") {
          return (
            <Button
              size="small"
              onClick={() => onStart(row.id)}
              data-testid={TEST_IDS.REVIEW_QUEUE.START(row.id)}
            >
              شروع بررسی
            </Button>
          );
        }
        if (row.status === "in_review") {
          return (
            <Button
              size="small"
              type="primary"
              onClick={() => onResolve(row)}
              data-testid={TEST_IDS.REVIEW_QUEUE.RESOLVE(row.id)}
            >
              بستن با یادداشت
            </Button>
          );
        }
        return <span className="text-slate-500">—</span>;
      },
    },
  ];

  return (
    <div
      className="flex flex-col gap-4"
      data-testid={TEST_IDS.REVIEW_QUEUE.PAGE}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Title level={3} className="!mb-0">
            درخواست‌های بازبینی
          </Title>
          <p className="m-0 mt-1 text-sm text-slate-600">
            {canTriage
              ? "درخواست‌های دانش‌آموزان خودتان را بررسی کنید."
              : "نمای نظارتی — فقط مشاهده."}
          </p>
        </div>
        {canTriage ? null : (
          <Tag data-testid={TEST_IDS.REVIEW_QUEUE.READONLY} className="m-0">
            فقط مشاهده
          </Tag>
        )}
      </header>

      <TableFilter
        testId={TEST_IDS.TABLE_FILTER("requests", "status")}
        items={[
          {
            key: "status",
            label: "وضعیت",
            id: "requests-filter-status",
            control: (
              <Select<ReviewStatusFilter>
                id="requests-filter-status"
                allowClear
                value={filters.status}
                options={[...REVIEW_STATUS_OPTIONS]}
                onChange={(value) => onStatusChange(value ?? "all")}
                className="min-w-48"
                data-testid={TEST_IDS.REVIEW_QUEUE.FILTER}
              />
            ),
          },
        ]}
      />

      {error ? <Alert type="error" showIcon message={error} /> : null}

      <Card className="rounded-2xl">
        {items.length === 0 ? (
          <div data-testid={TEST_IDS.REVIEW_QUEUE.EMPTY}>
            <Empty description="درخواستی با این وضعیت نیست" />
          </div>
        ) : (
          <>
            <ResponsiveTable<PlanReviewRequest>
              testId={TEST_IDS.REVIEW_QUEUE.TABLE}
              rowKey="id"
              dataSource={items}
              columns={columns}
              emptyText="درخواستی نیست"
              size="middle"
              pagination={false}
              loading={pending}
            />
            {page.total > page.pageSize ? (
              <div
                data-testid={TEST_IDS.REVIEW_QUEUE.PAGINATION}
                className="flex justify-center"
              >
                <Pagination
                  current={page.page}
                  pageSize={page.pageSize}
                  total={page.total}
                  showSizeChanger={false}
                  onChange={onPageChange}
                />
              </div>
            ) : null}
          </>
        )}
      </Card>

      <Modal
        open={Boolean(resolveRequest)}
        title="بستن درخواست با یادداشت"
        okText="ثبت پاسخ"
        cancelText="انصراف"
        confirmLoading={pending}
        onOk={() => resolveForm.submit()}
        onCancel={() => onResolve(null)}
      >
        <p className="m-0 mb-3 whitespace-pre-wrap break-words text-sm text-slate-700">
          {resolveRequest?.message}
        </p>
        <Form
          form={resolveForm}
          layout="vertical"
          onFinish={onSubmitResolve}
          data-testid={TEST_IDS.REVIEW_QUEUE.RESOLVE_FORM}
        >
          <Form.Item
            name="response"
            label="پاسخ مشاور"
            rules={[
              { required: true, message: "یادداشت پاسخ الزامی است" },
              {
                max: REVIEW_REQUEST_RESPONSE_MAX,
                message: `یادداشت نباید بیشتر از ${REVIEW_REQUEST_RESPONSE_MAX} نویسه باشد`,
              },
            ]}
          >
            <Input.TextArea
              rows={3}
              maxLength={REVIEW_REQUEST_RESPONSE_MAX}
              showCount
              data-testid={TEST_IDS.REVIEW_QUEUE.RESOLVE_NOTE}
            />
          </Form.Item>
        </Form>
        {resolveError ? (
          <Alert type="error" showIcon message={resolveError} />
        ) : null}
      </Modal>
    </div>
  );
}
