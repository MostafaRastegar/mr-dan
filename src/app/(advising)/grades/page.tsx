import { requireCapability } from "@/server/advising-guards";
import { getContainer } from "@/server/container";
import type { SchoolGradeView } from "@/modules/advising/domain/models";

import { GradesWrapper } from "./grades.vm";

export const metadata = { title: "نمرات ترمیم — mr-dan" };

export default async function GradesPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; status?: string }>;
}) {
  const { user } = await requireCapability("grade:read");
  const { subject, status: rawStatus } = await searchParams;
  const status = rawStatus === "pass" || rawStatus === "fail" ? rawStatus : undefined;
  const examData = getContainer().advising.examData;

  let view: SchoolGradeView | null = null;
  let readFailed = false;
  try {
    view = await examData.getSchoolGrades.execute({
      actor: { id: user.id, role: user.role },
      subject,
      status,
    });
  } catch {
    readFailed = true;
  }

  return (
    <GradesWrapper
      view={view}
      readFailed={readFailed}
      subjectFilter={subject ?? ""}
      statusFilter={status ?? ""}
    />
  );
}
