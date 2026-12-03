import { Alert, Button, Form, Input } from "antd";
import type { FormInstance } from "antd";
import type { ReactNode } from "react";

import { REVIEW_REQUEST_MESSAGE_MAX } from "@/modules/advising/domain/models";
import { TEST_IDS } from "@/constants/test-ids";

interface ReviewRequestFormViewProps {
  form: FormInstance<{ message: string }>;
  pending: boolean;
  error: string | null;
  success: boolean;
  onSubmit: (values: { message: string }) => void;
}

export function ReviewRequestFormView(
  props: ReviewRequestFormViewProps,
): ReactNode {
  const { form, pending, error, success, onSubmit } = props;
  return (
    <section
      aria-label="درخواست بازبینی برنامه"
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <h2 className="m-0 text-lg font-semibold">درخواست بازبینی برنامه</h2>
      <p className="m-0 mt-1 text-sm text-slate-600">
        بگویید کدام بخش برنامه را بازبینی کنیم؛ مشاور پاسخ را همین‌جا می‌نویسد.
      </p>

      <Form
        form={form}
        layout="vertical"
        className="mt-3"
        onFinish={onSubmit}
        data-testid={TEST_IDS.REVIEW_REQUESTS.FORM}
      >
        <Form.Item
          name="message"
          label="توضیح درخواست"
          rules={[
            { required: true, message: "توضیح درخواست بازبینی الزامی است" },
            {
              max: REVIEW_REQUEST_MESSAGE_MAX,
              message: `توضیح نباید بیشتر از ${REVIEW_REQUEST_MESSAGE_MAX} نویسه باشد`,
            },
          ]}
        >
          <Input.TextArea
            rows={3}
            maxLength={REVIEW_REQUEST_MESSAGE_MAX}
            showCount
            data-testid={TEST_IDS.REVIEW_REQUESTS.MESSAGE}
          />
        </Form.Item>
        {error ? (
          <p
            role="alert"
            data-testid={TEST_IDS.REVIEW_REQUESTS.ERROR}
            className="m-0 mb-3 text-sm text-red-600"
          >
            {error}
          </p>
        ) : null}
        {success ? (
          <div
            data-testid={TEST_IDS.REVIEW_REQUESTS.SUCCESS}
            className="mb-3"
          >
            <Alert
              type="success"
              showIcon
              message="درخواست ثبت شد و در صف مشاور قرار گرفت."
            />
          </div>
        ) : null}
        <Button
          type="primary"
          htmlType="submit"
          loading={pending}
          data-testid={TEST_IDS.REVIEW_REQUESTS.SUBMIT}
        >
          ارسال درخواست
        </Button>
      </Form>
    </section>
  );
}
