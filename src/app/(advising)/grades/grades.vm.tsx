"use client";

import { useEffect, useReducer, useState } from "react";
import { useRouter } from "next/navigation";
import { Form } from "antd";

import type { SchoolGradeRow, SchoolGradeView } from "@/modules/advising/domain/models";
import {
  useFormAction,
  useServerFormErrors,
} from "@/utils/use-form-action";

import { useIsMobile } from "@/app/_components/use-mobile";

import { saveSchoolGradeAction } from "./grades.actions";
import {
  GRADES_FORM_CLOSED,
  reduceGradesForm,
  type GradesFormAction,
} from "./grades-form-state";
import { GradesView } from "./grades.view";

export function GradesWrapper(props: {
  view: SchoolGradeView | null;
  readFailed: boolean;
}) {
  const [form] = Form.useForm();
  const mobile = useIsMobile();
  const router = useRouter();
  const { state, submit, pending } = useFormAction(saveSchoolGradeAction);
  const formError = useServerFormErrors(state, form);
  const [formState, dispatchForm] = useReducer(
    reduceGradesForm,
    GRADES_FORM_CLOSED,
  );
  const [saved, setSaved] = useState(false);

  const editingRow =
    formState.mode === "edit"
      ? (props.view?.rows.find((row) => row.id === formState.id) ?? null)
      : null;

  useEffect(() => {
    if (!state?.ok) return;
    setSaved(true);
    dispatchForm({ type: "saved" });
    form.resetFields();
    router.refresh();
  }, [state, form, router]);

  const act = (action: GradesFormAction) => {
    setSaved(false);
    if (formState.mode !== "closed") form.resetFields();
    dispatchForm(action);
  };

  return (
    <GradesView
      view={props.view}
      readFailed={props.readFailed}
      form={form}
      formMode={formState.mode}
      formKey={editingRow?.id ?? "create"}
      mobile={mobile}
      saved={saved}
      pending={pending}
      formError={formError}
      initialValues={
        editingRow
          ? {
              term: editingRow.term,
              subject: editingRow.subject,
              score: editingRow.score,
              maxScore: editingRow.maxScore,
            }
          : { maxScore: 20 }
      }
      onAdd={() => act({ type: "add" })}
      onClose={() => act({ type: "close" })}
      onCancelEdit={() => act({ type: "cancel" })}
      onEdit={(row: SchoolGradeRow) => act({ type: "edit", id: row.id })}
      onSubmit={(values) => submit(values)}
    />
  );
}
