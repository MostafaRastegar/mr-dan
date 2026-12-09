import { Alert, Button, Card, Empty, Form, Input, Tag } from "antd";
import type { FormInstance } from "antd";
import Title from "antd/es/typography/Title";
import Link from "next/link";
import type { ReactNode } from "react";

import type { TicketDetailView as Detail } from "@/modules/advising/application/support-ticket";
import {
  SUPPORT_TICKET_CONTENT_MAX,
  SUPPORT_TICKET_STATUS_LABELS,
} from "@/modules/advising/domain/models";
import {
  ROLE_LABEL,
  TICKET_STATUS_COLOR,
} from "@/modules/advising/presentation/ticket-format";
import { TicketThread } from "@/app/_components/ticket-thread.vm";
import { TEST_IDS } from "@/constants/test-ids";

export function TicketDetailUnavailable(): ReactNode {
  return (
    <p role="status" className="text-sm text-slate-700">
      بخش پشتیبانی در حال آماده‌سازی است.
    </p>
  );
}

export function TicketDetailNotFound(): ReactNode {
  return (
    <Card className="rounded-2xl">
      <div data-testid={TEST_IDS.SUPPORT_TICKET.NOT_FOUND}>
        <Empty description="این تیکت پیدا نشد" />
      </div>
    </Card>
  );
}

export function TicketDetailError(): ReactNode {
  return (
    <Alert
      type="error"
      showIcon
      data-testid={TEST_IDS.SUPPORT_TICKET.READ_FAILED}
      message="خواندن تیکت ناموفق بود. صفحه را دوباره باز کنید."
    />
  );
}

export function TicketDetailView(props: {
  data: Detail;
  form: FormInstance<{ content: string }>;
  error: string | null;
  pending: boolean;
  transitionError: string | null;
  transitionPending: boolean;
  onSubmit: (values: { content: string }) => void;
  onStartReview: () => void;
  onClose: () => void;
}): ReactNode {
  const { ticket, messages, canReply } = props.data;
  const canStartReview =
    ticket.status === "open" || ticket.status === "answered";
  const canClose = ticket.status !== "closed";

  return (
    <div
      className="flex flex-col gap-4 md:gap-6"
      data-testid={TEST_IDS.SUPPORT_TICKET.DETAIL}
    >
      <div>
        <Link href="/admin/support" className="text-sm text-brand-800 underline">
          بازگشت به تیکت‌ها
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Title level={3} className="!mb-0">
            {ticket.title}
          </Title>
          <Tag color={TICKET_STATUS_COLOR[ticket.status]} className="m-0">
            {SUPPORT_TICKET_STATUS_LABELS[ticket.status]}
          </Tag>
          <span className="text-sm text-slate-600">
            {ticket.categoryLabel} · {ticket.authorName} ·{" "}
            {ROLE_LABEL[ticket.authorRole]}
          </span>
        </div>
      </div>

      {canStartReview || canClose ? (
        <div className="flex flex-wrap items-center gap-2">
          {canStartReview ? (
            <Button
              onClick={props.onStartReview}
              loading={props.transitionPending}
              data-testid={TEST_IDS.SUPPORT_TICKET.START_REVIEW}
            >
              شروع بررسی
            </Button>
          ) : null}
          {canClose ? (
            <Button
              danger
              onClick={props.onClose}
              loading={props.transitionPending}
              data-testid={TEST_IDS.SUPPORT_TICKET.CLOSE}
            >
              بستن تیکت
            </Button>
          ) : null}
          {props.transitionError ? (
            <span role="alert" className="text-sm text-red-600">
              {props.transitionError}
            </span>
          ) : null}
        </div>
      ) : null}

      <TicketThread messages={messages} />

      <Card className="rounded-2xl">
        {canReply ? (
          <Form
            form={props.form}
            layout="vertical"
            requiredMark={false}
            onFinish={props.onSubmit}
            data-testid={TEST_IDS.SUPPORT_TICKET.REPLY_FORM}
          >
            <Form.Item
              name="content"
              label="پاسخ پشتیبانی"
              rules={[{ required: true, message: "متن پیام الزامی است" }]}
            >
              <Input.TextArea
                rows={3}
                maxLength={SUPPORT_TICKET_CONTENT_MAX}
                showCount
                data-testid={TEST_IDS.SUPPORT_TICKET.REPLY_CONTENT}
              />
            </Form.Item>
            {props.error ? (
              <Alert
                role="alert"
                type="error"
                showIcon
                message={props.error}
                className="mb-4"
              />
            ) : null}
            <Button
              type="primary"
              htmlType="submit"
              loading={props.pending}
              data-testid={TEST_IDS.SUPPORT_TICKET.REPLY_SUBMIT}
            >
              ارسال پاسخ
            </Button>
          </Form>
        ) : (
          <p
            role="status"
            data-testid={TEST_IDS.SUPPORT_TICKET.CLOSED_NOTICE}
            className="m-0 text-sm text-slate-600"
          >
            این تیکت بسته شده است و پاسخ جدید نمی‌پذیرد.
          </p>
        )}
      </Card>
    </div>
  );
}
