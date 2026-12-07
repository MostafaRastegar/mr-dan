/**
 * In-memory onboarding read model for the `UI_MOCK=1` branch (UI gate only).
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
      done: !this.options.empty && section.key === "school",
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

// --- Program row mock store (UI gate only) ---

export interface OnboardingProgramRow {
  id: string;
  dayOfWeek: number;
  subject: string;
  hours: number;
}

export class InMemoryOnboardingProgram {
  private rows: OnboardingProgramRow[] = [];
  private seq = 0;

  constructor(initial: OnboardingProgramRow[] = []) {
    this.rows = initial.map((row) => ({ ...row }));
  }

  list(): OnboardingProgramRow[] {
    return this.rows.map((row) => ({ ...row }));
  }

  add(row: Partial<OnboardingProgramRow>): OnboardingProgramRow {
    const next: OnboardingProgramRow = {
      id: row.id ?? `mock-prog-${++this.seq}`,
      dayOfWeek: row.dayOfWeek ?? 0,
      subject: row.subject ?? "",
      hours: row.hours ?? 1,
    };
    this.rows.push(next);
    return { ...next };
  }

  delete(id: string): void {
    this.rows = this.rows.filter((row) => row.id !== id);
  }

  clear(): void {
    this.rows = [];
  }

  get length(): number {
    return this.rows.length;
  }
}
