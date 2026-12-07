import Link from "next/link";
import { Alert, Card, Empty, Input } from "antd";
import Title from "antd/es/typography/Title";
import { TableFilter } from "@/app/_components/table-filter";
import { ResponsiveTable } from "@/app/_components/responsive-table";
import type { TableProps } from "antd";
import { IconUser, IconUsers } from "@tabler/icons-react";

import { AssignStudentFormWrapper } from "./_components/assign-student-form.vm";
import { GroupCreateFormWrapper } from "./_components/group-create-form.vm";
import { TEST_IDS } from "@/constants/test-ids";
import type {
  GroupSummary,
  Page,
  StudentSummary,
} from "@/modules/advising/domain/models";

import type { ReactNode } from "react";

const columns: TableProps<StudentSummary>["columns"] = [
  { title: "نام", dataIndex: "fullName", key: "fullName" },
  { title: "نام کاربری", dataIndex: "username", key: "username" },
  { title: "پایه", dataIndex: "grade", key: "grade", render: (value) => value ?? "—" },
  {
    title: "گروه",
    dataIndex: "groupName",
    key: "groupName",
    render: (value) => value ?? "بدون گروه",
  },
  {
    title: "برنامه",
    key: "program",
    render: (_, record: StudentSummary) => (
      <Link href={`/counselor/students/${record.id}`} className="text-sm text-slate-600 hover:underline">
        مشاهده
      </Link>
    ),
  },
];

// Unowned students have no study-plan page yet, so no "مشاهده" link.
const unassignedColumns = columns.filter(
  (column) => column.key !== "program" && column.key !== "groupName",
);

export function CounselorRosterView({
  groups,
  myStudents,
  unassigned,
  assignable,
  search,
  onSearchChange,
  onPageMy,
  onPageUnassigned,
  notice,
  fieldOptions,
  gradeOptions,
}: {
  groups: GroupSummary[];
  myStudents: Page<StudentSummary>;
  unassigned: Page<StudentSummary>;
  assignable: StudentSummary[];
  search: string;
  onSearchChange: (value: string) => void;
  onPageMy: (page: number) => void;
  onPageUnassigned: (page: number) => void;
  notice: "not-onboarded" | null;
  fieldOptions: string[];
  gradeOptions: string[];
}): ReactNode {
  const rosterPager = (
    current: number,
    total: number,
    onChange: (page: number) => void,
  ) => ({
    current,
    pageSize: 10,
    total,
    showSizeChanger: false,
    onChange,
  });

  return (
    <div className="flex flex-col gap-8">
      <Title level={3} className="!mb-0">
        پنل مشاور
      </Title>
      {notice === "not-onboarded" ? (
        <Alert
          type="warning"
          showIcon
          message="این دانش‌آموز پروفایل خود را کامل نکرده است و قابل مشاوره نیست"
        />
      ) : null}
      <Card className="rounded-2xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <IconUsers size={20} stroke={1.8} />
            گروه‌های من
          </h2>
          <GroupCreateFormWrapper
            fieldOptions={fieldOptions}
            gradeOptions={gradeOptions}
          />
        </div>
        {groups.length === 0 ? (
          <Empty description="هنوز گروهی نساخته‌اید" />
        ) : (
          <ul className="flex flex-wrap gap-2" data-testid={TEST_IDS.ROSTER.GROUPS}>
            {groups.map((group) => (
              <li
                key={group.id}
                className="flex items-center gap-2 rounded-full border border-hairline px-3 py-1 text-sm"
              >
                <span
                  aria-hidden
                  className="inline-block size-3 rounded-full"
                  style={{ backgroundColor: group.color }}
                />
                {group.name}
                <span className="text-xs text-slate-500">({group.studentCount} نفر)</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <TableFilter
        items={[
          {
            key: "q",
            label: "جستجوی دانش‌آموز (نام یا نام کاربری)",
            id: "roster-filter-q",
            control: (
              <Input
                id="roster-filter-q"
                allowClear
                placeholder="مثلاً مریم"
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                className="min-w-56"
                data-testid={TEST_IDS.TABLE_FILTER("roster", "q")}
              />
            ),
          },
        ]}
      />

      <Card className="rounded-2xl">
        <h2 className="mb-4 text-lg font-semibold text-ink">دانش‌آموزان من</h2>
        <ResponsiveTable<StudentSummary>
          testId={TEST_IDS.ROSTER.TABLE}
          rowKey="id"
          size="small"
          columns={columns ?? []}
          dataSource={myStudents.items}
          emptyText={
            search.trim()
              ? "دانش‌آموزی با این جستجو پیدا نشد"
              : "هنوز دانش‌آموزی ندارید"
          }
          pagination={rosterPager(myStudents.page, myStudents.total, onPageMy)}
        />
      </Card>

      <Card className="rounded-2xl">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-ink">
          <IconUser size={20} stroke={1.8} />
          تخصیص دانش‌آموز به گروه
        </h2>
        {groups.length === 0 || assignable.length === 0 ? (
          <p className="text-sm text-slate-600">
            برای تخصیص، باید حداقل یک گروه و یک دانش‌آموز وجود داشته باشد.
          </p>
        ) : (
          <AssignStudentFormWrapper groups={groups} students={assignable} />
        )}
      </Card>

      <div data-testid={TEST_IDS.ROSTER.UNASSIGNED_SECTION}>
      <Card className="rounded-2xl">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-ink">
          <IconUser size={20} stroke={1.8} />
          بدون گروه
        </h2>
        <p className="mb-4 text-sm text-slate-600">
          دانش‌آموزانی که هنوز به شما تخصیص نیافته‌اند.
        </p>
        <ResponsiveTable<StudentSummary>
          rowKey="id"
          size="small"
          columns={unassignedColumns}
          dataSource={unassigned.items}
          emptyText={
            search.trim()
              ? "دانش‌آموزی با این جستجو پیدا نشد"
              : "دانش‌آموز بدون گروهی وجود ندارد"
          }
          pagination={rosterPager(unassigned.page, unassigned.total, onPageUnassigned)}
        />
      </Card>
      </div>
    </div>
  );
}
