import type { ReactNode } from "react";
import { Alert, Button, Card, Form, Input, type FormInstance } from "antd";
import Title from "antd/es/typography/Title";
import { FormSheet } from "@/app/_components/form-sheet";

import type { FormValues } from "@/utils/use-form-action";
import { formatClock } from "@/modules/advising/presentation/planning-format";
import { TEST_IDS } from "@/constants/test-ids";

interface FreeTimeFormViewProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  form: FormInstance;
  submit: (values: FormValues) => void;
  pending: boolean;
  formError: string | null;
  freeMinutes: number | null;
  suggestedMinutes: number;
  initialValues: Record<string, unknown>;
}

export function FreeTimeFormView(props: FreeTimeFormViewProps): ReactNode {
  const {
    open,
    onOpen,
    onClose,
    form,
    submit,
    pending,
    formError,
    freeMinutes,
    suggestedMinutes,
    initialValues,
  } = props;

  return (
    <Card className="rounded-2xl">
      <div className="mb-1 flex items-start justify-between gap-2">
        <Title level={5} className="!mb-0">
          وقت آزاد این روز
        </Title>
        <Button
          onClick={onOpen}
          data-testid={TEST_IDS.BUDGET.OPEN_FORM}
        >
          ثبت وقت آزاد
        </Button>
      </div>
      <p className="mb-2 text-sm text-slate-600" data-testid={TEST_IDS.BUDGET.SUGGESTION}>
        پیشنهاد این روز: {formatClock(suggestedMinutes)}
        {freeMinutes === null
          ? " — هنوز ثبت نشده است"
          : ` — مقدار فعلی: ${formatClock(freeMinutes)}`}
      </p>

      <FormSheet
        open={open}
        onClose={onClose}
        title="ثبت وقت آزاد"
        testId={TEST_IDS.BUDGET.FORM}
      >
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={submit}
          data-testid={TEST_IDS.BUDGET.FORM}
          initialValues={initialValues}
        >
          <Form.Item name="freeTime" label="وقت آزاد (ساعت:دقیقه)">
            <Input
              type="time"
              placeholder="مثلاً ۰۸:۳۰"
              dir="ltr"
              data-testid={TEST_IDS.FORM.INPUT("freeTime")}
            />
          </Form.Item>

          <p className="mb-4 text-xs text-slate-500">
            خالی بگذارید تا پیشنهاد همین روز ذخیره شود.
          </p>

          {formError ? (
            <Alert type="error" showIcon className="mb-4" message={formError} />
          ) : null}

          <Button
            type="primary"
            htmlType="submit"
            loading={pending}
            block
            data-testid={TEST_IDS.FORM.SUBMIT("budget-free-time")}
          >
            ذخیرهٔ وقت آزاد
          </Button>
        </Form>
      </FormSheet>
    </Card>
  );
}
