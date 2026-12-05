/**
 * Onboarding progress read model (UI-mock read path).
 *
 * The nag/redirect condition reads only the stored flag (`onboardedAt`);
 * the «X از ۴» progress is derived from the stored profile fields. No write
 * path lives here yet — the flag-setting helper lands in Stage Backend.
 */

import type { ProfileView } from "../domain/models";
import type { Actor } from "./planning-access";
import type { GetProfileUseCase } from "./profile";

export const ONBOARDING_SECTIONS = [
  { key: "goal", label: "هدف تحصیلی" },
  { key: "school", label: "مدرسه و پایه" },
  { key: "study", label: "نوع مدرسه و آزمون" },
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
  /** First incomplete section as a 1-based step number, or null when all done. */
  nextStep: 1 | 2 | 3 | 4 | null;
  /** Stored flag — the only condition for nag/redirect. */
  onboardedAt: string | null;
}

export interface OnboardingStatusReader {
  execute(input: { actor: Actor }): Promise<OnboardingStatus>;
}

function sectionDone(key: OnboardingSectionKey, profile: ProfileView): boolean {
  if (key === "goal") return profile.goalType !== null;
  if (key === "school") {
    return profile.grade !== null && profile.fieldOfStudy !== null;
  }
  if (key === "study") {
    return profile.schoolMode !== null && profile.takesMockExams !== null;
  }
  return profile.sleepMinutes !== null && profile.wakeMinutes !== null;
}

export function computeOnboardingStatus(
  profile: ProfileView,
  onboardedAt: string | null,
): OnboardingStatus {
  const sections: OnboardingSection[] = ONBOARDING_SECTIONS.map((section) => ({
    key: section.key,
    label: section.label,
    done: sectionDone(section.key, profile),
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

/** Real read path: derives progress from the existing profile read only. */
export class GetOnboardingStatusUseCase implements OnboardingStatusReader {
  constructor(private readonly profile: Pick<GetProfileUseCase, "execute">) {}

  async execute({ actor }: { actor: Actor }): Promise<OnboardingStatus> {
    if (actor.role !== "student") {
      return { sections: [], doneCount: 0, nextStep: null, onboardedAt: null };
    }
    const profile = await this.profile.execute({ userId: actor.id });
    if (!profile) {
      return { sections: [], doneCount: 0, nextStep: null, onboardedAt: null };
    }
    return computeOnboardingStatus(profile, profile.onboardedAt ?? null);
  }
}
