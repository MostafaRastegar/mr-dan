import type { ReactNode } from "react";
import { Alert, Button, Form, Select, type FormInstance } from "antd";

import { GOAL_LABELS, GOAL_TYPES } from "@/modules/advising/domain/models";
import { TEST_IDS } from "@/constants/test-ids";
import type { ActionState } from "@/utils/app-error";
import type { FormValues } from "@/utils/use-form-action";

interface GoalStepViewProps {
  form: FormInstance;
  state: ActionState<{ saved: true }> | null;
  submit: (values: FormValues) => void;
  pending: boolean;
  formError: string | null;
  initialValues: Record<string, unknown>;
}

export function GoalStepView(props: GoalStepViewProps): ReactNode {
  const { form, state, submit, pending, formError, initialValues } = props;

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      onFinish={submit}
      initialValues={initialValues}
      data-testid={TEST_IDS.ONBOARDING.STEP("goal")}
    >
      <p className="mb-4 mt-0 text-sm text-slate-600">
        هدف تحصیلی‌ات را انتخاب کن تا مشاور و دستیار هوشمند مسیر درست را پیشنهاد
        بدهند.
      </p>

      <Form.Item
        name="goalType"
        label="هدف تحصیلی"
        rules={[{ required: true, message: "هدف تحصیلی را انتخاب کنید" }]}
      >
        <Select
          placeholder="انتخاب هدف"
          options={GOAL_TYPES.map((value) => ({
            value,
            label: GOAL_LABELS[value],
          }))}
          data-testid={TEST_IDS.FORM.SELECT("goalType")}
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
        data-testid={TEST_IDS.ONBOARDING.SUBMIT("goal")}
      >
        ذخیره و ادامه
      </Button>
    </Form>
  );
}
