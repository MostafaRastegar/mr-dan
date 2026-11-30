"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Form } from "antd";

import type {
  ExamBudgetRow,
  ExamBudgetRowInput,
  ExamSubjectOption,
} from "@/modules/advising/domain/models";
import {
  useFormAction,
  useServerFormErrors,
} from "@/utils/use-form-action";

import { saveExamBudgetAction } from "../exam-editor.actions";
import { BudgetRowsEditorView } from "./budget-rows-editor.view";

type RowValues = {
  subject?: string;
  volume?: number | null;
  kind?: ExamBudgetRowInput["kind"];
  topic?: string | null;
  pagesFrom?: number | null;
  pagesTo?: number | null;
  status?: ExamBudgetRowInput["status"];
};

export function toBudgetRows(rows: RowValues[] | undefined): ExamBudgetRowInput[] {
  return (rows ?? []).map((row) => ({
    subject: row.subject ?? "",
    volume: row.volume ?? null,
    kind: row.kind ?? "budget",
    topic: row.topic?.trim() ? row.topic.trim() : null,
    pagesFrom: row.pagesFrom ?? null,
    pagesTo: row.pagesTo ?? null,
    status: row.status ?? "needs_review",
  }));
}

export function BudgetRowsEditor(props: {
  examId: string;
  rows: ExamBudgetRow[];
  subjects: ExamSubjectOption[];
}) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { state, submit, pending } = useFormAction(saveExamBudgetAction);
  const formError = useServerFormErrors(state, form);

  useEffect(() => {
    if (!state?.ok) return;
    router.refresh();
  }, [state, router]);

  return (
    <BudgetRowsEditorView
      form={form}
      examId={props.examId}
      subjects={props.subjects}
      initialRows={props.rows}
      state={state}
      pending={pending}
      formError={formError}
      onSubmit={(values) =>
        submit({
          examId: props.examId,
          rows: JSON.stringify(toBudgetRows(values.rows)),
        })
      }
    />
  );
}
