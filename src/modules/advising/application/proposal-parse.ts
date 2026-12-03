/**
 * ۵.۱۱ proposal parser — pure; the only place model text becomes entries.
 *
 * Reads the machine JSON the prompt asks for:
 * `{"sessions": [{"day": "شنبه", "subject": "زیست", "minutes": 90}]}`.
 * Day must be a Persian weekday, the subject must match a catalog label exactly
 * (or a catalog slug), and minutes must be a sane integer. A row that fails any
 * rule is ignored, so a chatty model cannot smuggle a free-form subject or an
 * absurd load into the plan. Zero usable rows is a ValidationError, never an
 * empty plan.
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

const MALFORMED_PLAN_MESSAGE =
  "پاسخ مدل JSON معتبری نداشت؛ دوباره تلاش کنید";

const sessionSchema = z.object({
  day: z.string(),
  subject: z.string(),
  minutes: z.union([z.number(), z.string()]),
});

const planSchema = z.object({ sessions: z.array(sessionSchema) });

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

/**
 * Parse the machine JSON. Duplicate `(day, subject)` sessions collapse to the
 * last one, matching the DB unique key so apply can never hit a constraint.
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
    const day = DAY_INDEX.get(normalizeLabel(session.day));
    const subject = bySubject.get(normalizeLabel(session.subject));
    const minutes =
      typeof session.minutes === "number"
        ? session.minutes
        : Number(toAsciiDigits(session.minutes).trim());
    if (day === undefined || subject === undefined) continue;
    if (!Number.isInteger(minutes)) continue;
    if (minutes < MIN_ENTRY_MINUTES || minutes > MAX_ENTRY_MINUTES) continue;
    byKey.set(`${day}:${subject}`, { dayOfWeek: day, subject, minutes });
  }

  const entries = [...byKey.values()].sort(
    (a, b) => a.dayOfWeek - b.dayOfWeek || a.subject.localeCompare(b.subject),
  );
  if (entries.length === 0) {
    throw new ValidationError("پاسخ مدل هیچ جلسهٔ معتبری نداشت؛ دوباره تلاش کنید");
  }
  return entries;
}
