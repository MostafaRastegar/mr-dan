import { Button, Card, Empty, Pagination, Select, Tag } from "antd";
import Title from "antd/es/typography/Title";
import type { TableProps } from "antd";
import Link from "next/link";
import type { ReactNode } from "react";

import type { TicketQueueView } from "@/modules/advising/application/support-ticket";
import {
  SUPPORT_TICKET_STATUS_LABELS,
  type SupportTicket,
} from "@/modules/advising/domain/models";
import {
  TICKET_STATUS_COLOR,
  TICKET_STATUS_OPTIONS,
  type TicketStatusFilter,
} from "@/modules/advising/presentation/ticket-format";
import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TableFilter } from "@/app/_components/table-filter";
import { TEST_IDS } from "@/constants/test-ids";

const DATE_FORMAT = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

export function TicketListUnavailable(): ReactNode {
  return (
    <p
      role="status"
      data-testid={TEST_IDS.SUPPORT_TICKET.UNAVAILABLE}
      className="rounded-2xl border border-hairline bg-white p-4 text-sm text-slate-700"
    >
      بخش پشتیبانی در حال آماده‌سازی است.
    </p>
  );
}

export function TicketListError(): ReactNode {
  return (
    <div role="alert" data-testid={TEST_IDS.SUPPORT_TICKET.READ_FAILED}>
      <Card className="rounded-2xl">
        <Empty description="خواندن تیکت‌ها ناموفق بود. صفحه را دوباره باز کنید." />
      </Card>
    </div>
  );
}

const columns: NonNullable<TableProps<SupportTicket>["columns"]> = [
  {
    title: "عنوان",
    dataIndex: "title",
    key: "title",
    render: (value: string) => (
      <span className="break-words font-medium">{value}</span>
    ),
  },
  {
    title: "موضوع",
    dataIndex: "categoryLabel",
    key: "category",
    render: (value: string) => <span className="break-words">{value}</span>,
  },
  {
    title: "وضعیت",
    key: "status",
    render: (_, row) => (
      <Tag color={TICKET_STATUS_COLOR[row.status]} className="m-0">
        {SUPPORT_TICKET_STATUS_LABELS[row.status]}
      </Tag>
    ),
  },
  {
    title: "آخرین بروزرسانی",
    dataIndex: "updatedAt",
    key: "updatedAt",
    render: (value: Date) => (
      <span className="whitespace-nowrap">{DATE_FORMAT.format(value)}</span>
    ),
  },
  {
    title: "عملیات",
    key: "actions",
    render: (_, row) => (
      <Link
        href={`/support/${row.id}`}
        aria-label={`مشاهدهٔ تیکت ${row.title}`}
        data-testid={TEST_IDS.SUPPORT_TICKET.ROW(row.id)}
        className="font-medium text-brand-800 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        مشاهده
      </Link>
    ),
  },
];

export function TicketListView(props: {
  data: TicketQueueView;
  status: TicketStatusFilter;
  loading: boolean;
  onStatusChange: (status: TicketStatusFilter) => void;
  onApply: () => void;
  onReset: () => void;
  onPageChange: (page: number) => void;
  onOpenNew: () => void;
}): ReactNode {
  const { page } = props.data;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Title level={3} className="!mb-0">
            پشتیبانی
          </Title>
          <p className="m-0 mt-1 text-sm text-slate-600">
            تیکت‌های خودتان را پیگیری کنید.
          </p>
        </div>
        <Button
          type="primary"
          onClick={props.onOpenNew}
          data-testid={TEST_IDS.SUPPORT_TICKET.NEW_OPEN}
        >
          تیکت جدید
        </Button>
      </header>

      <TableFilter
        testId={TEST_IDS.TABLE_FILTER("support", "status")}
        items={[
          {
            key: "status",
            label: "وضعیت",
            id: "support-filter-status",
            control: (
              <Select<TicketStatusFilter>
                id="support-filter-status"
                allowClear
                value={props.status}
                options={[...TICKET_STATUS_OPTIONS]}
                onChange={(value) => props.onStatusChange(value ?? "all")}
                className="min-w-48"
              />
            ),
          },
        ]}
        extra={
          <div className="flex items-center gap-2">
            <Button type="primary" onClick={props.onApply} loading={props.loading}>
              اعمال
            </Button>
            <Button onClick={props.onReset}>ریست</Button>
          </div>
        }
      />

      <Card className="rounded-2xl">
        {page.items.length === 0 ? (
          <div data-testid={TEST_IDS.SUPPORT_TICKET.EMPTY}>
            <Empty description="هنوز تیکتی ثبت نکرده‌اید" />
          </div>
        ) : (
          <>
            <ResponsiveTable<SupportTicket>
              testId={TEST_IDS.SUPPORT_TICKET.LIST_TABLE}
              rowKey="id"
              dataSource={page.items}
              columns={columns}
              emptyText="تیکتی نیست"
              size="middle"
              pagination={false}
              loading={props.loading}
            />
            {page.total > page.pageSize ? (
              <div className="flex justify-center pt-4">
                <Pagination
                  current={page.page}
                  pageSize={page.pageSize}
                  total={page.total}
                  showSizeChanger={false}
                  onChange={props.onPageChange}
                />
              </div>
            ) : null}
          </>
        )}
      </Card>
    </div>
  );
}
