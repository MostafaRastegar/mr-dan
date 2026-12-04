import type { ReactNode } from "react";
import {
  Alert,
  Button,
  Card,
  Empty,
  Form,
  Input,
  InputNumber,
  Select,
  type FormInstance,
} from "antd";
import Title from "antd/es/typography/Title";

import { TEST_IDS } from "@/constants/test-ids";
import type {
  ExamBudgetRow,
  ExamSubjectOption,
} from "@/modules/advising/domain/models";
import type { ActionState } from "@/utils/app-error";

const VOLUME_OPTIONS = [
  { value: 1, label: "دهم" },
  { value: 2, label: "یازدهم" },
  { value: 3, label: "دوازدهم" },
];

const KIND_OPTIONS = [
  { value: "budget", label: "بودجه (۳)" },
  { value: "foundation", label: "پایه (۱ و ۲)" },
];

const STATUS_OPTIONS = [
  { value: "confirmed", label: "قطعی" },
  { value: "needs_review", label: "نیاز به تأیید" },
];

const emptyRow = (subject: string) => ({
  subject,
  volume: null,
  kind: "budget",
  topic: null,
  pagesFrom: null,
  pagesTo: null,
  status: "needs_review",
});

export function BudgetRowsEditorView(props: {
  form: FormInstance;
  examId: string;
  subjects: ExamSubjectOption[];
  initialRows: ExamBudgetRow[];
  state: ActionState<{ examId: string }> | null;
  pending: boolean;
  formError: string | null;
  onSubmit: (values: { rows?: Record<string, unknown>[] }) => void;
}): ReactNode {
  const { form, subjects, initialRows } = props;
  const subjectOptions = subjects.map((row) => ({
    value: row.slug,
    label: row.label,
  }));

  return (
    <Card className="rounded-2xl">
      <header className="mb-4 space-y-1">
        <Title level={4} className="!mb-0">
          ردیف‌های بودجه
        </Title>
        <p className="m-0 text-xs text-slate-500">
          هر ردیف یک جلد یا درس کامل است. تغییرات با «ذخیره» اعمال می‌شود.
        </p>
      </header>

      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={props.onSubmit}
        data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_FORM}
        initialValues={{
          examId: props.examId,
          rows: initialRows.map((row) => ({
            subject: row.subject,
            volume: row.volume,
            kind: row.kind,
            topic: row.topic,
            pagesFrom: row.pagesFrom,
            pagesTo: row.pagesTo,
            status: row.status,
          })),
        }}
      >
        <Form.Item name="examId" hidden>
          <Input />
        </Form.Item>

        <Form.List name="rows">
          {(fields, { add, remove }) => (
            <div className="flex flex-col gap-3">
              {fields.length === 0 ? (
                <div data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_EMPTY}>
                  <Empty description="ردیفی ثبت نشده است" />
                </div>
              ) : null}

              {fields.map((field) => (
                <div
                  key={field.key}
                  className="grid gap-3 rounded-lg border border-hairline p-3 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <Form.Item
                    name={[field.name, "subject"]}
                    label="درس"
                    className="mb-0"
                    rules={[{ required: true, message: "درس را انتخاب کنید" }]}
                  >
                    <Select
                      options={subjectOptions}
                      data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_SUBJECT(field.name)}
                    />
                  </Form.Item>

                  <Form.Item name={[field.name, "volume"]} label="جلد" className="mb-0">
                    <Select
                      allowClear
                      placeholder="کل درس"
                      options={VOLUME_OPTIONS}
                      data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_VOLUME(field.name)}
                    />
                  </Form.Item>

                  <Form.Item name={[field.name, "kind"]} label="نوع" className="mb-0">
                    <Select
                      options={KIND_OPTIONS}
                      data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_KIND(field.name)}
                    />
                  </Form.Item>

                  <Form.Item name={[field.name, "status"]} label="وضعیت" className="mb-0">
                    <Select
                      options={STATUS_OPTIONS}
                      data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_STATUS(field.name)}
                    />
                  </Form.Item>

                  <Form.Item name={[field.name, "topic"]} label="مبحث" className="mb-0">
                    <Input
                      placeholder="اختیاری"
                      data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_TOPIC(field.name)}
                    />
                  </Form.Item>

                  <Form.Item name={[field.name, "pagesFrom"]} label="از صفحه" className="mb-0">
                    <InputNumber
                      min={0}
                      dir="ltr"
                      className="w-full"
                      data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_PAGES_FROM(field.name)}
                    />
                  </Form.Item>

                  <Form.Item name={[field.name, "pagesTo"]} label="تا صفحه" className="mb-0">
                    <InputNumber
                      min={0}
                      dir="ltr"
                      className="w-full"
                      data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_PAGES_TO(field.name)}
                    />
                  </Form.Item>

                  <Form.Item label=" " colon={false} className="mb-0 flex items-end">
                    <Button
                      type="text"
                      danger
                      onClick={() => remove(field.name)}
                      data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_REMOVE(field.name)}
                    >
                      حذف ردیف
                    </Button>
                  </Form.Item>
                </div>
              ))}

              <Button
                type="dashed"
                block
                onClick={() => add(emptyRow(subjects[0]?.slug ?? ""))}
                data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_ADD}
              >
                افزودن ردیف
              </Button>
            </div>
          )}
        </Form.List>

        {props.state?.ok ? (
          <p
            className="mt-4 text-sm text-brand-700"
            role="status"
            data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_SAVED}
          >
            ردیف‌های بودجه ذخیره شد.
          </p>
        ) : null}

        {props.formError ? (
          <Alert
            className="mt-4"
            type="error"
            showIcon
            role="alert"
            message={props.formError}
          />
        ) : null}

        <Button
          type="primary"
          htmlType="submit"
          loading={props.pending}
          className="mt-4"
          data-testid={TEST_IDS.EXAM_ADMIN.BUDGET_SAVE}
        >
          ذخیرهٔ ردیف‌ها
        </Button>
      </Form>
    </Card>
  );
}
