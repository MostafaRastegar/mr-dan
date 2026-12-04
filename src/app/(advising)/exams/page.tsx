import { requireCapability } from "@/server/advising-guards";
import { getContainer } from "@/server/container";
import type { ExamEntryView, ExamResultSummary } from "@/modules/advising/domain/models";

import { examEntryMode } from "./exam-entry.mode";
import { ExamEntryWrapper } from "./exam-entry.vm";

export const metadata = { title: "آزمون‌ها و کارنامه — mr-dan" };

export default async function ExamsPage(props: {
  searchParams: Promise<{ exam?: string; edit?: string; new?: string; q?: string; status?: string }>;
}) {
  const { user } = await requireCapability("exam:read");
  const query = await props.searchParams;
  const mode = examEntryMode(query);
  const examId = mode === "closed" ? null : (query.exam ?? null);
  const status = query.status === "withSubjects" || query.status === "totalsOnly" ? query.status : undefined;
  const examData = getContainer().advising.examData;
  const actor = { id: user.id, role: user.role };
  let view: ExamEntryView | null = null;
  let results: ExamResultSummary[] = [];
  let readFailed = false;
  try {
    view = await examData.getExamEntry.execute({ actor, examId });
    results = await examData.listExamResults.execute({ actor, q: query.q, status });
  } catch {
    readFailed = true;
  }

  return (
    <ExamEntryWrapper view={view} results={results} mode={mode} readFailed={readFailed}
      selectedExamId={examId ?? ""} filterQuery={query.q ?? ""} filterStatus={status ?? ""} />
  );
}
