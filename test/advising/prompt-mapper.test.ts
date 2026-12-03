/**
 * ۵.۱۱ prompt mapper: pure, byte-stable, refusal-first.
 *
 * Pinned with a snapshot (the "golden") so any accidental prompt drift fails
 * loudly. No env, no clock, no network in `buildPrompt`.
 */

import { describe, expect, it } from "vitest";

import {
  assertAdvisorEligible,
  buildPrompt,
  type AdvisorContext,
} from "@/modules/advising/application/prompt-mapper";
import { PROMPT_BLOCK_LABELS } from "@/modules/advising/application/prompt-template";
import { ValidationError } from "@/modules/advising/domain/errors";
import { toActionError } from "@/modules/advising/presentation/messages";

const CONTEXT: AdvisorContext = {
  profile: {
    fullName: "سارا محمدی",
    grade: "دوازدهم",
    fieldOfStudy: "علوم تجربی",
    schoolName: "دبیرستان البرز",
    goalType: "konkur",
    lastTaraz: 6280,
  },
  targetExam: {
    label: "قلم‌چی ۱۳ آذر",
    examDate: new Date("2026-12-04T00:00:00.000Z"),
    daysRemaining: 1,
    budgets: [
      {
        subject: "zist",
        subjectLabel: "زیست",
        topic: null,
        pagesFrom: 1,
        pagesTo: 40,
        volume: 1,
        kind: "foundation",
        status: "confirmed",
      },
      {
        subject: "riazi",
        subjectLabel: "ریاضی",
        topic: "مشتق",
        pagesFrom: null,
        pagesTo: null,
        volume: null,
        kind: "budget",
        status: "needs_review",
      },
    ],
    weights: [
      { subject: "zist", label: "زیست", weight: 5 },
      { subject: "riazi", label: "ریاضی", weight: 3 },
    ],
  },
  karname: {
    label: "قلم‌چی ۲۹ آبان",
    examDate: new Date("2026-11-20T00:00:00.000Z"),
    taraz: 6100,
    rows: [
      {
        subject: "zist",
        subjectLabel: "زیست",
        percent: 72,
        wrongCount: 8,
        totalCount: 30,
        blankCount: 2,
        weakChapters: ["گوارش"],
      },
    ],
  },
  capacity: [
    { dayOfWeek: 0, freeMinutes: 240 },
    { dayOfWeek: 1, freeMinutes: 180 },
    { dayOfWeek: 2, freeMinutes: 210 },
    { dayOfWeek: 3, freeMinutes: 150 },
    { dayOfWeek: 4, freeMinutes: 120 },
    { dayOfWeek: 5, freeMinutes: 300 },
    { dayOfWeek: 6, freeMinutes: 360 },
  ],
  testSpeed: [
    { subjectLabel: "زیست", answered: 28, total: 30, percent: 72 },
  ],
  events: ["آزمون هدف در ۲۰۲۶-۱۲-۰۴ برگزار می‌شود."],
};

const withoutTarget = (): AdvisorContext => ({ ...CONTEXT, targetExam: null });

describe("prompt mapper", () => {
  it("stable prompt: fixed context renders byte-identical output", async () => {
    const first = await buildPrompt(CONTEXT);
    const second = await buildPrompt(CONTEXT);

    expect(first.prompt).toBe(second.prompt);
    expect(first.missingBlocks).toEqual([
      PROMPT_BLOCK_LABELS[4],
      PROMPT_BLOCK_LABELS[6],
    ]);
    expect(first.prompt).toMatchSnapshot();
  });

  it("stable prompt: keeps ten Persian block labels", async () => {
    const { prompt } = await buildPrompt(CONTEXT);
    for (const label of PROMPT_BLOCK_LABELS) {
      expect(prompt).toContain(`## ${label}`);
    }
    expect(PROMPT_BLOCK_LABELS).toHaveLength(10);
  });

  it("contract: always-produce instruction and JSON schema are in the prompt", async () => {
    const { prompt } = await buildPrompt(CONTEXT);
    expect(prompt).toContain("همیشه باید شامل یک شیء JSON کامل");
    expect(prompt).toContain('"sessions"');
    expect(prompt).toContain('"dayTotals"');
    for (const field of ['"tests"', '"topic"', '"pagesFrom"', '"pagesTo"', '"kind"']) {
      expect(prompt).toContain(field);
    }
    expect(prompt).toContain("هر یک از هفت روز شنبه تا جمعه دست‌کم یک جلسه");
  });

  it("block [۸] renders from the karname and is missing without it", async () => {
    const built = await buildPrompt(CONTEXT);
    expect(built.prompt).toContain(
      `## ${PROMPT_BLOCK_LABELS[7]}\n- زیست: ۲۸ از ۳۰ تست پاسخ‌داده، درصد ۷۲`,
    );
    expect(built.missingBlocks).not.toContain(PROMPT_BLOCK_LABELS[7]);

    const withoutKarname = await buildPrompt({
      ...CONTEXT,
      karname: null,
      testSpeed: null,
    });
    expect(withoutKarname.prompt).toContain(
      `## ${PROMPT_BLOCK_LABELS[7]}\nداده در دسترس نیست`,
    );
    expect(withoutKarname.missingBlocks).toContain(PROMPT_BLOCK_LABELS[7]);
  });

  it("missing target exam refuses with a Persian ValidationError", async () => {
    const ctx = withoutTarget();
    const built = await buildPrompt(ctx);

    expect(built.missingBlocks).toContain(PROMPT_BLOCK_LABELS[1]);
    expect(built.missingBlocks).toContain(PROMPT_BLOCK_LABELS[2]);
    expect(() => assertAdvisorEligible(ctx)).toThrow(ValidationError);

    try {
      assertAdvisorEligible(ctx);
    } catch (error) {
      expect(toActionError(error).message).toBe(
        "برای این دانش‌آموز آزمون هدف با بودجه‌بندی ثبت نشده است",
      );
    }
  });

  it("missing budget rows: block dropped and listed, never fabricated", async () => {
    const ctx: AdvisorContext = {
      ...CONTEXT,
      targetExam: CONTEXT.targetExam
        ? { ...CONTEXT.targetExam, budgets: [] }
        : null,
    };
    const built = await buildPrompt(ctx);

    expect(built.missingBlocks).toContain(PROMPT_BLOCK_LABELS[2]);
    expect(built.prompt).toContain(`## ${PROMPT_BLOCK_LABELS[2]}\nداده در دسترس نیست`);
    expect(() => assertAdvisorEligible(ctx)).toThrow(ValidationError);
  });
});
