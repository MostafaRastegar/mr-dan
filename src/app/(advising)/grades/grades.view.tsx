import type { ReactNode } from "react";
import {
  Alert,
  Button,
  Card,
  Empty,
  Form,
  InputNumber,
  Select,
  type FormInstance,
} from "antd";
import Title from "antd/es/typography/Title";

import Link from "next/link";

import { FormSheet } from "@/app/_components/form-sheet";
import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TableFilter } from "@/app/_components/table-filter";
import { TEST_IDS } from "@/constants/test-ids";
import { labelOf } from "@/modules/advising/domain/catalog";
import {
  goalLabel,
  gradesEnabled,
  type SchoolGradeRow,
  type SchoolGradeView,
} from "@/modules/advising/domain/models";

const dateFormat = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Tehran",
});

export function GradesView(props: {
  view: SchoolGradeView | null;
  readFailed: boolean;
  tableRows: SchoolGradeRow[];
  subjectFilter: string;
  statusFilter: string;
  onSubjectFilterChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  form: FormInstance;
  formMode: "closed" | "create" | "edit";
  formKey: string;
  mobile: boolean;
  saved: boolean;
  pending: boolean;
  formError: string | null;
  initialValues: {
    term?: string;
    subject?: string;
    score?: number;
    maxScore: number;
  };
  onAdd: () => void;
  onClose: () => void;
  onCancelEdit: () => void;
  onEdit: (row: SchoolGradeRow) => void;
  onSubmit: (values: Record<string, unknown>) => void;
}): ReactNode {
  if (props.readFailed || !props.view) {
    return (
      <div>
        <Title level={3}>نمرات ترمیم</Title>
        <Empty description="خواندن نمرات ممکن نشد. دوباره تلاش کنید." />
      </div>
    );
  }

  const { goalType, rows, subjects, terms } = props.view;
  const enabled = gradesEnabled(goalType);

  if (!enabled) {
    return (
      <div data-testid={TEST_IDS.GRADES.NOT_ENABLED}>
        <Title level={3}>نمرات ترمیم</Title>
        <Empty
          description={`ثبت نمرات ترمیم برای هدف «ترمیم» یا «کنکور و ترمیم» فعال است. هدف فعلی شما: ${
            goalLabel(goalType)
          }.`}
        >
          <Link href="/profile" className="text-sm text-brand-700 underline">
            تغییر هدف در پروفایل
          </Link>
        </Empty>
      </div>
    );
  }

  const editing = props.formMode === "edit";
  const subjectLabels = Object.fromEntries(
    subjects.map((row) => [row.slug, row.label]),
  );

  const columns = [
    {
      title: "درس",
      dataIndex: "subject",
      key: "subject",
      render: (slug: string, row: SchoolGradeRow) => (
        <span data-testid={TEST_IDS.GRADES.ROW(row.id)}>
          {labelOf(subjectLabels, slug)}
        </span>
      ),
    },
    { title: "ترم", dataIndex: "term", key: "term" },
    {
      title: "نمره",
      key: "score",
      render: (_: unknown, row: SchoolGradeRow) => (
        <span dir="ltr">
          {row.score} / {row.maxScore}
        </span>
      ),
    },
    {
      title: "آخرین ویرایش",
      key: "updatedAt",
      render: (_: unknown, row: SchoolGradeRow) => (
        <span className="whitespace-nowrap">{dateFormat.format(row.updatedAt)}</span>
      ),
    },
    {
      title: "عملیات",
      key: "edit",
      render: (_: unknown, row: SchoolGradeRow) => (
        <Button
          type="link"
          size="small"
          className="min-h-[44px]"
          data-testid={TEST_IDS.GRADES.EDIT(row.id)}
          onClick={() => props.onEdit(row)}
        >
          ویرایش
        </Button>
      ),
    },
  ];

  const closeButton = (
    <Button
      onClick={editing ? props.onCancelEdit : props.onClose}
      data-testid={editing ? TEST_IDS.GRADES.CANCEL_EDIT : TEST_IDS.GRADES.CLOSE}
    >
      {editing ? "لغو ویرایش" : "بستن"}
    </Button>
  );

  const formBody = (
    <Form
      key={props.formKey}
      form={props.form}
      layout="vertical"
      requiredMark={false}
      preserve={false}
      onFinish={props.onSubmit}
      initialValues={props.initialValues}
      data-testid={TEST_IDS.GRADES.FORM}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Form.Item
          name="term"
          label="ترم"
          rules={[{ required: true, message: "ترم را انتخاب کنید" }]}
        >
          <Select
            placeholder={terms.length === 0 ? "ترمی ثبت نشده است" : "انتخاب ترم"}
            disabled={terms.length === 0}
            options={terms.map((row) => ({ value: row.label, label: row.label }))}
            data-testid={TEST_IDS.GRADES.TERM}
          />
        </Form.Item>

        <Form.Item
          name="subject"
          label="درس"
          rules={[{ required: true, message: "درس را انتخاب کنید" }]}
        >
          <Select
            placeholder="انتخاب درس"
            options={subjects.map((row) => ({
              value: row.slug,
              label: row.label,
            }))}
            data-testid={TEST_IDS.GRADES.SUBJECT}
          />
        </Form.Item>

        <Form.Item
          name="score"
          label="نمره"
          rules={[{ required: true, message: "نمره را وارد کنید" }]}
        >
          <InputNumber
            min={0}
            step={0.25}
            dir="ltr"
            className="w-full"
            data-testid={TEST_IDS.GRADES.SCORE}
          />
        </Form.Item>

        <Form.Item name="maxScore" label="مقیاس">
          <InputNumber
            min={1}
            dir="ltr"
            className="w-full"
            data-testid={TEST_IDS.GRADES.MAX_SCORE}
          />
        </Form.Item>
      </div>

      {props.formError ? (
        <Alert className="mb-4" type="error" showIcon message={props.formError} />
      ) : null}

      <Button
        type="primary"
        htmlType="submit"
        loading={props.pending}
        data-testid={TEST_IDS.GRADES.SAVE}
      >
        ذخیرهٔ نمره
      </Button>
    </Form>
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Title level={3} className="!mb-1">
          نمرات ترمیم
        </Title>
        <p className="m-0 text-sm text-slate-600">هدف: {goalLabel(goalType)}</p>
      </div>

      {props.saved ? (
        <p
          className="text-sm text-brand-700"
          role="status"
          data-testid={TEST_IDS.GRADES.SAVED}
        >
          نمره ذخیره شد.
        </p>
      ) : null}

      {props.formMode === "closed" ? (
        <div>
          <Button type="primary" onClick={props.onAdd} data-testid={TEST_IDS.GRADES.ADD}>
            افزودن نمره
          </Button>
        </div>
      ) : props.mobile ? (
        <FormSheet
          open
          onClose={editing ? props.onCancelEdit : props.onClose}
          title={editing ? "ویرایش نمره" : "ثبت نمره"}
          testId={TEST_IDS.GRADES.SHEET}
        >
          {formBody}
          <div className="mt-4">{closeButton}</div>
        </FormSheet>
      ) : (
        <Card className="rounded-2xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-ink">
              {editing ? "ویرایش نمره" : "ثبت نمره"}
            </h2>
            {closeButton}
          </div>
          {formBody}
        </Card>
      )}

      <Card className="rounded-2xl">
        <h2 className="mb-3 text-lg font-semibold text-ink">نمرات ثبت‌شده</h2>
        <TableFilter
          items={[
            {
              key: "subject",
              label: "درس",
              id: "grades-filter-subject",
              control: (
                <Select<string>
                  id="grades-filter-subject"
                  allowClear
                  placeholder="همه"
                  value={props.subjectFilter || undefined}
                  options={subjects.map((row) => ({
                    value: row.slug,
                    label: row.label,
                  }))}
                  onChange={(value) =>
                    props.onSubjectFilterChange(value ?? "")
                  }
                  className="min-w-40"
                  data-testid={TEST_IDS.TABLE_FILTER("grades", "subject")}
                />
              ),
            },
            {
              key: "status",
              label: "وضعیت",
              id: "grades-filter-status",
              control: (
                <Select<string>
                  id="grades-filter-status"
                  allowClear
                  placeholder="همه"
                  value={props.statusFilter || undefined}
                  options={[
                    { value: "pass", label: "قبول" },
                    { value: "fail", label: "مردود" },
                  ]}
                  onChange={(value) =>
                    props.onStatusFilterChange(value ?? "")
                  }
                  className="min-w-40"
                  data-testid={TEST_IDS.TABLE_FILTER("grades", "status")}
                />
              ),
            },
          ]}
        />
        {rows.length === 0 ? (
          <div data-testid={TEST_IDS.GRADES.EMPTY}>
            <Empty
              description={
                props.subjectFilter || props.statusFilter
                  ? "نمره‌ای با این فیلتر پیدا نشد."
                  : "هنوز نمره‌ای ثبت نشده است."
              }
            />
          </div>
        ) : (
          <ResponsiveTable<SchoolGradeRow>
            testId={TEST_IDS.GRADES.LIST}
            rowKey="id"
            columns={columns}
            dataSource={props.tableRows}
            emptyText="هنوز نمره‌ای ثبت نشده است."
            pagination={{ pageSize: 10, hideOnSinglePage: true }}
          />
        )}
      </Card>
    </div>
  );
}
