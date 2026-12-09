import { Alert, Button, Card, Empty, Form, Input, Select, Tag } from "antd";
import type { FormInstance } from "antd";
import Title from "antd/es/typography/Title";
import Link from "next/link";
import type { ReactNode } from "react";

import type { TicketDetailView as Detail } from "@/modules/advising/application/support-ticket";
import {
  SUPPORT_TICKET_CONTENT_MAX,
  SUPPORT_TICKET_STATUS_LABELS,
  type AdminCounselorOption,
} from "@/modules/advising/domain/models";
import {
  ROLE_LABEL,
  TICKET_ASSIGN_LABELS,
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
  counselors: AdminCounselorOption[];
  form: FormInstance<{ content: string }>;
  error: string | null;
  pending: boolean;
  assignForm: FormInstance<{ counselorId?: string }>;
  assignError: string | null;
  assignPending: boolean;
  assignAuthorPending: boolean;
  assignAuthorError: string | null;
  unassignPending: boolean;
  unassignError: string | null;
  transitionError: string | null;
  transitionPending: boolean;
  onSubmit: (values: { content: string }) => void;
  onAssign: (counselorId: string) => void;
  onAssignFormSubmit: (values: { counselorId?: string }) => void;
  onUnassign: () => void;
  onStartReview: () => void;
  onClose: () => void;
}): ReactNode {
  const { ticket, messages, canReply } = props.data;
  const canStartReview =
    ticket.status === "open" || ticket.status === "answered";
  const canClose = ticket.status !== "closed";
  const canAssign = ticket.status !== "closed";
  const authorCounselorId = ticket.authorCounselorId;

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

      {canAssign ? (
        <Card className="rounded-2xl">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-600">
                {TICKET_ASSIGN_LABELS.authorCounselor}:
              </span>
              <span className="font-medium">
                {ticket.authorCounselorName ?? TICKET_ASSIGN_LABELS.noCounselor}
              </span>
              {authorCounselorId ? (
                <Button
                  size="small"
                  htmlType="button"
                  onClick={() => props.onAssign(authorCounselorId)}
                  loading={props.assignAuthorPending}
                  data-testid={TEST_IDS.SUPPORT_TICKET.ASSIGN_AUTHOR}
                >
                  {TICKET_ASSIGN_LABELS.assignToAuthor}
                </Button>
              ) : null}
              {props.assignAuthorError ? (
                <span role="alert" className="text-sm text-red-600">
                  {props.assignAuthorError}
                </span>
              ) : null}
            </div>

            <Form
              form={props.assignForm}
              layout="inline"
              requiredMark={false}
              onFinish={props.onAssignFormSubmit}
              className="flex flex-wrap items-end gap-2"
            >
              <Form.Item
                name="counselorId"
                label={TICKET_ASSIGN_LABELS.assignToOther}
                rules={[{ required: true, message: "مشاور را انتخاب کنید" }]}
                className="!mb-0 min-w-56"
              >
                <Select
                  options={props.counselors.map((row) => ({
                    value: row.id,
                    label: row.fullName,
                  }))}
                  notFoundContent={TICKET_ASSIGN_LABELS.noCounselors}
                  data-testid={TEST_IDS.SUPPORT_TICKET.ASSIGN_SELECT}
                />
              </Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                loading={props.assignPending}
                data-testid={TEST_IDS.SUPPORT_TICKET.ASSIGN_SUBMIT}
              >
                {TICKET_ASSIGN_LABELS.assign}
              </Button>
            </Form>
            {props.assignError ? (
              <Alert role="alert" type="error" showIcon message={props.assignError} />
            ) : null}

            {ticket.assignedCounselorName ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-slate-600">
                  {TICKET_ASSIGN_LABELS.assignedTo}:
                </span>
                <span className="font-medium">
                  {ticket.assignedCounselorName}
                </span>
                <Button
                  size="small"
                  danger
                  onClick={props.onUnassign}
                  loading={props.unassignPending}
                  data-testid={TEST_IDS.SUPPORT_TICKET.UNASSIGN}
                >
                  {TICKET_ASSIGN_LABELS.unassign}
                </Button>
              </div>
            ) : null}
            {props.unassignError ? (
              <span role="alert" className="text-sm text-red-600">
                {props.unassignError}
              </span>
            ) : null}
          </div>
        </Card>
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
