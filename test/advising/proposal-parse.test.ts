/**
 * ۵.۱۲ proposal parser: pure, strict, catalog-bound, JSON only.
 *
 * The parser is the only place model text becomes plan entries, so it must
 * ignore prose, reject free-form subjects, refuse malformed JSON, refuse an
 * incomplete week, refuse per-day sums that disagree with the sessions and
 * refuse an empty result.
 */

import { describe, expect, it } from "vitest";

import {
  EMPTY_PLAN_MESSAGE,
  INCOMPLETE_WEEK_MESSAGE,
  MALFORMED_PLAN_MESSAGE,
  MAX_ENTRY_MINUTES,
  MIN_ENTRY_MINUTES,
  minutesMismatchMessage,
  parseProposedPlan,
  testsMismatchMessage,
  toAsciiDigits,
} from "@/modules/advising/application/proposal-parse";
import { ValidationError } from "@/modules/advising/domain/errors";

const DAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
] as const;

const SUBJECTS = [
  { slug: "zist", label: "زیست‌شناسی" },
  { slug: "riazi", label: "ریاضی" },
] as const;

interface Row {
  day: string;
  subject: string;
  minutes: number;
  tests: number;
  topic?: string;
  pagesFrom?: number;
  pagesTo?: number;
  kind?: "بودجه" | "پایه";
}

interface Total {
  day: string;
  minutes: number;
  tests: number;
}

/** One session per day, alternating subjects; totals computed from the rows. */
function weekRows(): Row[] {
  return DAYS.map((day, index) => ({
    day,
    subject: index % 2 === 0 ? "زیست‌شناسی" : "ریاضی",
    minutes: index % 2 === 0 ? 90 : 60,
    tests: index % 2 === 0 ? 30 : 20,
  }));
}

function totalsFor(sessions: readonly Row[]): Total[] {
  return DAYS.map((day) => ({
    day,
    minutes: sessions
      .filter((session) => session.day === day)
      .reduce((sum, session) => sum + session.minutes, 0),
    tests: sessions
      .filter((session) => session.day === day)
      .reduce((sum, session) => sum + session.tests, 0),
  }));
}

function plan(sessions: readonly Row[], totals?: readonly Total[]): string {
  return JSON.stringify({
    sessions,
    dayTotals: totals ?? totalsFor(sessions),
  });
}

function expectMessage(action: () => unknown, message: string): void {
  try {
    action();
    expect.unreachable();
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as Error).message).toBe(message);
  }
}

