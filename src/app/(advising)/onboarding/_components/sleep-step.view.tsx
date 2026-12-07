import type { ReactNode } from "react";
import { Alert, Button, Form, Input, type FormInstance } from "antd";

import { TEST_IDS } from "@/constants/test-ids";
import type { ActionState } from "@/utils/app-error";
import type { FormValues } from "@/utils/use-form-action";

interface SleepStepViewProps {
  form: FormInstance;
  state: ActionState<unknown> | null;
  submit: (values: FormValues) => void;
  pending: boolean;
  formError: string | null;
  initialValues: Record<string, unknown>;
}

export function SleepStepView(props: SleepStepViewProps): ReactNode {
  const { form, state, submit, pending, formError, initialValues } = props;

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      onFinish={submit}
      initialValues={initialValues}
      data-testid={TEST_IDS.ONBOARDING.STEP("sleep")}
    >
      <Form.Item name="fullName" hidden>
        <Input />
      </Form.Item>
      <Form.Item name="email" hidden>
        <Input />
      </Form.Item>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="sleepTime"
          label="ساعت خواب"
          extra="فرمت HH:mm"
          rules={[{ required: true, message: "ساعت خواب را وارد کنید" }]}
        >
          <Input
            type="time"
            dir="ltr"
            data-testid={TEST_IDS.FORM.INPUT("sleepTime")}
          />
        </Form.Item>

        <Form.Item
          name="wakeTime"
          label="ساعت بیداری"
          extra="فرمت HH:mm"
          rules={[{ required: true, message: "ساعت بیداری را وارد کنید" }]}
        >
          <Input
            type="time"
            dir="ltr"
            data-testid={TEST_IDS.FORM.INPUT("wakeTime")}
          />
        </Form.Item>
      </div>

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
        data-testid={TEST_IDS.ONBOARDING.SUBMIT("sleep")}
      >
        ذخیره و پایان
      </Button>
    </Form>
  );
}
