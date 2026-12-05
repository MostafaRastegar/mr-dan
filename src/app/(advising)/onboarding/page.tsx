import { redirect } from "next/navigation";

import { getContainer } from "@/server/container";
import { requireSessionUser } from "@/server/advising-guards";

import { OnboardingWrapper } from "./onboarding.vm";

export const metadata = { title: "تکمیل پروفایل — mr-dan" };

export default async function OnboardingPage() {
  const { user } = await requireSessionUser();
  const actor = { id: user.id, role: user.role };
  const container = getContainer();
  const status = await container.advising.onboarding.execute({ actor });
  if (user.role !== "student" || status.onboardedAt !== null) {
    redirect("/dashboard");
  }
  const [profile, catalog] = await Promise.all([
    container.advising.getProfile.execute({ userId: user.id }),
    container.advising.catalogOptions.execute(),
  ]);
  if (!profile) redirect("/login");

  return (
    <OnboardingWrapper
      status={status}
      profile={profile}
      fieldOptions={catalog.fields.map((row) => row.label)}
      gradeOptions={catalog.grades.map((row) => row.label)}
    />
  );
}