describe("proposal parser", () => {
  it("parses a complete week and composes testsTarget and the Persian note", () => {
    const sessions: Row[] = weekRows().map((row, index) =>
      index === 0
        ? { ...row, topic: "مشتق", pagesFrom: 105, pagesTo: 112, kind: "بودجه" }
        : row,
    );

    const entries = parseProposedPlan(plan(sessions), SUBJECTS);

    expect(entries).toHaveLength(7);
    expect(entries[0]).toEqual({
      dayOfWeek: 0,
      subject: "zist",
      minutes: 90,
      testsTarget: 30,
      note: "بودجه — مشتق، ص ۱۰۵–۱۱۲",
    });
    expect(entries[6]).toEqual({
      dayOfWeek: 6,
      subject: "zist",
      minutes: 90,
      testsTarget: 30,
      note: null,
    });
  });

  it("composes a note from a topic alone, with Persian digits", () => {
    const sessions = weekRows();
    sessions[2] = { ...sessions[2], topic: "فصل 3", pagesFrom: 40 };

    const entries = parseProposedPlan(plan(sessions), SUBJECTS);

    expect(entries[2].note).toBe("فصل ۳، ص ۴۰");
  });

  it("normalizes Persian and Arabic-Indic digits in tests, pages and minutes", () => {
    const sessions = weekRows();
    sessions[0] = {
      ...sessions[0],
      minutes: 90,
      tests: 30,
      topic: "فصل ۳",
      pagesFrom: 105,
      pagesTo: 112,
      kind: "پایه",
    };
    const raw = plan(sessions)
      .replace('"minutes":90', '"minutes":"۹۰"')
      .replace('"tests":30', '"tests":"٣٠"')
      .replace('"pagesFrom":105', '"pagesFrom":"۱۰۵"')
      .replace('"pagesTo":112', '"pagesTo":"١١٢"');

    const entries = parseProposedPlan(raw, SUBJECTS);

    expect(entries[0]).toMatchObject({
      minutes: 90,
      testsTarget: 30,
      note: "پایه — فصل ۳، ص ۱۰۵–۱۱۲",
    });
  });

  it("accepts an optional-free session: no topic/kind/pages → note null", () => {
    const sessions = weekRows();
    const entries = parseProposedPlan(plan(sessions), SUBJECTS);

    expect(entries.map((entry) => entry.note)).toEqual(Array(7).fill(null));
  });

  it("collapses duplicate (day, subject) sessions to the last one", () => {
    const sessions = [
      { day: "شنبه", subject: "زیست‌شناسی", minutes: 30, tests: 10 },
      ...weekRows(),
    ];
    // The last Saturday row is the 90/30 one, so the stored totals hold.
    const entries = parseProposedPlan(
      plan(sessions, totalsFor(weekRows())),
      SUBJECTS,
    );

    expect(entries).toHaveLength(7);
    expect(entries[0]).toMatchObject({ minutes: 90, testsTarget: 30 });
  });

  it("drops an unknown subject, then rejects the incomplete week", () => {
    const sessions = weekRows();
    sessions[0] = { ...sessions[0], subject: "درس ناشناخته" };

    expectMessage(
      () => parseProposedPlan(plan(sessions), SUBJECTS),
      INCOMPLETE_WEEK_MESSAGE,
    );
  });

  it("rejects a 1-day plan (the live bug) with the incomplete-week message", () => {
    const saturday = weekRows()[0];

    expectMessage(
      () => parseProposedPlan(plan([saturday]), SUBJECTS),
      INCOMPLETE_WEEK_MESSAGE,
    );
  });

  it("rejects out-of-range minutes by dropping the row (incomplete week)", () => {
    const sessions = weekRows();
    sessions[1] = { ...sessions[1], minutes: MIN_ENTRY_MINUTES - 5 };
    const sessions2 = weekRows();
    sessions2[2] = { ...sessions2[2], minutes: MAX_ENTRY_MINUTES + 1 };

    expectMessage(
      () => parseProposedPlan(plan(sessions), SUBJECTS),
      INCOMPLETE_WEEK_MESSAGE,
    );
    expectMessage(
      () => parseProposedPlan(plan(sessions2), SUBJECTS),
      INCOMPLETE_WEEK_MESSAGE,
    );
  });

  it("requires dayTotals", () => {
    const { sessions } = JSON.parse(plan(weekRows())) as { sessions: Row[] };

    expectMessage(
      () => parseProposedPlan(JSON.stringify({ sessions }), SUBJECTS),
      MALFORMED_PLAN_MESSAGE,
    );
  });

  it("requires a per-session tests count", () => {
    const sessions = weekRows().map((row) => ({
      day: row.day,
      subject: row.subject,
      minutes: row.minutes,
    }));

    expectMessage(
      () =>
        parseProposedPlan(
          JSON.stringify({ sessions, dayTotals: totalsFor(weekRows()) }),
          SUBJECTS,
        ),
      MALFORMED_PLAN_MESSAGE,
    );
  });

  it("rejects a per-day minutes mismatch with the per-day message", () => {
    const sessions = weekRows();
    const totals = totalsFor(sessions).map((total) =>
      total.day === "شنبه" ? { ...total, minutes: total.minutes + 1 } : total,
    );

    expectMessage(
      () => parseProposedPlan(plan(sessions, totals), SUBJECTS),
      minutesMismatchMessage("شنبه"),
    );
  });

  it("rejects a per-day tests mismatch with the per-day message", () => {
    const sessions = weekRows();
    const totals = totalsFor(sessions).map((total) =>
      total.day === "دوشنبه" ? { ...total, tests: total.tests + 1 } : total,
    );

    expectMessage(
      () => parseProposedPlan(plan(sessions, totals), SUBJECTS),
      testsMismatchMessage("دوشنبه"),
    );
  });

  it("requires a dayTotals entry for every day", () => {
    const sessions = weekRows();
    const totals = totalsFor(sessions).filter((total) => total.day !== "جمعه");

    expectMessage(
      () => parseProposedPlan(plan(sessions, totals), SUBJECTS),
      MALFORMED_PLAN_MESSAGE,
    );
  });

  it("rejects empty or whitespace numeric strings", () => {
    const sessions = weekRows();
    const raw = plan(sessions).replace('"tests":30', '"tests":""');

    expectMessage(() => parseProposedPlan(raw, SUBJECTS), MALFORMED_PLAN_MESSAGE);
  });

  it("rejects a reply without JSON or with the wrong shape", () => {
    for (const raw of [
      "پاسخی که JSON ندارد",
      '{"plan": []}',
      "{not json",
      JSON.stringify({
        sessions: [{ day: "شنبه", subject: "زیست‌شناسی", minutes: 90, tests: -1 }],
        dayTotals: [],
      }),
    ]) {
      expectMessage(() => parseProposedPlan(raw, SUBJECTS), MALFORMED_PLAN_MESSAGE);
    }
  });

  it("rejects zero usable sessions with the existing Persian message", () => {
    expectMessage(
      () => parseProposedPlan(JSON.stringify({ sessions: [], dayTotals: [] }), SUBJECTS),
      EMPTY_PLAN_MESSAGE,
    );
    expect(MIN_ENTRY_MINUTES).toBe(15);
  });

  it("digit normalization: Persian and Arabic-Indic map to ASCII", () => {
    expect(toAsciiDigits("۰۱۲۳٤٥٦")).toBe("0123456");
  });
});
