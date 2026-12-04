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
  subjectFilter: string;
  statusFilter: string;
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
  const [subjectFilter, setSubjectFilter] = useState(props.subjectFilter);
  const [statusFilter, setStatusFilter] = useState(props.statusFilter);

  // The URL is the only filter state; back/forward re-syncs the controls.
  useEffect(() => {
    setSubjectFilter(props.subjectFilter);
    setStatusFilter(props.statusFilter);
  }, [props.subjectFilter, props.statusFilter]);

  // Filters are server-side; the URL is the only filter state.
  const pushFilter = (patch: { subject?: string; status?: string }) => {
    const search = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value) search.set(key, value);
      else search.delete(key);
    }
    const query = search.toString();
    router.push(query ? `/grades?${query}` : "/grades");
  };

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
      tableRows={props.view?.rows ?? []}
      subjectFilter={subjectFilter}
      statusFilter={statusFilter}
      onSubjectFilterChange={(value) => {
        setSubjectFilter(value);
        pushFilter({ subject: value });
      }}
      onStatusFilterChange={(value) => {
        setStatusFilter(value);
        pushFilter({ status: value });
      }}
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
