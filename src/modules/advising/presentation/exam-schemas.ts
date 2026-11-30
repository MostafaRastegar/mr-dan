/**
 * Zod boundary for the exam-data actions.
 *
 * Flat scalar fields arrive as strings (`FormData`); nested row arrays arrive
 * as one JSON string built by the form wrapper. Messages are Persian and land
 * on fields through `toFieldErrors`.
 */

import { z } from "zod";

import {
  EXAM_BUDGET_KINDS,
  EXAM_BUDGET_STATUSES,
  EXAM_ERROR_TYPES,
  EXAM_TIME_STATUSES,
  WEAK_CHAPTERS_MAX,
} from "../domain/models";

const int32 = z.number().int();

const optionalCount = int32.min(0, "عدد نمی‌تواند منفی باشد").nullable();

const optionalVolume = z.preprocess(
  (value) => (value === "" || value === undefined || value === null ? null : value),
  z.coerce
    .number()
    .int()
    .min(1, "جلد باید ۱ تا ۳ باشد")
    .max(3, "جلد باید ۱ تا ۳ باشد")
    .nullable(),
);

export const examOccurrenceCreateSchema = z.object({
  label: z.string().trim().min(1, "عنوان آزمون را وارد کنید").max(200),
  publisher: z.string().trim().min(1, "منتشرکننده را وارد کنید").max(80),
  grade: z.string().trim().min(1, "پایه را وارد کنید").max(40),
  field: z.string().trim().min(1, "رشته را وارد کنید").max(80),
  examDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "تاریخ آزمون را وارد کنید"),
  volume: optionalVolume,
});

export const examOccurrenceUpdateSchema = examOccurrenceCreateSchema.extend({
  examId: z.string().min(1, "آزمون مشخص نیست"),
});

const budgetRowSchema = z.object({
  subject: z.string().min(1, "درس را انتخاب کنید"),
  volume: int32.min(1).max(3).nullable(),
  kind: z.enum(EXAM_BUDGET_KINDS),
  topic: z.string().trim().max(120, "مبحث حداکثر ۱۲۰ نویسه است").nullable(),
  pagesFrom: optionalCount,
  pagesTo: optionalCount,
  status: z.enum(EXAM_BUDGET_STATUSES),
});

export const examBudgetFormSchema = z.object({
  examId: z.string().min(1, "آزمون مشخص نیست"),
  rows: z.array(budgetRowSchema).max(200),
});

const weightRowSchema = z.object({
  subject: z.string().min(1, "درس را انتخاب کنید"),
  weight: int32.min(1, "وزن باید بزرگ‌تر از صفر باشد").max(100),
});

export const examWeightsFormSchema = z.object({
  examId: z.string().min(1, "آزمون مشخص نیست"),
  weights: z.array(weightRowSchema).max(50),
});

const resultRowSchema = z.object({
  subject: z.string().min(1),
  volume: int32.min(1).max(3).nullable(),
  percent: int32.min(0, "درصد باید ۰ تا ۱۰۰ باشد").max(100, "درصد باید ۰ تا ۱۰۰ باشد"),
  wrongCount: optionalCount,
  totalCount: optionalCount,
  blankCount: optionalCount,
  timeStatus: z.enum(EXAM_TIME_STATUSES),
  errorType: z.enum(EXAM_ERROR_TYPES).nullable(),
  weakChapterIds: z
    .array(z.string().min(1))
    .max(WEAK_CHAPTERS_MAX, `حداکثر ${WEAK_CHAPTERS_MAX} فصل ضعیف`),
});

export const examResultFormSchema = z.object({
  examId: z.string().min(1, "آزمون را انتخاب کنید"),
  taraz: int32.min(0, "تراز باید ۰ تا ۱۰۰۰۰ باشد").max(10000, "تراز باید ۰ تا ۱۰۰۰۰ باشد"),
  note: z.string().trim().max(200, "یادداشت حداکثر ۲۰۰ نویسه است").nullable(),
  rows: z.array(resultRowSchema).max(100),
});

export const schoolGradeFormSchema = z.object({
  term: z
    .string()
    .trim()
    .min(1, "ترم را وارد کنید")
    .max(80, "ترم حداکثر ۸۰ نویسه است"),
  subject: z.string().min(1, "درس را انتخاب کنید"),
  score: z.coerce
    .number()
    .min(0, "نمره نمی‌تواند منفی باشد")
    .max(1000, "نمره معتبر نیست"),
  maxScore: z.coerce.number().int().min(1, "مقیاس نمره معتبر نیست").max(1000),
});

/** The client sends the row array as JSON; a bad payload is a validation error. */
export function parseJsonRows(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string") return [];
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
}
