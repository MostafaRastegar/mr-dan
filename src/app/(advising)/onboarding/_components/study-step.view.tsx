import type { ReactNode } from "react";
import {
  Alert,
  Button,
  Form,
  Radio,
  Switch,
  type FormInstance,
} from "antd";

import { TEST_IDS } from "@/constants/test-ids";
import type { ActionState } from "@/utils/app-error";
import type { FormValues } from "@/utils/use-form-action";

interface StudyStepViewProps {
  form: FormInstance;
  state: ActionState<{ saved: true }> | null;
  submit: (values: FormValues) => void;
  pending: boolean;
  formError: string | null;
  initialValues: Record<string, unknown>;
}

export function StudyStepView(props: StudyStepViewProps): ReactNode {
  const { form, state, submit, pending, formError, initialValues } = props;

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      onFinish={submit}
      initialValues={initialValues}
      data-testid={TEST_IDS.ONBOARDING.STEP("study")}
    >
      <Form.Item
        name="schoolMode"
        label="حالت مدرسه"
        rules={[{ required: true, message: "حالت مدرسه را انتخاب کنید" }]}
      >
        <Radio.Group data-testid={TEST_IDS.FORM.INPUT("schoolMode")}>
          <Radio value="in_person">حضوری</Radio>
          <Radio value="virtual">مجازی</Radio>
        </Radio.Group>
      </Form.Item>

      <Form.Item
        name="takesMockExams"
        label="در آزمون آزمایشی شرکت می‌کنم"
        valuePropName="checked"
      >
        <Switch
          checkedChildren="بله"
          unCheckedChildren="خیر"
          data-testid={TEST_IDS.PROFILE.MOCK_EXAMS}
        />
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
        data-testid={TEST_IDS.ONBOARDING.SUBMIT("study")}
      >
        ذخیره و ادامه
      </Button>
    </Form>
  );
}
