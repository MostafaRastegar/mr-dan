"use client";

import { useEffect } from "react";
import { Form } from "antd";
import { useRouter } from "next/navigation";

import type { TicketDetailView } from "@/modules/advising/application/support-ticket";
import {
  useFormAction,
  useServerFormErrors,
} from "@/utils/use-form-action";

import { replyTicketAction } from "../support.actions";
import { TicketDetailView as View } from "./ticket.view";

export {
  TicketDetailError,
  TicketDetailNotFound,
  TicketDetailUnavailable,
} from "./ticket.view";

export function TicketDetailWrapper({ data }: { data: TicketDetailView }) {
  const router = useRouter();
  const [form] = Form.useForm<{ content: string }>();
  const { state, submit, pending } = useFormAction(replyTicketAction);
  const error = useServerFormErrors(state, form);

  useEffect(() => {
    if (state?.ok !== true) return;
    form.resetFields();
    router.refresh();
  }, [state, form, router]);

  return (
    <View
      data={data}
      form={form}
      error={error}
      pending={pending}
      onSubmit={(values) =>
        submit({ id: data.ticket.id, content: values.content })
      }
    />
  );
}
