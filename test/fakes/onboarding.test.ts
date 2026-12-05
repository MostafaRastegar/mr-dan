import { describe, expect, it } from "vitest";

import { InMemoryOnboardingStatus } from "./onboarding";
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
      "goal",
      "school",
      "study",
      "sleep",
    ]);
    expect(status.sections.every((section) => !section.done)).toBe(true);
  });

  it("default → only goal done, 1 of 4, opens on school", async () => {
    const status = await new InMemoryOnboardingStatus().execute({
      actor: STUDENT,
    });
    expect(status.doneCount).toBe(1);
    expect(status.nextStep).toBe(2);
    expect(status.sections.find((section) => section.key === "goal")?.done).toBe(
      true,
    );
    expect(status.onboardedAt).toBeNull();
  });

  it("onboarded → 4 of 4, flag set, no next step", async () => {
    const status = await new InMemoryOnboardingStatus({ onboarded: true }).execute({
      actor: STUDENT,
    });
    expect(status.doneCount).toBe(4);
    expect(status.nextStep).toBeNull();
    expect(status.onboardedAt).not.toBeNull();
    expect(status.sections.every((section) => section.done)).toBe(true);
  });
});
