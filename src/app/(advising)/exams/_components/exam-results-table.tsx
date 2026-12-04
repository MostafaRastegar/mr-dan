import type { ReactNode } from "react";
import Link from "next/link";
import { Card, Empty } from "antd";

import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TEST_IDS } from "@/constants/test-ids";
import type { ExamResultSummary } from "@/modules/advising/domain/models";

const dateFormat = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Tehran",
});

function day(value: Date | null): string {
  return value ? dateFormat.format(value) : "—";
}

/** Saved karnames; the edit link reopens the same page with that exam picked.
 *  Table at md+, cards on mobile. */
export function ExamResultsTable(props: {
  results: readonly ExamResultSummary[];
  filter?: ReactNode;
}): ReactNode {
  return (
    <Card data-testid={TEST_IDS.EXAMS.RESULTS} className="rounded-2xl">
      <h2 className="mb-3 text-lg font-semibold text-ink">کارنامه‌های ثبت‌شده</h2>
      {props.filter}

      {props.results.length === 0 ? (
        <div data-testid={TEST_IDS.EXAMS.RESULTS_EMPTY}>
          <Empty description="هنوز کارنامه‌ای ثبت نشده است." />
        </div>
      ) : (
        <ResponsiveTable<ExamResultSummary>
          testId={TEST_IDS.EXAMS.RESULTS_TABLE}
          rowKey="examId"
          dataSource={props.results}
          emptyText="هنوز کارنامه‌ای ثبت نشده است."
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          columns={[
            {
              title: "آزمون",
              key: "exam",
              render: (_: unknown, row: ExamResultSummary) => (
                <div>
                  <p className="font-medium">{row.examLabel}</p>
                  <p className="text-xs text-slate-500">{day(row.examDate)}</p>
                </div>
              ),
            },
            {
              title: "تراز",
              dataIndex: "taraz",
              key: "taraz",
              render: (taraz: number) => <span dir="ltr">{taraz}</span>,
            },
            {
              title: "تعداد دروس",
              dataIndex: "subjectCount",
              key: "subjectCount",
              render: (count: number) => <span dir="ltr">{count}</span>,
            },
            {
              title: "آخرین ویرایش",
              key: "updatedAt",
              render: (_: unknown, row: ExamResultSummary) => (
                <span className="whitespace-nowrap">{day(row.updatedAt)}</span>
              ),
            },
            {
              title: "عملیات",
              key: "edit",
              render: (_: unknown, row: ExamResultSummary) => (
                <span data-testid={TEST_IDS.EXAMS.RESULT_ROW(row.examId)}>
                  <Link
                    className="inline-flex min-h-[44px] items-center text-sm text-brand-700 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                    href={`/exams?exam=${row.examId}&edit=1`}
                    data-testid={TEST_IDS.EXAMS.RESULT_EDIT(row.examId)}
                  >
                    ویرایش
                  </Link>
                </span>
              ),
            },
          ]}
        />
      )}
    </Card>
  );
}
