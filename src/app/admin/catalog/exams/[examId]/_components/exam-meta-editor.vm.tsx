"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Form } from "antd";

import type { ExamFormOptions, ExamOccurrence } from "@/modules/advising/domain/models";
import {
  useFormAction,
  useServerFormErrors,
} from "@/utils/use-form-action";

import { updateExamOccurrenceAction } from "../exam-editor.actions";
import { ExamMetaEditorView } from "./exam-meta-editor.view";

type MetaValues = {
  label?: string;
  publisher?: string;
  grade?: string;
  field?: string;
  examDate?: string;
  volume?: number | null;
};

/** Iran calendar date as `YYYY-MM-DD`; ISO UTC slicing would shift the day. */
export function toDateInput(value: Date | null): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

export function ExamMetaEditor(props: {
  exam: ExamOccurrence;
  options: ExamFormOptions;
}) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { state, submit, pending } = useFormAction(updateExamOccurrenceAction);
  const formError = useServerFormErrors(state, form);

  useEffect(() => {
    if (!state?.ok) return;
    router.refresh();
  }, [state, router]);

  return (
    <ExamMetaEditorView
      form={form}
      options={props.options}
      state={state}
      pending={pending}
      formError={formError}
      initialValues={{
        label: props.exam.label,
        publisher: props.exam.publisher ?? undefined,
        grade: props.exam.grade ?? undefined,
        field: props.exam.field ?? undefined,
        examDate: toDateInput(props.exam.examDate),
        volume: props.exam.volume,
      }}
      onSubmit={(values: MetaValues) =>
        submit({
          examId: props.exam.id,
          label: values.label ?? "",
          publisher: values.publisher ?? "",
          grade: values.grade ?? "",
          field: values.field ?? "",
          examDate: values.examDate ?? "",
          volume: values.volume ?? null,
        })
      }
    />
  );
}
