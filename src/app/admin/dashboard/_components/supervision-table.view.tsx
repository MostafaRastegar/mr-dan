import type { ReactNode } from "react";
import { Input, Select, Tag } from "antd";
import type { TableProps } from "antd";

import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TableFilter } from "@/app/_components/table-filter";
import { TEST_IDS } from "@/constants/test-ids";
import type {
  SupervisionCounselor,
  SupervisionStatusFilter,
} from "@/modules/advising/domain/ports";
import { COUNSELOR_STATUS_OPTIONS } from "@/modules/advising/presentation/admin-dashboard-table";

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
        value ? <Tag color="error">دارد</Tag> : <Tag>ندارد</Tag>,
    },
  ];
}

/** One server page; the applied filter lives in the URL, not in this view. */
export function SupervisionTableView({
  rows,
  total,
  page,
  pageSize,
  name,
  status,
  loading,
  onNameChange,
  onStatusChange,
  onPageChange,
}: {
  rows: readonly SupervisionCounselor[];
  total: number;
  page: number;
  pageSize: number;
  name: string;
  status: SupervisionStatusFilter;
  loading: boolean;
  onNameChange: (value: string) => void;
  onStatusChange: (value: SupervisionStatusFilter) => void;
  onPageChange: (page: number) => void;
}): ReactNode {
  const filtersActive = name.trim() !== "" || status !== "all";
  return (
    <>
      <TableFilter
        items={[
          {
            key: "name",
            label: "مشاور",
            id: NAME_FILTER_ID,
            control: (
              <Input
                id={NAME_FILTER_ID}
                value={name}
                onChange={(event) => onNameChange(event.target.value)}
                placeholder="جستجوی نام مشاور"
                allowClear
                className="min-h-11 min-w-56"
                data-testid={TEST_IDS.ADMIN.DASHBOARD_SUPERVISION_FILTER_NAME}
              />
            ),
          },
          {
            key: "status",
            label: "وضعیت",
            id: STATUS_FILTER_ID,
            control: (
              <Select<SupervisionStatusFilter>
                id={STATUS_FILTER_ID}
                value={status}
                options={[...COUNSELOR_STATUS_OPTIONS]}
                onChange={onStatusChange}
                className="min-h-11 min-w-56"
                data-testid={TEST_IDS.ADMIN.DASHBOARD_SUPERVISION_FILTER_STATUS}
              />
            ),
          },
        ]}
      />
      <ResponsiveTable<SupervisionCounselor>
        testId={TEST_IDS.ADMIN.DASHBOARD_SUPERVISION_TABLE}
        rowKey="id"
        dataSource={rows}
        columns={supervisionColumns()}
        emptyText={
          filtersActive
            ? "مشاوری با این فیلتر پیدا نشد"
            : "مشاوری ثبت نشده است"
        }
        loading={loading}
        size="small"
        pagination={{
          current: page,
          pageSize,
          total,
          onChange: onPageChange,
          showSizeChanger: false,
          hideOnSinglePage: true,
        }}
      />
    </>
  );
}
