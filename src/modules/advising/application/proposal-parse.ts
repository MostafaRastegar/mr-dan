/**
 * ۵.۱۲ proposal parser — pure; the only place model text becomes entries.
 *
 * Reads the machine JSON the prompt asks for: a full Iran week of sessions
 * (`day`, catalog `subject`, `minutes`, `tests`, optional `topic`/`pages`/
 * `kind`) plus the model's own per-day sums (`dayTotals`). Day must be a
 * Persian weekday, the subject must match a catalog label (or slug), and every
 * number must be a sane integer. A row that fails a rule is dropped, so a
 * chatty model cannot smuggle a free-form subject or an absurd load into the
 * plan; the plan as a whole must still cover شنبه..جمعه and its per-day sums
 * must match `dayTotals`, otherwise it is a ValidationError and nothing is
 * written. The 1-day plan that used to overwrite a good week is now rejected.
 */

import { z } from "zod";

import { ValidationError } from "@/modules/advising/domain/errors";
import type { ProposedEntry } from "@/modules/advising/domain/models";

import { DAY_LABELS } from "./prompt-mapper";

const DAY_INDEX = new Map<string, number>(
  DAY_LABELS.map((label, index) => [label.replace(/\u200c/g, ""), index]),
);

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export const MIN_ENTRY_MINUTES = 15;
export const MAX_ENTRY_MINUTES = 600;

export const MALFORMED_PLAN_MESSAGE =
  "پاسخ مدل JSON معتبری نداشت؛ دوباره تلاش کنید";

export const EMPTY_PLAN_MESSAGE =
  "پاسخ مدل هیچ جلسهٔ معتبری نداشت؛ دوباره تلاش کنید";

export const INCOMPLETE_WEEK_MESSAGE =
  "برنامهٔ تولیدشده همهٔ روزهای هفته (شنبه تا جمعه) را پوشش نمی‌دهد";

/** Per-day M9 message; `<day>` is the Persian weekday label. */
export const minutesMismatchMessage = (day: string): string =>
  `جمع دقیقهٔ جلسه‌های ${day} با جمع روز نمی‌خواند`;

/** Per-day M9 message; `<day>` is the Persian weekday label. */
export const testsMismatchMessage = (day: string): string =>
  `جمع تست جلسه‌های ${day} با جمع روز نمی‌خواند`;

/** Digits may arrive Persian/Arabic; numbers must end up plain integers. */
const numericField = z
  .union([z.number(), z.string().refine((value) => value.trim() !== "")])
  .transform((value) =>
    typeof value === "number" ? value : Number(value.trim()),
  )
  .pipe(z.number().int());

const nonNegativeInt = numericField.pipe(z.number().min(0));

const sessionSchema = z.object({
  day: z.string(),
  subject: z.string(),
  minutes: z.union([z.number(), z.string()]),
  tests: nonNegativeInt,
  topic: z.string().optional(),
  pagesFrom: nonNegativeInt.optional(),
  pagesTo: nonNegativeInt.optional(),
  kind: z.enum(["بودجه", "پایه"]).optional(),
});

const dayTotalSchema = z.object({
  day: z.string(),
  minutes: nonNegativeInt,
  tests: nonNegativeInt,
});

const planSchema = z.object({
  sessions: z.array(sessionSchema),
  dayTotals: z.array(dayTotalSchema),
});

type Session = z.infer<typeof sessionSchema>;

/** Persian and Arabic-Indic digits → ASCII; anything else passes through. */
export function toAsciiDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const fa = FA_DIGITS.indexOf(digit);
    if (fa >= 0) return String(fa);
    return String(AR_DIGITS.indexOf(digit));
  });
}

/** Collapse whitespace and unify the Persian forms the model may emit. */
function normalizeLabel(value: string): string {
  return value
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Persian digits for text the student actually reads (the note). */
function fa(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => FA_DIGITS[Number(digit)]);
}

function pagesLabel(session: Session): string | null {
  if (session.pagesFrom !== undefined) {
    return session.pagesTo === undefined
      ? `ص ${fa(session.pagesFrom)}`
      : `ص ${fa(session.pagesFrom)}–${fa(session.pagesTo)}`;
  }
  if (session.pagesTo !== undefined) return `ص تا ${fa(session.pagesTo)}`;
  return null;
}

/**
 * Deterministic note: `[kind — ]topic[, ص pages]`. Missing parts are omitted;
 * nothing recorded → `null`. Text is Persian with Persian digits.
 */
