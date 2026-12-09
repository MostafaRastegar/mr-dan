"use client";

import { useEffect } from "react";
import { Form } from "antd";
import { useRouter } from "next/navigation";

import type { TicketDetailView } from "@/modules/advising/application/support-ticket";
import {
  useActionMutation,
  useFormAction,
  useServerFormErrors,
} from "@/utils/use-form-action";

import {
  replyTicketAction,
  setTicketStatusAction,
} from "../support.actions";
import { TicketDetailView as View } from "./ticket.view";

export {
  TicketDetailError,
  TicketDetailNotFound,
  TicketDetailUnavailable,
} from "./ticket.view";

export function TicketDetailWrapper({ data }: { data: TicketDetailView }) {
  const router = useRouter();
  const [form] = Form.useForm<{ content: string }>();
  const reply = useFormAction(replyTicketAction);
  const replyError = useServerFormErrors(reply.state, form);
  const transition = useActionMutation(setTicketStatusAction);

  useEffect(() => {
    if (reply.state?.ok !== true) return;
    form.resetFields();
    router.refresh();
  }, [reply.state, form, router]);

  useEffect(() => {
    if (transition.state?.ok !== true) return;
    router.refresh();
  }, [transition.state, router]);

  const transitionError =
    transition.state && !transition.state.ok
      ? transition.state.error.message
      : null;

  return (
    <View
      data={data}
      form={form}
      error={replyError}
      pending={reply.pending}
      transitionError={transitionError}
      transitionPending={transition.pending}
      onSubmit={(values) =>
        reply.submit({ id: data.ticket.id, content: values.content })
      }
      onStartReview={() =>
        transition.run({ id: data.ticket.id, to: "in_review" })
      }
      onClose={() => transition.run({ id: data.ticket.id, to: "closed" })}
    />
  );
}
