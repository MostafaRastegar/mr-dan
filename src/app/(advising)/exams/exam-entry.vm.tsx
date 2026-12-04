"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Form } from "antd";

import { useIsMobile } from "@/app/_components/use-mobile";
import type {
  ExamEntrySelection,
  ExamEntryView,
  ExamErrorType,
  ExamResultSummary,
  ExamSubjectResultRow,
  ExamTimeStatus,
} from "@/modules/advising/domain/models";
import {
  useFormAction,
  useServerFormErrors,
} from "@/utils/use-form-action";

import { saveExamResultAction } from "./exams.actions";
import type { ExamEntryMode } from "./exam-entry.mode";
import { ExamEntryView as ExamEntryViewComponent } from "./exam-entry.view";

type RowValues = {
  subject?: string;
  volume?: number | null;
  percent?: number;
  wrongCount?: number | null;
  totalCount?: number | null;
  blankCount?: number | null;
  timeStatus?: ExamTimeStatus;
  errorType?: ExamErrorType | null;
  weakChapterIds?: string[];
};

type InitialRow = RowValues & { subject: string; volume: number | null };

function skeletonRows(selected: ExamEntrySelection): InitialRow[] {
  return selected.budgets.map((budget) => ({
    subject: budget.subject,
    volume: budget.volume,
    percent: 0,
    wrongCount: null,
    totalCount: null,
    blankCount: null,
    timeStatus: "ok",
    errorType: null,
    weakChapterIds: [],
  }));
}

function initialRows(selected: ExamEntrySelection): InitialRow[] {
  const existing = selected.existing?.rows ?? [];
  const rows: InitialRow[] = selected.budgets.map((budget) => {
    const match = existing.find(
      (row) => row.subject === budget.subject && row.volume === budget.volume,
    );
    return match
      ? { ...match, weakChapterIds: [...match.weakChapterIds] }
      : {
          subject: budget.subject,
          volume: budget.volume,
          percent: 0,
          wrongCount: null,
          totalCount: null,
          blankCount: null,
          timeStatus: "ok",
          errorType: null,
          weakChapterIds: [],
        };
  });

  for (const row of existing) {
    const seen = rows.some(
      (candidate) =>
        candidate.subject === row.subject && candidate.volume === row.volume,
    );
    if (!seen) rows.push({ ...row, weakChapterIds: [...row.weakChapterIds] });
  }
  return rows;
}

function toResultRows(
  values: RowValues[] | undefined,
  base: InitialRow[],
): ExamSubjectResultRow[] {
  return (values ?? []).map((row, index) => ({
    subject: base[index]?.subject ?? "",
    volume: base[index]?.volume ?? null,
    percent: row.percent ?? 0,
    wrongCount: row.wrongCount ?? null,
    totalCount: row.totalCount ?? null,
    blankCount: row.blankCount ?? null,
    timeStatus: row.timeStatus ?? "ok",
    errorType: row.errorType ?? null,
    weakChapterIds: row.weakChapterIds ?? [],
  }));
}

export function ExamEntryWrapper(props: {
  view: ExamEntryView | null;
  results: readonly ExamResultSummary[];
  mode: ExamEntryMode;
  readFailed: boolean;
  selectedExamId: string;
  filterQuery: string;
  filterStatus: string;
}) {
  const [form] = Form.useForm();
  const mobile = useIsMobile();
  const router = useRouter();
  const { state, submit, pending } = useFormAction(saveExamResultAction);
  const formError = useServerFormErrors(state, form);
  const [saved, setSaved] = useState(false);
  const [filterQuery, setFilterQuery] = useState(props.filterQuery);
  const [filterStatus, setFilterStatus] = useState(props.filterStatus);
  const typingRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The URL is the only filter state; back/forward re-syncs the controls.
  useEffect(() => {
    setFilterQuery(props.filterQuery);
    setFilterStatus(props.filterStatus);
  }, [props.filterQuery, props.filterStatus]);

  // Typing commits after a short debounce with `replace` (no history spam per
  // key); select changes push immediately.
  const pushResultsParam = (
    patch: { q?: string; status?: string },
    replace = false,
  ) => {
    const search = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value) search.set(key, value);
      else search.delete(key);
    }
    const query = search.toString();
    const href = query ? `/exams?${query}` : "/exams";
    if (replace) router.replace(href);
    else router.push(href);
  };

  useEffect(
    () => () => {
      if (typingRef.current) clearTimeout(typingRef.current);
    },
    [],
  );

  const selected = props.view?.selected ?? null;

  useEffect(() => {
    if (!state?.ok) return;
    setSaved(true);
    form.resetFields();
    router.replace("/exams");
    router.refresh();
  }, [state, form, router]);

  const baseRows = selected
    ? props.mode === "edit"
      ? initialRows(selected)
      : skeletonRows(selected)
    : [];

  const go = (href: string) => {
    setSaved(false);
    if (props.mode !== "closed") form.resetFields();
    router.push(href);
  };

  return (
    <ExamEntryViewComponent
      view={props.view}
      results={props.results}
      filterQuery={filterQuery}
      filterStatus={filterStatus}
      onFilterQueryChange={(value) => {
        setFilterQuery(value);
        if (typingRef.current) clearTimeout(typingRef.current);
        typingRef.current = setTimeout(
          () => pushResultsParam({ q: value.trim() }, true),
          300,
        );
      }}
      onFilterStatusChange={(value) => {
        setFilterStatus(value);
        pushResultsParam({ status: value });
      }}
      mode={props.mode}
      mobile={mobile}
      saved={saved}
      readFailed={props.readFailed}
      selectedExamId={props.selectedExamId}
      form={form}
      state={state}
      pending={pending}
      formError={formError}
      initialValues={
        props.mode === "edit" && selected
          ? {
              taraz: selected.existing?.taraz ?? undefined,
              note: selected.existing?.note ?? undefined,
              rows: baseRows,
            }
          : { rows: baseRows }
      }
      onAdd={() => go("/exams?new=1")}
      onClose={() => go("/exams")}
      onSelectExam={(examId) =>
        go(examId ? `/exams?exam=${examId}` : "/exams?new=1")
      }
      onSubmit={(values) => {
        if (!selected) return;
        submit({
          examId: selected.exam.id,
          taraz: values.taraz,
          note: values.note ?? null,
          rows: JSON.stringify(toResultRows(values.rows, baseRows)),
        });
      }}
    />
  );
}
