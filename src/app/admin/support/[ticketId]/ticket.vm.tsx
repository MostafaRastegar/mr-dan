"use client";

import { useEffect } from "react";
import { Form } from "antd";
import { useRouter } from "next/navigation";

import type { TicketDetailView } from "@/modules/advising/application/support-ticket";
import type { AdminCounselorOption } from "@/modules/advising/domain/models";
import {
  useActionMutation,
  useFormAction,
  useServerFormErrors,
} from "@/utils/use-form-action";

import {
  assignTicketAction,
  replyTicketAction,
  setTicketStatusAction,
} from "../support.actions";
import { TicketDetailView as View } from "./ticket.view";

export {
  TicketDetailError,
  TicketDetailNotFound,
  TicketDetailUnavailable,
} from "./ticket.view";

export function TicketDetailWrapper({
  data,
  counselors,
}: {
  data: TicketDetailView;
  counselors: AdminCounselorOption[];
}) {
  const router = useRouter();
  const [form] = Form.useForm<{ content: string }>();
  const [assignForm] = Form.useForm<{ counselorId?: string }>();
  const reply = useFormAction(replyTicketAction);
  const replyError = useServerFormErrors(reply.state, form);
  const assign = useFormAction(assignTicketAction);
  const assignError = useServerFormErrors(assign.state, assignForm);
  const oneClick = useActionMutation(assignTicketAction);
  const unassign = useActionMutation(assignTicketAction);
  const transition = useActionMutation(setTicketStatusAction);

  useEffect(() => {
    if (reply.state?.ok !== true) return;
    form.resetFields();
    router.refresh();
  }, [reply.state, form, router]);

  useEffect(() => {
    if (assign.state?.ok !== true) return;
    assignForm.resetFields();
    router.refresh();
  }, [assign.state, assignForm, router]);

  useEffect(() => {
    if (oneClick.state?.ok !== true) return;
    router.refresh();
  }, [oneClick.state, router]);

  useEffect(() => {
    if (unassign.state?.ok !== true) return;
    router.refresh();
  }, [unassign.state, router]);

  useEffect(() => {
    if (transition.state?.ok !== true) return;
    router.refresh();
  }, [transition.state, router]);

  const transitionError =
    transition.state && !transition.state.ok
      ? transition.state.error.message
      : null;
  const oneClickError =
    oneClick.state && !oneClick.state.ok ? oneClick.state.error.message : null;
  const unassignError =
    unassign.state && !unassign.state.ok ? unassign.state.error.message : null;

  return (
    <View
      data={data}
      counselors={counselors}
      form={form}
      error={replyError}
      pending={reply.pending}
      assignForm={assignForm}
      assignError={assignError}
      assignPending={assign.pending}
      assignAuthorPending={oneClick.pending}
      assignAuthorError={oneClickError}
      unassignPending={unassign.pending}
      unassignError={unassignError}
      transitionError={transitionError}
      transitionPending={transition.pending}
      onSubmit={(values) =>
        reply.submit({ id: data.ticket.id, content: values.content })
      }
      onAssign={(counselorId) =>
        oneClick.run({ id: data.ticket.id, counselorId })
      }
      onAssignFormSubmit={(values) =>
        assign.submit({ id: data.ticket.id, counselorId: values.counselorId })
      }
      onUnassign={() => unassign.run({ id: data.ticket.id })}
      onStartReview={() =>
        transition.run({ id: data.ticket.id, to: "in_review" })
      }
      onClose={() => transition.run({ id: data.ticket.id, to: "closed" })}
    />
  );
}
