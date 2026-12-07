import { describe, expect, it } from "vitest";

import { InMemoryOnboardingStatus, InMemoryOnboardingProgram } from "./onboarding";
import { examsNudgeVisible } from "@/modules/advising/application/profile-onboarding";
import type { Actor } from "@/modules/advising/application/planning-access";

const STUDENT: Actor = { id: "student-1", role: "student" };

describe("InMemoryOnboardingStatus", () => {
  it("empty → 0 of 4, opens on step 1", async () => {
    const status = await new InMemoryOnboardingStatus({ empty: true }).execute({
      actor: STUDENT,
    });
    expect(status.doneCount).toBe(0);
    expect(status.nextStep).toBe(1);
    expect(status.onboardedAt).toBeNull();
    expect(status.sections.map((section) => section.key)).toEqual([
      "school",
      "study",
      "program",
      "sleep",
    ]);
    expect(status.sections.every((section) => !section.done)).toBe(true);
  });

  it("default → only school done, 1 of 4, opens on study", async () => {
    const status = await new InMemoryOnboardingStatus().execute({
      actor: STUDENT,
    });
    expect(status.doneCount).toBe(1);
    expect(status.nextStep).toBe(2);
    expect(status.sections.find((section) => section.key === "school")?.done).toBe(
      true,
    );
    expect(status.onboardedAt).toBeNull();
    // profile incomplete → exams nudge suppressed even with empty exam/grade reads
    expect(examsNudgeVisible(status.onboardedAt !== null, false, false)).toBe(
      false,
    );
  });

  it("onboarded → 4 of 4, flag set, no next step", async () => {
    const status = await new InMemoryOnboardingStatus({ onboarded: true }).execute({
      actor: STUDENT,
    });
    expect(status.doneCount).toBe(4);
    expect(status.nextStep).toBeNull();
    expect(status.onboardedAt).not.toBeNull();
    expect(status.sections.every((section) => section.done)).toBe(true);
    // profile complete + empty exams/grades → nudge visible
    expect(examsNudgeVisible(status.onboardedAt !== null, false, false)).toBe(
      true,
    );
  });
});

describe("InMemoryOnboardingProgram", () => {
  it("rows persist across calls", () => {
    const store = new InMemoryOnboardingProgram();
    store.add({ dayOfWeek: 0, subject: "riazi", hours: 2 });
    const rows = store.list();
    expect(rows).toHaveLength(1);
    expect(store.list()).toHaveLength(1);
  });
});

describe("examsNudgeVisible", () => {
  it("suppressed while profile incomplete", () => {
    expect(examsNudgeVisible(false, false, false)).toBe(false);
    expect(examsNudgeVisible(false, true, false)).toBe(false);
    expect(examsNudgeVisible(false, false, true)).toBe(false);
    expect(examsNudgeVisible(false, true, true)).toBe(false);
  });

  it("shows when profile complete and exams or grades missing", () => {
    expect(examsNudgeVisible(true, false, false)).toBe(true);
    expect(examsNudgeVisible(true, false, true)).toBe(true);
    expect(examsNudgeVisible(true, true, false)).toBe(true);
  });

  it("hidden when profile complete and both filled", () => {
    expect(examsNudgeVisible(true, true, true)).toBe(false);
  });
});
