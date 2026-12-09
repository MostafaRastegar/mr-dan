import { Alert, Button, Form, Input, Select } from "antd";
import type { FormInstance } from "antd";
import type { ReactNode } from "react";

import {
  SUPPORT_TICKET_CONTENT_MAX,
  SUPPORT_TICKET_TITLE_MAX,
  SUPPORT_TICKET_TITLE_MIN,
} from "@/modules/advising/domain/models";
import type { TicketCategory } from "@/modules/advising/domain/ports";
import { FormSheet } from "@/app/_components/form-sheet";
import { TEST_IDS } from "@/constants/test-ids";

export function NewTicketSheetView({
  open,
  onClose,
  form,
  categories,
  error,
  pending,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  form: FormInstance<{ categoryId: string; title: string; content: string }>;
  categories: TicketCategory[];
  error: string | null;
  pending: boolean;
  onSubmit: (values: { categoryId: string; title: string; content: string }) => void;
}): ReactNode {
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title="تیکت جدید"
      testId={TEST_IDS.SUPPORT_TICKET.NEW_FORM}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={onSubmit}
      >
        <Form.Item
          name="categoryId"
          label="موضوع پشتیبانی"
          rules={[{ required: true, message: "موضوع پشتیبانی را انتخاب کنید" }]}
        >
          <Select
            placeholder="یک موضوع انتخاب کنید"
            options={categories.map((row) => ({ value: row.id, label: row.label }))}
            data-testid={TEST_IDS.SUPPORT_TICKET.NEW_CATEGORY}
          />
        </Form.Item>
        <Form.Item
          name="title"
          label="عنوان"
          rules={[
            { required: true, message: "عنوان تیکت الزامی است" },
            {
              min: SUPPORT_TICKET_TITLE_MIN,
              message: `عنوان باید حداقل ${SUPPORT_TICKET_TITLE_MIN} نویسه باشد`,
            },
            {
              max: SUPPORT_TICKET_TITLE_MAX,
              message: `عنوان نباید بیشتر از ${SUPPORT_TICKET_TITLE_MAX} نویسه باشد`,
            },
          ]}
        >
          <Input
            maxLength={SUPPORT_TICKET_TITLE_MAX}
            data-testid={TEST_IDS.SUPPORT_TICKET.NEW_TITLE}
          />
        </Form.Item>
        <Form.Item
          name="content"
          label="متن پیام"
          rules={[{ required: true, message: "متن پیام الزامی است" }]}
        >
          <Input.TextArea
            rows={4}
            maxLength={SUPPORT_TICKET_CONTENT_MAX}
            showCount
            data-testid={TEST_IDS.SUPPORT_TICKET.NEW_CONTENT}
          />
        </Form.Item>
        {error ? (
          <Alert
            role="alert"
            type="error"
            showIcon
            message={error}
            className="mb-4"
          />
        ) : null}
        <Button
          type="primary"
          htmlType="submit"
          loading={pending}
          block
          data-testid={TEST_IDS.SUPPORT_TICKET.NEW_SUBMIT}
        >
          ثبت تیکت
        </Button>
      </Form>
    </FormSheet>
  );
}
