import { Button, Card, Empty, Input, Pagination, Select, Tag } from "antd";
import Title from "antd/es/typography/Title";
import type { TableProps } from "antd";
import Link from "next/link";
import type { ReactNode } from "react";

import type { TicketQueueView } from "@/modules/advising/application/support-ticket";
import {
  SUPPORT_TICKET_STATUS_LABELS,
  type SupportTicket,
  type TicketStats,
  type TicketStatus,
} from "@/modules/advising/domain/models";
import {
  ROLE_LABEL,
  SUPPORT_TICKETS_PATH,
  TICKET_STATUS_COLOR,
  TICKET_STATUS_OPTIONS,
  ticketListHref,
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

const STAT_CARDS: readonly TicketStatus[] = [
  "open",
  "in_review",
  "answered",
  "closed",
];

export function SupportQueueUnavailable(): ReactNode {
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

export function SupportQueueError(): ReactNode {
  return (
    <Card className="rounded-2xl">
      <div data-testid={TEST_IDS.SUPPORT_TICKET.READ_FAILED}>
        <Empty description="خواندن تیکت‌ها ناموفق بود. صفحه را دوباره باز کنید." />
      </div>
    </Card>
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
    title: "نویسنده",
    key: "author",
    render: (_, row) => (
      <span className="whitespace-nowrap">
        {row.authorName}
        <Tag className="m-0 ms-2">{ROLE_LABEL[row.authorRole]}</Tag>
      </span>
    ),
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
        href={`${SUPPORT_TICKETS_PATH}/${row.id}`}
        aria-label={`مشاهدهٔ تیکت ${row.title}`}
        data-testid={TEST_IDS.SUPPORT_TICKET.ROW(row.id)}
        className="font-medium text-brand-800 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        مشاهده
      </Link>
    ),
  },
];

export function SupportQueueView(props: {
  queue: TicketQueueView;
  stats: TicketStats;
  status: TicketStatusFilter;
  q: string;
  loading: boolean;
  onStatusChange: (status: TicketStatusFilter) => void;
  onQueryChange: (q: string) => void;
  onApply: () => void;
  onReset: () => void;
  onPageChange: (page: number) => void;
}): ReactNode {
  const { page } = props.queue;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div>
        <Title level={3} className="!mb-0">
          تیکت‌های پشتیبانی
        </Title>
        <p className="m-0 mt-1 text-sm text-slate-600">
          درخواست‌های دانش‌آموزان و مشاوران را پاسخ دهید.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STAT_CARDS.map((status) => (
          <Link
            key={status}
            href={ticketListHref(SUPPORT_TICKETS_PATH, {
              status,
              q: "",
              page: 1,
              assigned: false,
            })}
            data-testid={TEST_IDS.SUPPORT_TICKET.STAT(status)}
            className="rounded-card border border-hairline bg-white p-4 transition hover:border-brand-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            <div className="text-2xl font-semibold text-ink">
              {props.stats[status]}
            </div>
            <div className="mt-1 text-sm text-slate-600">
              {SUPPORT_TICKET_STATUS_LABELS[status]}
            </div>
          </Link>
        ))}
      </div>

      <TableFilter
        testId={TEST_IDS.TABLE_FILTER("admin-support", "status")}
        items={[
          {
            key: "status",
            label: "وضعیت",
            id: "admin-support-filter-status",
            control: (
              <Select<TicketStatusFilter>
                id="admin-support-filter-status"
                allowClear
                value={props.status}
                options={[...TICKET_STATUS_OPTIONS]}
                onChange={(value) => props.onStatusChange(value ?? "all")}
                className="min-w-48"
              />
            ),
          },
          {
            key: "q",
            label: "جستجوی نویسنده",
            id: "admin-support-filter-q",
            control: (
              <Input
                id="admin-support-filter-q"
                value={props.q}
                onChange={(event) => props.onQueryChange(event.target.value)}
                onPressEnter={props.onApply}
                placeholder="نام نویسنده"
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
            <Empty description="تیکتی با این فیلتر نیست" />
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
