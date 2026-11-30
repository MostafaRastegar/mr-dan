import type { ReactNode } from "react";
import { Empty } from "antd";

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
      <div data-testid={TEST_IDS.EXAM_ADMIN.READ_FAILED}>
        <h1 className="mb-4 text-2xl font-bold">ویرایش آزمون</h1>
        <Empty description="خواندن اطلاعات آزمون ممکن نشد. دوباره تلاش کنید." />
      </div>
    );
  }

  const { exam, budgets, weights, subjects, options } = props.editor;

  return (
    <div className="flex flex-col gap-6" data-testid={TEST_IDS.EXAM_ADMIN.PAGE}>
      <div>
        <h1 className="text-2xl font-bold">{exam.label}</h1>
        <p className="mt-1 text-sm text-slate-600" data-testid={TEST_IDS.EXAM_ADMIN.META}>
          {exam.grade ?? "بدون پایه"} · {exam.field ?? "بدون رشته"} ·{" "}
          {exam.examDate ? dateFormat.format(exam.examDate) : "بدون تاریخ"}
        </p>
      </div>

      <ExamMetaEditor exam={exam} options={options} />
      <BudgetRowsEditor examId={exam.id} rows={budgets} subjects={subjects} />
      <WeightsEditor examId={exam.id} weights={weights} subjects={subjects} />

      <a className="text-sm text-teal-700 underline" href="/admin/catalog/exams">
        بازگشت به فهرست آزمون‌ها
      </a>
    </div>
  );
}
