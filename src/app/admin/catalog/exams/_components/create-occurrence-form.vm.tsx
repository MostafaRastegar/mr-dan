"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Form } from "antd";

import type { ExamFormOptions } from "@/modules/advising/domain/models";
import {
  useFormAction,
  useServerFormErrors,
} from "@/utils/use-form-action";

import { createExamOccurrenceAction } from "../exams.actions";
import { CreateOccurrenceFormView } from "./create-occurrence-form.view";

export type OccurrenceFormValues = {
  publisher?: string;
  label?: string;
  grade?: string;
  field?: string;
  examDate?: string;
  volume?: number | null;
};

export function CreateOccurrenceForm(props: {
  options: ExamFormOptions | null;
}) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { state, submit, pending } = useFormAction(createExamOccurrenceAction);
  const formError = useServerFormErrors(state, form);

  useEffect(() => {
    if (!state?.ok) return;
    router.push(`/admin/catalog/exams/${state.data.examId}`);
  }, [state, router]);

  return (
    <CreateOccurrenceFormView
      form={form}
      options={props.options}
      state={state}
      pending={pending}
      formError={formError}
      onSubmit={(values) => submit({ ...values })}
    />
  );
}
