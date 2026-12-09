"use client";

import { useEffect } from "react";
import { Form } from "antd";
import { useRouter } from "next/navigation";

import type { TicketCategory } from "@/modules/advising/domain/ports";
import {
  useFormAction,
  useServerFormErrors,
} from "@/utils/use-form-action";

import { createTicketAction } from "../support.actions";
import { NewTicketSheetView } from "./new-ticket-sheet.view";

export type NewTicketValues = {
  categoryId: string;
  title: string;
  content: string;
};

export function NewTicketSheetWrapper({
  open,
  onClose,
  categories,
}: {
  open: boolean;
  onClose: () => void;
  categories: TicketCategory[];
}) {
  const router = useRouter();
  const [form] = Form.useForm<NewTicketValues>();
  const { state, submit, pending } = useFormAction(createTicketAction);
  const formError = useServerFormErrors(state, form);

  useEffect(() => {
    if (state?.ok !== true) return;
    form.resetFields();
    onClose();
    router.refresh();
  }, [state, form, onClose, router]);

  return (
    <NewTicketSheetView
      open={open}
      onClose={onClose}
      form={form}
      categories={categories}
      error={formError}
      pending={pending}
      onSubmit={submit}
    />
  );
}
