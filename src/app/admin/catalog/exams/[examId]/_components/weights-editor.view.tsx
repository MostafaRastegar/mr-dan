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
import type { ExamSubjectOption, ExamWeight } from "@/modules/advising/domain/models";
import type { ActionState } from "@/utils/app-error";

export function WeightsEditorView(props: {
  form: FormInstance;
  examId: string;
  subjects: ExamSubjectOption[];
  initialWeights: ExamWeight[];
  state: ActionState<{ examId: string }> | null;
  pending: boolean;
  formError: string | null;
  onSubmit: (values: { rows?: Record<string, unknown>[] }) => void;
}): ReactNode {
  const subjectOptions = props.subjects.map((row) => ({
    value: row.slug,
    label: row.label,
  }));

  return (
    <Card className="rounded-2xl">
      <header className="mb-4 space-y-1">
        <Title level={4} className="!mb-0">
          وزن دروس
        </Title>
        <p className="m-0 text-xs text-slate-500">
          وزن نسبی هر درس در محاسبهٔ تراز. عدد بزرگ‌تر یعنی سهم بیشتر.
        </p>
      </header>

      <Form
        form={props.form}
        layout="vertical"
        requiredMark={false}
        onFinish={props.onSubmit}
        data-testid={TEST_IDS.EXAM_ADMIN.WEIGHTS_FORM}
        initialValues={{
          examId: props.examId,
          rows: props.initialWeights.map((row) => ({
            subject: row.subject,
            weight: row.weight,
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
                <Empty description="وزنی ثبت نشده است" />
              ) : null}

              {fields.map((field) => (
                <div
                  key={field.key}
                  className="grid items-end gap-3 rounded-lg border border-hairline p-3 sm:grid-cols-3"
                >
                  <Form.Item
                    name={[field.name, "subject"]}
                    label="درس"
                    className="mb-0"
                    rules={[{ required: true, message: "درس را انتخاب کنید" }]}
                  >
                    <Select
                      options={subjectOptions}
                      data-testid={TEST_IDS.EXAM_ADMIN.WEIGHTS_SUBJECT(field.name)}
                    />
                  </Form.Item>

                  <Form.Item
                    name={[field.name, "weight"]}
                    label="وزن"
                    className="mb-0"
                    rules={[
                      { required: true, message: "وزن را وارد کنید" },
                      { type: "number", min: 1, message: "وزن باید بزرگ‌تر از صفر باشد" },
                    ]}
                  >
                    <InputNumber
                      min={1}
                      max={100}
                      dir="ltr"
                      className="w-full"
                      data-testid={TEST_IDS.EXAM_ADMIN.WEIGHTS_VALUE(field.name)}
                    />
                  </Form.Item>

                  <Button
                    type="text"
                    danger
                    onClick={() => remove(field.name)}
                    data-testid={TEST_IDS.EXAM_ADMIN.WEIGHTS_REMOVE(field.name)}
                  >
                    حذف
                  </Button>
                </div>
              ))}

              <Button
                type="dashed"
                block
                onClick={() => add({ subject: props.subjects[0]?.slug ?? "", weight: 1 })}
                data-testid={TEST_IDS.EXAM_ADMIN.WEIGHTS_ADD}
              >
                افزودن وزن
              </Button>
            </div>
          )}
        </Form.List>

        {props.state?.ok ? (
          <p
            className="mt-4 text-sm text-brand-700"
            role="status"
            data-testid={TEST_IDS.EXAM_ADMIN.WEIGHTS_SAVED}
          >
            وزن‌ها ذخیره شد.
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
          data-testid={TEST_IDS.EXAM_ADMIN.WEIGHTS_SAVE}
        >
          ذخیرهٔ وزن‌ها
        </Button>
      </Form>
    </Card>
  );
}