function composeNote(session: Session): string | null {
  const topic = session.topic?.trim() ? fa(session.topic.trim()) : null;
  const head =
    session.kind && topic
      ? `${session.kind} — ${topic}`
      : (session.kind ?? topic);
  const pages = pagesLabel(session);
  if (head && pages) return `${head}، ${pages}`;
  return head ?? pages;
}

export interface SubjectOption {
  slug: string;
  label: string;
}

function subjectIndex(subjects: readonly SubjectOption[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const subject of subjects) {
    index.set(normalizeLabel(subject.slug), subject.slug);
    index.set(normalizeLabel(subject.label), subject.slug);
  }
  return index;
}

/** Fenced JSON block first; otherwise the widest `{...}` span in the answer. */
function jsonCandidate(text: string): string {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const source = fenced ? fenced[1] : text;
  const start = source.indexOf("{");
  const end = source.lastIndexOf("}");
  if (start < 0 || end <= start) return "";
  return source.slice(start, end + 1);
}

function dayIndexOf(value: string): number | undefined {
  return DAY_INDEX.get(normalizeLabel(value));
}

/**
 * Parse the machine JSON. Duplicate `(day, subject)` sessions collapse to the
 * last one, matching the DB unique key so apply can never hit a constraint.
 * The week must be complete and the model's per-day sums must agree with the
 * sessions; both failures are ValidationError so the retry loop can re-prompt
 * and the failed-proposal path leaves plan rows untouched.
 */
export function parseProposedPlan(
  raw: string,
  subjects: readonly SubjectOption[],
): ProposedEntry[] {
  const candidate = jsonCandidate(raw);
  if (!candidate) throw new ValidationError(MALFORMED_PLAN_MESSAGE);

  let parsed: unknown;
  try {
    // Digits may still be Persian inside the JSON; normalize before parsing.
    parsed = JSON.parse(toAsciiDigits(candidate));
  } catch {
    throw new ValidationError(MALFORMED_PLAN_MESSAGE);
  }

  const plan = planSchema.safeParse(parsed);
  if (!plan.success) throw new ValidationError(MALFORMED_PLAN_MESSAGE);

  const bySubject = subjectIndex(subjects);
  const byKey = new Map<string, ProposedEntry>();

  for (const session of plan.data.sessions) {
    const day = dayIndexOf(session.day);
    const subject = bySubject.get(normalizeLabel(session.subject));
    const minutes =
      typeof session.minutes === "number"
        ? session.minutes
        : Number(toAsciiDigits(session.minutes).trim());
    if (day === undefined || subject === undefined) continue;
    if (!Number.isInteger(minutes)) continue;
    if (minutes < MIN_ENTRY_MINUTES || minutes > MAX_ENTRY_MINUTES) continue;
    byKey.set(`${day}:${subject}`, {
      dayOfWeek: day,
      subject,
      minutes,
      testsTarget: session.tests,
      note: composeNote(session),
    });
  }

  const entries = [...byKey.values()].sort(
    (a, b) => a.dayOfWeek - b.dayOfWeek || a.subject.localeCompare(b.subject),
  );
  if (entries.length === 0) throw new ValidationError(EMPTY_PLAN_MESSAGE);

  const minutesByDay = new Map<number, number>();
  const testsByDay = new Map<number, number>();
  for (const entry of entries) {
    minutesByDay.set(
      entry.dayOfWeek,
      (minutesByDay.get(entry.dayOfWeek) ?? 0) + entry.minutes,
    );
    testsByDay.set(
      entry.dayOfWeek,
      (testsByDay.get(entry.dayOfWeek) ?? 0) + entry.testsTarget,
    );
  }
  for (let day = 0; day < DAY_LABELS.length; day += 1) {
    if (!minutesByDay.has(day)) throw new ValidationError(INCOMPLETE_WEEK_MESSAGE);
  }

  const totalsByDay = new Map<number, { minutes: number; tests: number }>();
  for (const total of plan.data.dayTotals) {
    const day = dayIndexOf(total.day);
    if (day === undefined) throw new ValidationError(MALFORMED_PLAN_MESSAGE);
    totalsByDay.set(day, { minutes: total.minutes, tests: total.tests });
  }

  for (let day = 0; day < DAY_LABELS.length; day += 1) {
    const label = DAY_LABELS[day];
    const totals = totalsByDay.get(day);
    if (!totals) throw new ValidationError(MALFORMED_PLAN_MESSAGE);
    if (totals.minutes !== minutesByDay.get(day)) {
      throw new ValidationError(minutesMismatchMessage(label));
    }
    if (totals.tests !== testsByDay.get(day)) {
      throw new ValidationError(testsMismatchMessage(label));
    }
  }

  return entries;
}
