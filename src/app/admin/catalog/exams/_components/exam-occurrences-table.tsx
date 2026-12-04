"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TEST_IDS } from "@/constants/test-ids";
import type { ExamOccurrence } from "@/modules/advising/domain/models";

const dateFormat = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "Asia/Tehran",
});

/** Budgeted exams: table at md+, cards on mobile. Same columns both ways. */
export function ExamOccurrencesTable(props: {
  occurrences: readonly ExamOccurrence[];
}): ReactNode {
  return (
    <ResponsiveTable<ExamOccurrence>
      testId={TEST_IDS.EXAM_ADMIN.OCCURRENCES_TABLE}
      rowKey="id"
      dataSource={props.occurrences}
      emptyText="آزمونی با بودجه ثبت نشده است."
      columns={[
        { title: "آزمون", dataIndex: "label", key: "label" },
        {
          title: "پایه / رشته",
          key: "scope",
          render: (_: unknown, exam: ExamOccurrence) =>
            `${exam.grade ?? "—"} / ${exam.field ?? "—"}`,
        },
        {
          title: "تاریخ",
          key: "date",
          render: (_: unknown, exam: ExamOccurrence) =>
            exam.examDate ? dateFormat.format(exam.examDate) : "—",
        },
        {
          title: "عملیات",
          key: "edit",
          render: (_: unknown, exam: ExamOccurrence) => (
            <Link
              href={`/admin/catalog/exams/${exam.id}`}
              className="inline-flex min-h-[44px] items-center text-brand-700 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
              data-testid={TEST_IDS.EXAM_ADMIN.OCCURRENCE_EDIT(exam.id)}
            >
              ویرایش بودجه و ضریب
            </Link>
          ),
        },
      ]}
    />
  );
}
