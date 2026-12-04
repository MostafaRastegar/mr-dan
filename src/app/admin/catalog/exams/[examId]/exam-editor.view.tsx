import type { ReactNode } from "react";
import { Empty } from "antd";
import Title from "antd/es/typography/Title";

import { TEST_IDS } from "@/constants/test-ids";
import type { ExamEditor } from "@/modules/advising/domain/models";

import { BudgetRowsEditor } from "./_components/budget-rows-editor.vm";
import { ExamMetaEditor } from "./_components/exam-meta-editor.vm";
import { WeightsEditor } from "./_components/weights-editor.vm";

const dateFormat = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "Asia/Tehran",
});

export function ExamEditorView(props: {
  editor: ExamEditor | null;
  readFailed: boolean;
}): ReactNode {
  if (props.readFailed || !props.editor) {
    return (
      <div className="space-y-4" data-testid={TEST_IDS.EXAM_ADMIN.READ_FAILED}>
        <Title level={3} className="!mb-0">
          ویرایش آزمون
        </Title>
        <Empty description="خواندن اطلاعات آزمون ممکن نشد. دوباره تلاش کنید." />
      </div>
    );
  }

  const { exam, budgets, weights, subjects, options } = props.editor;

  return (
    <div className="flex flex-col gap-6" data-testid={TEST_IDS.EXAM_ADMIN.PAGE}>
      <div className="space-y-1">
        <Title level={3} className="!mb-0">
          {exam.label}
        </Title>
        <p className="m-0 text-sm text-slate-600" data-testid={TEST_IDS.EXAM_ADMIN.META}>
          {exam.grade ?? "بدون پایه"} · {exam.field ?? "بدون رشته"} ·{" "}
          {exam.examDate ? dateFormat.format(exam.examDate) : "بدون تاریخ"}
        </p>
      </div>

      <ExamMetaEditor exam={exam} options={options} />
      <BudgetRowsEditor examId={exam.id} rows={budgets} subjects={subjects} />
      <WeightsEditor examId={exam.id} weights={weights} subjects={subjects} />

      <a className="text-sm text-brand-700 underline" href="/admin/catalog/exams">
        بازگشت به فهرست آزمون‌ها
      </a>
    </div>
  );
}
