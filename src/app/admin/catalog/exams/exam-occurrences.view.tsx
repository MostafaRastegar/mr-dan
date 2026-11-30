import type { ReactNode } from "react";

import { TEST_IDS } from "@/constants/test-ids";
import type { ExamOccurrence, Role } from "@/modules/advising/domain/models";
import { getContainer } from "@/server/container";

import { ExamOccurrencesTable } from "./_components/exam-occurrences-table";

/** F1: entry point from the legacy exam list to the per-occurrence budget editor. */
export async function ExamOccurrencesSection(props: {
  actor: { id: string; role: Role };
}): Promise<ReactNode> {
  const examData = getContainer().advising.examData;

  let occurrences: ExamOccurrence[] = [];
  let readFailed = false;
  try {
    occurrences = await examData.listExamOccurrences.execute({
      actor: props.actor,
    });
  } catch {
    readFailed = true;
  }

  return (
    <section className="mb-6" data-testid={TEST_IDS.EXAM_ADMIN.OCCURRENCES}>
      <h2 className="mb-1 text-lg font-semibold">آزمون‌های دارای بودجه</h2>
      <p className="mb-3 text-xs text-slate-500">
        بودجه و ضریب هر آزمون را از این فهرست ویرایش کنید. جدول قدیمی آزمون‌ها در
        پایین صفحه دست‌نخورده است؛ انتخاب آزمون در ثبت تراز پروفایل از همان ردیف‌ها
        می‌آید.
      </p>

      {readFailed ? (
        <p
          className="text-sm text-red-600"
          role="alert"
          data-testid={TEST_IDS.EXAM_ADMIN.OCCURRENCE_READ_FAILED}
        >
          خواندن آزمون‌های دارای بودجه ممکن نشد.
        </p>
      ) : occurrences.length === 0 ? (
        <p
          className="text-sm text-slate-600"
          data-testid={TEST_IDS.EXAM_ADMIN.OCCURRENCE_EMPTY}
        >
          آزمونی با بودجه ثبت نشده است.
        </p>
      ) : (
        <ExamOccurrencesTable occurrences={occurrences} />
      )}
    </section>
  );
}
