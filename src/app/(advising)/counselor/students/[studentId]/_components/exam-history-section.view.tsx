import type { ReactNode } from "react";
import { Collapse, Empty, Tag } from "antd";

import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TEST_IDS } from "@/constants/test-ids";
import { labelOf } from "@/modules/advising/domain/catalog";
import type { ExamErrorType, ExamTimeStatus } from "@/modules/advising/domain/models";
import type {
  SnapshotBlock,
  SnapshotExam,
  SnapshotExamRow,
} from "@/modules/advising/application/student-snapshot";

const dateFormat = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Tehran",
});

const TIME_LABEL: Record<ExamTimeStatus, string> = {
  low: "کم",
  ok: "مناسب",
  high: "زیاد",
};

const ERROR_LABEL: Record<ExamErrorType, string> = {
  conceptual: "مفهومی",
  calculation: "محاسباتی",
  carelessness: "بی‌دقتی",
};

function day(value: Date | null): string {
  return value ? dateFormat.format(value) : "بدون تاریخ";
}

function rowKey(row: SnapshotExamRow): string {
  return row.key;
}

interface Props {
  exams: SnapshotBlock<SnapshotExam[]>;
  labels: Record<string, string>;
}

export function ExamHistorySectionView(props: Props): ReactNode {
  const { exams, labels } = props;
  return (
    <div data-testid={TEST_IDS.SNAPSHOT.EXAMS}>
      {exams.status === "failed" ? (
        <div data-testid={TEST_IDS.SNAPSHOT.EXAMS_READ_FAILED}>
          <Empty description="خواندن کارنامه‌ها ممکن نشد. دوباره تلاش کنید." />
        </div>
      ) : exams.data.length === 0 ? (
        <div data-testid={TEST_IDS.SNAPSHOT.EXAMS_EMPTY}>
          <Empty description="هنوز کارنامه‌ای برای این دانش‌آموز ثبت نشده است." />
        </div>
      ) : (
        <Collapse
          size="small"
          defaultActiveKey={exams.data.map((exam) => exam.examId)}
          items={exams.data.map((exam) => ({
            key: exam.examId,
            label: (
              <span className="flex flex-wrap items-center gap-2">
                <Tag color="blue" dir="ltr">
                  تراز {exam.taraz}
                </Tag>
                <span className="font-medium">{exam.examLabel}</span>
                <span className="text-xs text-slate-500">{day(exam.examDate)}</span>
              </span>
            ),
            children: (
              <div data-testid={TEST_IDS.SNAPSHOT.EXAM_ITEM(exam.examId)}>
                {exam.note ? (
                  <p className="mb-3 rounded border border-slate-100 bg-slate-50 p-2 text-sm text-slate-600">
                    {exam.note}
                  </p>
                ) : null}
                <div data-testid={TEST_IDS.SNAPSHOT.EXAM_ROWS(exam.examId)}>
                  <ResponsiveTable<SnapshotExamRow>
                    rowKey="key"
                    dataSource={exam.rows}
                    emptyText="برای این آزمون درسی ثبت نشده است."
                    pagination={false}
                    columns={[
                      {
                        title: "درس",
                        key: "subject",
                        render: (_: unknown, row: SnapshotExamRow) => (
                          <span>
                            {labelOf(labels, row.subject)}
                            {row.volume === null ? null : (
                              <span className="text-xs text-slate-500"> · جلد {row.volume}</span>
                            )}
                          </span>
                        ),
                      },
                      {
                        title: "درصد",
                        dataIndex: "percent",
                        key: "percent",
                        render: (percent: number) => <span dir="ltr">{percent}٪</span>,
                      },
                      {
                        title: "غلط",
                        dataIndex: "wrongCount",
                        key: "wrong",
                        render: (value: number | null) => (
                          <span dir="ltr">{value ?? "—"}</span>
                        ),
                      },
                      {
                        title: "کل",
                        dataIndex: "totalCount",
                        key: "total",
                        render: (value: number | null) => (
                          <span dir="ltr">{value ?? "—"}</span>
                        ),
                      },
                      {
                        title: "نزده",
                        dataIndex: "blankCount",
                        key: "blank",
                        render: (value: number | null) => (
                          <span dir="ltr">{value ?? "—"}</span>
                        ),
                      },
                      {
                        title: "زمان",
                        dataIndex: "timeStatus",
                        key: "time",
                        render: (value: ExamTimeStatus) => TIME_LABEL[value],
                      },
                      {
                        title: "نوع خطا",
                        dataIndex: "errorType",
                        key: "error",
                        render: (value: ExamErrorType | null) =>
                          value ? ERROR_LABEL[value] : "—",
                      },
                      {
                        title: "فصل‌های ضعیف",
                        key: "weak",
                        render: (_: unknown, row: SnapshotExamRow) =>
                          row.weakChapters.length === 0 ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <span className="flex flex-wrap gap-1">
                              {row.weakChapters.map((chapter) => (
                                <Tag
                                  key={chapter.id}
                                  data-testid={TEST_IDS.SNAPSHOT.WEAK_CHIP(
                                    `${rowKey(row)}-${chapter.id}`,
                                  )}
                                >
                                  {chapter.title}
                                </Tag>
                              ))}
                            </span>
                          ),
                      },
                    ]}
                  />
                </div>
              </div>
            ),
          }))}
        />
      )}
    </div>
  );
}
