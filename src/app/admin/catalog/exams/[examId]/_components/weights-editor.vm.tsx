"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Form } from "antd";

import type { ExamSubjectOption, ExamWeight } from "@/modules/advising/domain/models";
import {
  useFormAction,
  useServerFormErrors,
} from "@/utils/use-form-action";

import { saveExamWeightsAction } from "../exam-editor.actions";
import { WeightsEditorView } from "./weights-editor.view";

type WeightValues = { subject?: string; weight?: number };

export function toWeights(rows: WeightValues[] | undefined): ExamWeight[] {
  return (rows ?? []).map((row) => ({
    subject: row.subject ?? "",
    weight: row.weight ?? 0,
  }));
}

export function WeightsEditor(props: {
  examId: string;
  weights: ExamWeight[];
  subjects: ExamSubjectOption[];
}) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { state, submit, pending } = useFormAction(saveExamWeightsAction);
  const formError = useServerFormErrors(state, form);

  useEffect(() => {
    if (!state?.ok) return;
    router.refresh();
  }, [state, router]);

  return (
    <WeightsEditorView
      form={form}
      examId={props.examId}
      subjects={props.subjects}
      initialWeights={props.weights}
      state={state}
      pending={pending}
      formError={formError}
      onSubmit={(values) =>
        submit({
          examId: props.examId,
          weights: JSON.stringify(toWeights(values.rows)),
        })
      }
    />
  );
}
