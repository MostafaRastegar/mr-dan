import type { ReactNode } from "react";
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Select,
  type FormInstance,
} from "antd";
import Title from "antd/es/typography/Title";

import { TEST_IDS } from "@/constants/test-ids";
import type { ExamFormOptions } from "@/modules/advising/domain/models";
import type { ActionState } from "@/utils/app-error";

type MetaValues = {
  label?: string;
  publisher?: string;
  grade?: string;
  field?: string;
  examDate?: string;
  volume?: number | null;
};

type SelectOption = { value: string; label: string };

function toOptions(values: readonly string[]): SelectOption[] {
  return values.map((value) => ({ value, label: value }));
}

export function ExamMetaEditorView(props: {
  form: FormInstance;
  options: ExamFormOptions;
  state: ActionState<{ examId: string }> | null;
  pending: boolean;
  formError: string | null;
  initialValues: MetaValues;
  onSubmit: (values: MetaValues) => void;
}): ReactNode {
  return (
    <div data-testid={TEST_IDS.EXAM_ADMIN.META_FORM}>
      <Card className="rounded-2xl">
        <header className="mb-4 space-y-1">
          <Title level={4} className="!mb-0">
            مشخصات آزمون
          </Title>
          <p className="m-0 text-xs text-slate-500">
            تغییر رشته فقط وقتی مجاز است که همهٔ دروس بودجه با رشتهٔ جدید هم‌خوان
            باشند.
          </p>
        </header>

        {props.formError ? (
          <Alert
            className="mb-4"
            type="error"
            showIcon
            message={props.formError}
            role="alert"
          />
        ) : null}

        <Form
          form={props.form}
          layout="vertical"
          requiredMark={false}
          initialValues={props.initialValues}
          onFinish={props.onSubmit}
          disabled={props.pending}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Form.Item
              name="label"
              label="عنوان آزمون"
              rules={[{ required: true, message: "عنوان آزمون را وارد کنید" }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              name="publisher"
              label="منتشرکننده"
              rules={[{ required: true, message: "منتشرکننده را انتخاب کنید" }]}
            >
              <Select
                showSearch
                placeholder="انتخاب منتشرکننده"
                options={toOptions(props.options.publishers)}
              />
            </Form.Item>
            <Form.Item
              name="grade"
              label="پایه"
              rules={[{ required: true, message: "پایه را انتخاب کنید" }]}
            >
              <Select
                placeholder="انتخاب پایه"
                options={toOptions(props.options.grades)}
              />
            </Form.Item>
            <Form.Item
              name="field"
              label="رشته"
              rules={[{ required: true, message: "رشته را انتخاب کنید" }]}
            >
              <Select
                placeholder="انتخاب رشته"
                options={toOptions(props.options.fields)}
              />
            </Form.Item>
            <Form.Item
              name="examDate"
              label="تاریخ آزمون"
              rules={[{ required: true, message: "تاریخ آزمون را وارد کنید" }]}
            >
              <Input type="date" dir="ltr" />
            </Form.Item>
            <Form.Item name="volume" label="جلد (اختیاری)">
              <Select
                allowClear
                placeholder="بدون جلد"
                options={[
                  { value: 1, label: "۱" },
                  { value: 2, label: "۲" },
                  { value: 3, label: "۳" },
                ]}
              />
            </Form.Item>
          </div>

          <Button
            type="primary"
            htmlType="submit"
            loading={props.pending}
            data-testid={TEST_IDS.EXAM_ADMIN.META_SAVE}
          >
            ذخیرهٔ مشخصات
          </Button>
        </Form>
      </Card>
    </div>
  );
}
