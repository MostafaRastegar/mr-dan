import type { ReactNode } from "react";
import {
  Alert,
  Button,
  Form,
  Input,
  Select,
  type FormInstance,
} from "antd";

import { TEST_IDS } from "@/constants/test-ids";
import type { ActionState } from "@/utils/app-error";
import type { FormValues } from "@/utils/use-form-action";

interface SchoolStepViewProps {
  form: FormInstance;
  state: ActionState<unknown> | null;
  submit: (values: FormValues) => void;
  pending: boolean;
  formError: string | null;
  initialValues: Record<string, unknown>;
  fieldOptions: string[];
  gradeOptions: string[];
}

export function SchoolStepView(props: SchoolStepViewProps): ReactNode {
  const {
    form,
    state,
    submit,
    pending,
    formError,
    initialValues,
    fieldOptions,
    gradeOptions,
  } = props;

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      onFinish={submit}
      initialValues={initialValues}
      data-testid={TEST_IDS.ONBOARDING.STEP("school")}
    >
      <Form.Item name="fullName" hidden>
        <Input />
      </Form.Item>
      <Form.Item name="email" hidden>
        <Input />
      </Form.Item>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="grade"
          label="پایهٔ تحصیلی"
          rules={[{ required: true, message: "پایهٔ تحصیلی را انتخاب کنید" }]}
        >
          <Select
            placeholder="انتخاب پایه"
            options={gradeOptions.map((grade) => ({ value: grade, label: grade }))}
            data-testid={TEST_IDS.FORM.SELECT("grade")}
          />
        </Form.Item>

        <Form.Item
          name="fieldOfStudy"
          label="رشتهٔ تحصیلی"
          rules={[{ required: true, message: "رشتهٔ تحصیلی را انتخاب کنید" }]}
        >
          <Select
            placeholder="انتخاب رشته"
            options={fieldOptions.map((field) => ({ value: field, label: field }))}
            data-testid={TEST_IDS.FORM.SELECT("fieldOfStudy")}
          />
        </Form.Item>
      </div>

      <Form.Item name="schoolName" label="نام مدرسه (اختیاری)">
        <Input data-testid={TEST_IDS.FORM.INPUT("schoolName")} />
      </Form.Item>

      {state?.ok ? (
        <p className="mb-4 text-sm text-brand-700" role="status">
          این بخش ذخیره شد.
        </p>
      ) : null}
      {formError ? (
        <Alert type="error" showIcon className="mb-4" message={formError} />
      ) : null}

      <Button
        type="primary"
        htmlType="submit"
        loading={pending}
        className="min-h-[44px]"
        data-testid={TEST_IDS.ONBOARDING.SUBMIT("school")}
      >
        ذخیره و ادامه
      </Button>
    </Form>
  );
}
