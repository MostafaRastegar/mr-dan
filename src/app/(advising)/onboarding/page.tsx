import { redirect } from "next/navigation";
import { getContainer } from "@/server/container";
import { requireSessionUser } from "@/server/advising-guards";
import { dashboardHrefForRole } from "@/modules/advising/presentation/route-map";
import { OnboardingWrapper } from "./onboarding.vm";

export const metadata = { title: "تکمیل پروفایل — mr-dan" };
export default async function OnboardingPage() {
  const { user } = await requireSessionUser();
  const c = getContainer();
  const actor = { id: user.id, role: user.role };
  const status = await c.advising.onboarding.execute({ actor });
  // Student-only; an already-onboarded student never sees the wizard again.
  if (user.role !== "student") redirect(dashboardHrefForRole(user.role));
  if (status.onboardedAt !== null) redirect("/dashboard");
  const [profile, catalog, studyProfile, programRows, examResults, grades] = await Promise.all([
    c.advising.getProfile.execute({ userId: user.id }),
    c.advising.catalogOptions.execute(),
    c.advising.getStudyProfile.execute({ actor }),
    c.advising.listSchoolProgram.execute({ actor }),
    c.advising.examData.listExamResults.execute({ actor }),
    c.advising.examData.getSchoolGrades.execute({ actor }),
  ]);
  if (!profile) redirect("/login");
  return (
    <OnboardingWrapper
      status={status}
      profile={profile}
      examStatus={{ hasExams: examResults.length > 0, hasGrades: grades.rows.length > 0 }}
      fieldOptions={catalog.fields.map((r) => r.label)}
      gradeOptions={catalog.grades.map((r) => r.label)}
      needOptions={studyProfile.needs.map((r) => ({ id: r.id, label: r.label }))}
      examOptions={studyProfile.exams.map((r) => ({ id: r.id, label: r.label }))}
      subjects={catalog.subjects}
      subjectLabels={catalog.subjectLabels}
      programRows={programRows.map((r) => ({ id: r.id, dayOfWeek: r.dayOfWeek, subject: r.subject, hours: r.minutes / 60 }))}
    />
  );
}
