import type { ReactNode } from "react";
import { Alert, Empty } from "antd";
import Title from "antd/es/typography/Title";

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
    <section
      className="mb-6 space-y-3"
      data-testid={TEST_IDS.EXAM_ADMIN.OCCURRENCES}
    >
      <header className="space-y-1">
        <Title level={4} className="!mb-0">
          آزمون‌های دارای بودجه
        </Title>
        <p className="m-0 text-xs text-slate-500">
          بودجه و ضریب هر آزمون را از این فهرست ویرایش کنید. جدول قدیمی آزمون‌ها
          در پایین صفحه دست‌نخورده است؛ انتخاب آزمون در ثبت تراز پروفایل از همان
          ردیف‌ها می‌آید.
        </p>
      </header>

      {readFailed ? (
        <div data-testid={TEST_IDS.EXAM_ADMIN.OCCURRENCE_READ_FAILED}>
          <Alert
            type="error"
            showIcon
            role="alert"
            message="خواندن آزمون‌های دارای بودجه ممکن نشد."
          />
        </div>
      ) : occurrences.length === 0 ? (
        <div data-testid={TEST_IDS.EXAM_ADMIN.OCCURRENCE_EMPTY}>
          <Empty description="آزمونی با بودجه ثبت نشده است." />
        </div>
      ) : (
        <ExamOccurrencesTable occurrences={occurrences} />
      )}
    </section>
  );
}
