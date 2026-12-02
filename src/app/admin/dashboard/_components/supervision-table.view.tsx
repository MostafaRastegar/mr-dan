import type { ReactNode } from "react";
import { Input, Select, Tag } from "antd";
import type { TableProps } from "antd";

import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TEST_IDS } from "@/constants/test-ids";
import type { SupervisionCounselor } from "@/modules/advising/domain/ports";
import {
  COUNSELOR_STATUS_OPTIONS,
  type CounselorStatusFilter,
} from "@/modules/advising/presentation/admin-dashboard-table";

const NAME_FILTER_ID = "admin-dashboard-supervision-name";
const STATUS_FILTER_ID = "admin-dashboard-supervision-status";

function supervisionColumns(): NonNullable<
  TableProps<SupervisionCounselor>["columns"]
> {
  return [
    { title: "مشاور", dataIndex: "fullName", key: "fullName" },
    {
      title: "دانش‌آموزان",
      dataIndex: "studentCount",
      key: "studentCount",
      render: (value: number) => value.toLocaleString("fa-IR"),
    },
    {
      title: "بدون پلن",
      dataIndex: "studentsWithoutPlan",
      key: "studentsWithoutPlan",
      render: (value: number) => value.toLocaleString("fa-IR"),
    },
    {
      title: "تکالیف عقب‌افتاده",
      dataIndex: "hasOverdueHomework",
      key: "hasOverdueHomework",
      render: (value: boolean) =>
        value ? <Tag color="red">دارد</Tag> : <Tag>ندارد</Tag>,
    },
  ];
}

export function SupervisionTableView({
  rows,
  totalCount,
  page,
  pageSize,
  name,
  status,
  onNameChange,
  onStatusChange,
  onPageChange,
}: {
  rows: readonly SupervisionCounselor[];
  totalCount: number;
  page: number;
  pageSize: number;
  name: string;
  status: CounselorStatusFilter;
  onNameChange: (value: string) => void;
  onStatusChange: (value: CounselorStatusFilter) => void;
  onPageChange: (page: number) => void;
}): ReactNode {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
        <div className="space-y-1.5">
          <label htmlFor={NAME_FILTER_ID} className="text-sm">
            مشاور
          </label>
          <Input
            id={NAME_FILTER_ID}
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="جستجوی نام مشاور"
            allowClear
            className="min-h-11 min-w-56"
            data-testid={TEST_IDS.ADMIN.DASHBOARD_SUPERVISION_FILTER_NAME}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={STATUS_FILTER_ID} className="text-sm">
            وضعیت
          </label>
          <Select<CounselorStatusFilter>
            id={STATUS_FILTER_ID}
            value={status}
            options={[...COUNSELOR_STATUS_OPTIONS]}
            onChange={onStatusChange}
            className="min-h-11 min-w-56"
            data-testid={TEST_IDS.ADMIN.DASHBOARD_SUPERVISION_FILTER_STATUS}
          />
        </div>
      </div>
      <ResponsiveTable<SupervisionCounselor>
        testId={TEST_IDS.ADMIN.DASHBOARD_SUPERVISION_TABLE}
        rowKey="id"
        dataSource={rows}
        columns={supervisionColumns()}
        emptyText={
          totalCount === 0
            ? "مشاوری ثبت نشده است"
            : "مشاوری با این فیلتر پیدا نشد"
        }
        size="small"
        pagination={{
          current: page,
          pageSize,
          onChange: onPageChange,
          showSizeChanger: false,
          hideOnSinglePage: true,
        }}
      />
    </div>
  );
}
