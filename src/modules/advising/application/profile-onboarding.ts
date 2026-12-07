/**
 * Onboarding progress read model and the one-time flag write.
 *
 * Progress is derived from stored profile fields; the nag/redirect condition
 * reads ONLY the stored flag (`onboardedAt`). Completeness is exactly the four
 * wizard sections: school, study, program, sleep. Neither the physical profile,
 * the goal type (a normal profile field) nor exam/transcript data is part of it.
 */

import type { ProfileView } from "../domain/models";
import type {
  SchoolProgramRepositoryPort,
  UserRepositoryPort,
} from "../domain/ports";
import type { Actor } from "./planning-access";
import type { GetProfileUseCase } from "./profile";

export const ONBOARDING_SECTIONS = [
  { key: "school", label: "مدرسه و پایه" },
  { key: "study", label: "مشخصات تحصیلی" },
  { key: "program", label: "برنامهٔ هفتگی مدرسه" },
  { key: "sleep", label: "ساعت خواب" },
] as const;

export type OnboardingSectionKey = (typeof ONBOARDING_SECTIONS)[number]["key"];

export interface OnboardingSection {
  key: OnboardingSectionKey;
  label: string;
  done: boolean;
}

export interface OnboardingStatus {
  sections: OnboardingSection[];
  doneCount: number;
  nextStep: 1 | 2 | 3 | 4 | null;
  onboardedAt: string | null;
}

export interface OnboardingStatusReader {
  execute(input: { actor: Actor }): Promise<OnboardingStatus>;
}

function sectionDone(
  key: OnboardingSectionKey,
  profile: ProfileView,
  programRowCount: number,
): boolean {
  if (key === "school") {
    return profile.grade !== null && profile.fieldOfStudy !== null;
  }
  if (key === "study") {
    return (
      profile.schoolMode !== null &&
      profile.needId !== null &&
      profile.takesMockExams !== null
    );
  }
  if (key === "program") {
    return programRowCount > 0;
  }
  return profile.sleepMinutes !== null && profile.wakeMinutes !== null;
}

export function computeOnboardingStatus(
  profile: ProfileView,
  onboardedAt: string | null,
  programRowCount = 0,
): OnboardingStatus {
  const sections: OnboardingSection[] = ONBOARDING_SECTIONS.map((section) => ({
    key: section.key,
    label: section.label,
    done: sectionDone(section.key, profile, programRowCount),
  }));
  const doneCount = sections.filter((section) => section.done).length;
  const firstOpen = sections.findIndex((section) => !section.done);
  return {
    sections,
    doneCount,
    nextStep: firstOpen === -1 ? null : ((firstOpen + 1) as 1 | 2 | 3 | 4),
    onboardedAt,
  };
}

export class GetOnboardingStatusUseCase implements OnboardingStatusReader {
  constructor(
    private readonly profile: Pick<GetProfileUseCase, "execute">,
    private readonly program: SchoolProgramRepositoryPort,
  ) {}

  async execute({ actor }: { actor: Actor }): Promise<OnboardingStatus> {
    if (actor.role !== "student") {
      return { sections: [], doneCount: 0, nextStep: null, onboardedAt: null };
    }
    const profile = await this.profile.execute({ userId: actor.id });
    if (!profile) {
      return { sections: [], doneCount: 0, nextStep: null, onboardedAt: null };
    }
    const rows = await this.program.listByStudent(actor.id);
    return computeOnboardingStatus(
      profile,
      profile.onboardedAt ?? null,
      rows.length,
    );
  }
}

/**
 * Recomputes the four sections from stored fields and flips the flag once when
 * all are done. Idempotent: the port only writes while `onboardedAt` is null and
 * never clears an existing value.
 */
export async function completeOnboardingIfNeeded(input: {
  userId: string;
  users: UserRepositoryPort;
  program: SchoolProgramRepositoryPort;
}): Promise<void> {
  const profile = await input.users.findProfileById(input.userId);
  if (!profile || profile.onboardedAt) return;

  const rows = await input.program.listByStudent(input.userId);
  const status = computeOnboardingStatus(
    profile,
    profile.onboardedAt ?? null,
    rows.length,
  );
  if (status.doneCount === ONBOARDING_SECTIONS.length) {
    await input.users.markOnboardedOnce(input.userId);
  }
}

export function examsNudgeLinks(
  hasExamResults: boolean,
  hasSchoolGrades: boolean,
): Array<"exams" | "grades"> {
  const links: Array<"exams" | "grades"> = [];
  if (!hasExamResults) links.push("exams");
  if (!hasSchoolGrades) links.push("grades");
  return links;
}

export const examsNudgeVisible = (
  profileComplete: boolean,
  hasExams: boolean,
  hasGrades: boolean,
) => profileComplete && (!hasExams || !hasGrades);
