/**
 * In-memory onboarding read model for the `UI_MOCK=1` branch (UI gate only).
 *
 * Default demo: 1 of 4 sections complete (goal), so `/onboarding` opens on step
 * 2 (school) and the nag surfaces render. `UI_MOCK_ONBOARDED=1` flips the stored
 * flag so the demo can show the no-nag state. `empty` demos 0/4 and `fail` demos
 * the route error state.
 */

import {
  ONBOARDING_SECTIONS,
  type OnboardingSection,
  type OnboardingStatus,
  type OnboardingStatusReader,
} from "@/modules/advising/application/profile-onboarding";
import type { Actor } from "@/modules/advising/application/planning-access";

export interface OnboardingMockOptions {
  empty?: boolean;
  fail?: boolean;
  onboarded?: boolean;
}

export class InMemoryOnboardingStatus implements OnboardingStatusReader {
  constructor(private readonly options: OnboardingMockOptions = {}) {}

  async execute(input: { actor: Actor }): Promise<OnboardingStatus> {
    if (this.options.fail) throw new Error("mock: onboarding read failed");
    if (input.actor.role !== "student") {
      return { sections: [], doneCount: 0, nextStep: null, onboardedAt: null };
    }
    if (this.options.onboarded) {
      return {
        sections: ONBOARDING_SECTIONS.map((section) => ({
          ...section,
          done: true,
        })),
        doneCount: 4,
        nextStep: null,
        onboardedAt: "2026-11-25T09:00:00.000Z",
      };
    }
    const sections: OnboardingSection[] = ONBOARDING_SECTIONS.map((section) => ({
      ...section,
      // `empty` = nothing done (0/4); default demo = only the goal section done.
      done: !this.options.empty && section.key === "goal",
    }));
    const doneCount = sections.filter((section) => section.done).length;
    const firstOpen = sections.findIndex((section) => !section.done);
    return {
      sections,
      doneCount,
      nextStep: firstOpen === -1 ? null : ((firstOpen + 1) as 1 | 2 | 3 | 4),
      onboardedAt: null,
    };
  }
}
