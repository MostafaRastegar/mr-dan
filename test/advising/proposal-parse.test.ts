/**
 * ۵.۱۱ proposal parser: pure, strict, catalog-bound, JSON only.
 *
 * The parser is the only place model text becomes plan entries, so it must
 * ignore prose, reject free-form subjects, refuse malformed JSON and refuse an
 * empty result.
 */

import { describe, expect, it } from "vitest";

import {
  MAX_ENTRY_MINUTES,
  MIN_ENTRY_MINUTES,
  parseProposedPlan,
  toAsciiDigits,
} from "@/modules/advising/application/proposal-parse";
import { ValidationError } from "@/modules/advising/domain/errors";

const SUBJECTS = [
  { slug: "zist", label: "زیست‌شناسی" },
  { slug: "riazi", label: "ریاضی" },
] as const;

function json(sessions: unknown): string {
  return JSON.stringify({ sessions });
}

const OUTPUT = [
  "## برنامه ماشینی",
  '{"sessions": [',
  '  {"day": "شنبه", "subject": "زیست‌شناسی", "minutes": ۹۰},',
  '  {"day": "یکشنبه", "subject": "ریاضی", "minutes": ۶۰},',
  '  {"day": "دوشنبه", "subject": "zist", "minutes": ۴۵}',
  "]}",
].join("\n");

describe("proposal parser", () => {
  it("parses Persian days, labels, slugs and Persian digits", () => {
    expect(parseProposedPlan(OUTPUT, SUBJECTS)).toEqual([
      { dayOfWeek: 0, subject: "zist", minutes: 90 },
      { dayOfWeek: 1, subject: "riazi", minutes: 60 },
      { dayOfWeek: 2, subject: "zist", minutes: 45 },
    ]);
  });

  it("parses a fenced JSON block and Arabic-Indic digits", () => {
    const raw = [
      "تحلیل کوتاه.",
      "```json",
      '{"sessions": [{"day": "چهارشنبه", "subject": "رياضي", "minutes": "٣٠"}]}',
      "```",
    ].join("\n");
    expect(parseProposedPlan(raw, SUBJECTS)).toEqual([
      { dayOfWeek: 4, subject: "riazi", minutes: 30 },
    ]);
  });

  it("collapses duplicate (day, subject) sessions to the last one", () => {
    const raw = json([
      { day: "شنبه", subject: "زیست‌شناسی", minutes: 30 },
      { day: "شنبه", subject: "زیست‌شناسی", minutes: 90 },
    ]);
    expect(parseProposedPlan(raw, SUBJECTS)).toEqual([
      { dayOfWeek: 0, subject: "zist", minutes: 90 },
    ]);
  });

  it("drops unknown subjects, unknown days and out-of-range minutes", () => {
    const raw = [
      "این یک توضیح است.",
      json([
        { day: "شنبه", subject: "درس ناشناخته", minutes: 60 },
        { day: "روز تعطیل", subject: "ریاضی", minutes: 60 },
        { day: "یکشنبه", subject: "ریاضی", minutes: 5 },
        { day: "دوشنبه", subject: "زیست‌شناسی", minutes: MAX_ENTRY_MINUTES + 1 },
        { day: "سه‌شنبه", subject: "ریاضی", minutes: 45 },
      ]),
    ].join("\n");
    expect(parseProposedPlan(raw, SUBJECTS)).toEqual([
      { dayOfWeek: 3, subject: "riazi", minutes: 45 },
    ]);
  });

  it("rejects a reply without JSON or with the wrong shape", () => {
    expect(() => parseProposedPlan("پاسخی که JSON ندارد", SUBJECTS)).toThrow(
      ValidationError,
    );
    expect(() => parseProposedPlan('{"plan": []}', SUBJECTS)).toThrow(
      ValidationError,
    );
    expect(() => parseProposedPlan("{not json", SUBJECTS)).toThrow(
      ValidationError,
    );
  });

  it("rejects zero usable sessions with the existing Persian message", () => {
    try {
      parseProposedPlan(json([]), SUBJECTS);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as Error).message).toContain("جلسهٔ معتبر");
    }
    expect(MIN_ENTRY_MINUTES).toBe(15);
  });

  it("digit normalization: Persian and Arabic-Indic map to ASCII", () => {
    expect(toAsciiDigits("۰۱۲۳٤٥٦")).toBe("0123456");
  });
});
