import type { ReactNode } from "react";
import Link from "next/link";
import { Button, Card, Empty, Select } from "antd";
import Title from "antd/es/typography/Title";
import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TableFilter } from "@/app/_components/table-filter";
import type { HomeworkFilter, HomeworkItem } from "@/modules/advising/domain/models";
import type { SubjectOption } from "@/modules/advising/domain/catalog";
import { labelOf } from "@/modules/advising/domain/catalog";
import { HOMEWORK_PRIORITY_LABEL } from "@/modules/advising/domain/models";
import { formatDeadline, homeworkStatus } from "@/modules/advising/presentation/planning-format";

import { HomeworkForm } from "./_components/homework-form.vm";
import { HomeworkControlsVM } from "./_components/homework-controls.vm";
import { TEST_IDS } from "@/constants/test-ids";

interface HomeworkBoardViewProps {
  items: HomeworkItem[];
  filter: HomeworkFilter;
  onFilterChange: (filter: HomeworkFilter) => void;
  onPageChange: (page: number) => void;
  currentPage: number;
  total: number;
  canWrite: boolean;
  todayKey: string;
  labels: Record<string, string>;
  subjectOptions: SubjectOption[];
  isFormOpen: boolean;
  onOpenForm: () => void;
  onCloseForm: () => void;
}

const PRIORITY_LABEL: Record<string, string> = {
  low: "کم",
  medium: "متوسط",
  high: "زیاد",
};

const STATUS_LABEL: Record<string, string> = {
  done: "انجام شده",
  overdue: "منقضی شده",
  today: "امروز",
  upcoming: "آینده",
};

export function HomeworkBoardView(props: HomeworkBoardViewProps): ReactNode {
  const {
    items,
    filter,
    onFilterChange,
    onPageChange,
    currentPage,
    total,
    canWrite,
    todayKey,
    labels,
    subjectOptions,
    isFormOpen,
    onOpenForm,
    onCloseForm,
  } = props;

  const columns = [
    {
      title: "عنوان",
      key: "title",
      render: (record: HomeworkItem) => record.title,
    },
    {
      title: "درس",
      key: "subject",
      render: (record: HomeworkItem) =>
        record.subject ? labelOf(labels, record.subject) : "—",
    },
    {
      title: "اولویت",
      key: "priority",
      render: (record: HomeworkItem) => {
        const rank = String(record.priority);
        const slug = HOMEWORK_PRIORITY_LABEL[Number(rank)];
        return PRIORITY_LABEL[slug ?? "low"] ?? "—";
      },
    },
    {
      title: "مهلت",
      key: "deadline",
      render: (record: HomeworkItem) => formatDeadline(record.deadline),
    },
    {
      title: "وضعیت",
      key: "status",
      render: (record: HomeworkItem) => {
        const status = homeworkStatus(record, todayKey);
        return STATUS_LABEL[status];
      },
    },
    ...(canWrite
      ? [
          {
            title: "عملیات",
            key: "actions",
            render: (record: HomeworkItem) => (
              <HomeworkControlsVM itemId={record.id} completed={record.completedAt !== null} />
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Title level={3} className="!mb-1">
            تکالیف
          </Title>
          <p className="m-0 text-sm text-slate-600">
            تکالیف مدرسه و مهلت‌هایشان را همین‌جا پیگیری کن.
          </p>
        </div>
        <Link
          href={`/budget?date=${todayKey}`}
          className="text-sm text-brand-700"
        >
          برنامه‌ریزی وقت
        </Link>
      </div>

      <Card className="rounded-2xl">
        <TableFilter
          items={[
            {
              key: "filter",
              label: "وضعیت",
              id: "homework-filter-status",
              control: (
                <Select<HomeworkFilter>
                  id="homework-filter-status"
                  allowClear
                  value={filter}
                  options={[
                    { value: "all", label: "همه" },
                    { value: "pending", label: "در انتظار" },
                    { value: "done", label: "انجام‌شده" },
                  ]}
                  onChange={(value) => onFilterChange(value ?? "all")}
                  className="min-w-40"
                  data-testid={TEST_IDS.TABLE_FILTER("homework", "filter")}
                />
              ),
            },
          ]}
        />
        {items.length === 0 ? (
          <div data-testid={TEST_IDS.HOMEWORK.EMPTY}>
            <Empty
              description={
                filter === "all"
                  ? "هیچ تکلیفی ثبت نشده است"
                  : "تکلیفی با این فیلتر پیدا نشد"
              }
            />
          </div>
        ) : (
          <ResponsiveTable
            testId={TEST_IDS.HOMEWORK.TABLE}
            rowKey="id"
            dataSource={items}
            columns={columns}
            emptyText="هیچ تکلیفی ثبت نشده است"
            pagination={{
              current: currentPage,
              pageSize: 10,
              total,
              showSizeChanger: false,
              onChange: onPageChange,
            }}
          />
        )}
      </Card>

      {canWrite && (
        <Button
          onClick={onOpenForm}
          data-testid={TEST_IDS.HOMEWORK.CREATE_FORM}
        >
          افزودن تکلیف
        </Button>
      )}

      <HomeworkForm
        open={isFormOpen && canWrite}
        onClose={onCloseForm}
        subjectOptions={subjectOptions}
      />
    </div>
  );
}
