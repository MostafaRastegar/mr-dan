import { requireCapability } from "@/server/advising-guards";
import { getContainer } from "@/server/container";
import type { SchoolGradeView } from "@/modules/advising/domain/models";

import { GradesWrapper } from "./grades.vm";

export const metadata = { title: "نمرات ترمیم — mr-dan" };

export default async function GradesPage() {
  const { user } = await requireCapability("grade:read");
  const examData = getContainer().advising.examData;

  let view: SchoolGradeView | null = null;
  let readFailed = false;
  try {
    view = await examData.getSchoolGrades.execute({
      actor: { id: user.id, role: user.role },
    });
  } catch {
    readFailed = true;
  }

  return <GradesWrapper view={view} readFailed={readFailed} />;
}
