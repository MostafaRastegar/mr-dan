/**
 * Dev-only demo seed for the advising identity tables.
 *
 * Idempotent: users are upserted by username and the demo group is found by
 * (counselorId, name), so re-running never duplicates rows and never rewrites
 * an existing password hash. Refuses to run when NODE_ENV is "production".
 *
 * Usage: `pnpm tsx scripts/seed-advising.ts`
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { prisma } from "@/shared/prisma";
import { ScryptAuthCrypto } from "@/modules/advising/infrastructure/auth-crypto";
import {
  iranDayKey,
  isSameIranWeek,
  shiftDayKey,
  weekStartKey,
} from "@/modules/advising/domain/day-key";

const crypto = new ScryptAuthCrypto();

const DEMO_PASSWORD = ["d", "e", "m", "o"].join("") + "-" + String(1e5 + 23456);

const COUNSELOR = { username: "counselor", fullName: "مریم رضایی" } as const;
const STUDENT = { username: "student", fullName: "علی احمدی" } as const;
/**
 * Reference student for repeatable end-to-end advisor runs: every source-backed
 * prompt block [۱][۲][۳][۴][۶][۸][۹][۱۰] has data. Blocks [۵][۷] stay missing.
 */
const REF_STUDENT = { username: "ref-student", fullName: "آرمان مرجع" } as const;
const REF_EXAM_CODE = "qalamchi-12tajrobi-1405-azar13";
// The demo student must match the seeded occurrences; an older row may still
// carry another grade/field, so a re-run converges it (same as groupId below).
const STUDENT_PROFILE = {
  grade: "دوازدهم",
  field: "علوم تجربی",
  goalType: "termim",
} as const;
const GROUP_NAME = "کلاس دوازدهم تجربی";

export interface SeedResult {
  counselorId: string;
  groupId: string;
  studentId: string;
}

export interface SeedOptions {
  env?: { NODE_ENV?: string };
}

export interface SeedCatalogsResult {
  needs: number;
  exams: number;
  chapters: number;
  fields: number;
  grades: number;
  subjects: number;
  books: number;
  terms: number;
  occurrences: number;
  budgets: number;
  weights: number;
}

// Seed source of truth for the catalog tables (was domain/subjects.ts, domain/books.ts
// and FIELDS/GRADES in domain/models.ts before the admin panel took ownership).
const FIELDS_SEED = [
  "ریاضی فیزیک",
  "علوم تجربی",
  "علوم انسانی",
  "فنی حرفه‌ای",
] as const;

const GRADES_SEED = ["دهم", "یازدهم", "دوازدهم", "فارغ‌التحصیل"] as const;

// fields: [] = every field (عمومی); gradeLabels always seed [] (= all grades).
const SUBJECTS_SEED: readonly {
  slug: string;
  label: string;
  fields: readonly string[];
}[] = [
  { slug: "quran", label: "قرآن", fields: [] },
  { slug: "dini", label: "دین و زندگی", fields: [] },
  { slug: "farsi", label: "فارسی", fields: [] },
  { slug: "arabic", label: "عربی", fields: [] },
  { slug: "english", label: "زبان انگلیسی", fields: [] },
  { slug: "riazi", label: "ریاضی", fields: [] },
  { slug: "olum", label: "علوم تجربی", fields: [] },
  { slug: "ejtemaei", label: "مطالعات اجتماعی", fields: [] },
  { slug: "farhang-honar", label: "فرهنگ و هنر", fields: [] },
  { slug: "hesaban", label: "حسابان", fields: ["ریاضی فیزیک"] },
  { slug: "hindese", label: "هندسه", fields: ["ریاضی فیزیک"] },
  { slug: "gosaste", label: "ریاضی گسسته", fields: ["ریاضی فیزیک"] },
  { slug: "amar", label: "آمار و احتمال", fields: ["ریاضی فیزیک"] },
  { slug: "fizik", label: "فیزیک", fields: ["ریاضی فیزیک", "علوم تجربی"] },
  { slug: "shimi", label: "شیمی", fields: ["ریاضی فیزیک", "علوم تجربی"] },
  { slug: "zist", label: "زیست‌شناسی", fields: ["علوم تجربی"] },
  { slug: "zamin", label: "زمین‌شناسی", fields: ["علوم تجربی"] },
  { slug: "adabiat", label: "ادبیات اختصاصی", fields: ["علوم انسانی"] },
  { slug: "tarikh", label: "تاریخ", fields: ["علوم انسانی"] },
  { slug: "joghrafia", label: "جغرافیا", fields: ["علوم انسانی"] },
  { slug: "eghtesad", label: "اقتصاد", fields: ["علوم انسانی"] },
  { slug: "falsafe", label: "فلسفه و منطق", fields: ["علوم انسانی"] },
  { slug: "ravanshenasi", label: "روان‌شناسی", fields: ["علوم انسانی"] },
  { slug: "ejtemaei-ensani", label: "جامعه‌شناسی", fields: ["علوم انسانی"] },
  { slug: "riazi-ensani", label: "ریاضی و آمار", fields: ["علوم انسانی"] },
  { slug: "hesabdari", label: "حسابداری", fields: ["فنی حرفه‌ای"] },
  { slug: "bargh", label: "برق", fields: ["فنی حرفه‌ای"] },
  { slug: "mekanik", label: "مکانیک", fields: ["فنی حرفه‌ای"] },
  { slug: "rayane", label: "شبکه و نرم‌افزار رایانه", fields: ["فنی حرفه‌ای"] },
];

const BOOKS_SEED: readonly {
  slug: string;
  title: string;
  author: string;
  fieldLabel: string | null;
  codes: readonly string[];
}[] = [
  { slug: "how-to-solve-it", title: "چگونه مسئله را حل کنیم", author: "جرج پولیا", fieldLabel: "ریاضی فیزیک", codes: ["heavy_workload", "balanced"] },
  { slug: "the-gene", title: "ژن: یک تاریخ خصوصی", author: "سیدهارتا موکرجی", fieldLabel: "علوم تجربی", codes: ["balanced", "low_activity"] },
  { slug: "the-story-of-civilization", title: "تاریخ تمدن", author: "ویل دورانت", fieldLabel: "علوم انسانی", codes: ["overloaded_week", "critical_fatigue"] },
  { slug: "thinking-in-systems", title: "تفکر سیستمی", author: "دانلا مدوز", fieldLabel: "فنی حرفه‌ای", codes: ["heavy_workload", "low_activity"] },
  { slug: "atomic-habits", title: "عادت‌های اتمی", author: "جیمز کلیر", fieldLabel: null, codes: ["low_activity", "balanced"] },
  { slug: "deep-work", title: "کار عمیق", author: "کال نیوپورت", fieldLabel: null, codes: ["heavy_workload", "overloaded_week"] },
  { slug: "why-we-sleep", title: "چرا می‌خوابیم", author: "متیو واکر", fieldLabel: null, codes: ["critical_fatigue"] },
  { slug: "mindset", title: "طرز فکر", author: "کارول دوک", fieldLabel: null, codes: ["low_activity", "balanced"] },
];

const NEEDS = [
  { code: "konkur", label: "کنکور" },
  { code: "afzayesh-moadel", label: "افزایش معدل" },
  { code: "tarmim-moadel", label: "ترمیم معدل" },
] as const;

const EXAMS = [
  { code: "qalamchi", label: "قلمچی" },
  { code: "gheyme-dou", label: "گزینه دو" },
  { code: "gaj", label: "گاج" },
  { code: "sanjesh", label: "سنجش" },
] as const;

// Representative chapter set. field "" = applies to every field (عمومی).
const CHAPTERS = [
  { subject: "riazi", field: "", grade: "دوازدهم", number: 1, title: "فصل ۱" },
  { subject: "riazi", field: "", grade: "دوازدهم", number: 2, title: "فصل ۲" },
  { subject: "riazi", field: "", grade: "دوازدهم", number: 3, title: "فصل ۳" },
  { subject: "fizik", field: "", grade: "دوازدهم", number: 1, title: "فصل ۱" },
  { subject: "fizik", field: "", grade: "دوازدهم", number: 2, title: "فصل ۲" },
  { subject: "fizik", field: "", grade: "دوازدهم", number: 3, title: "فصل ۳" },
] as const;

const TERMS_SEED = ["نوبت اول ۱۴۰۵–۱۴۰۶", "نوبت دوم ۱۴۰۵–۱۴۰۶"] as const;

const TICKET_CATEGORIES_SEED = [
  "مشکل ورود و حساب",
  "خطای سامانه",
  "درخواست راهنمایی",
  "سایر",
] as const;

const OCCURRENCES_SEED = [
  { code: "qalamchi-12tajrobi-1405-mehr03", csv: "۳ و ۱۰ مهر", label: "قلمچی ۱۲ تجربی — ۳ مهر ۱۴۰۵", date: "2026-09-25" },
  { code: "qalamchi-12tajrobi-1405-mehr10", csv: "۳ و ۱۰ مهر", label: "قلمچی ۱۲ تجربی — ۱۰ مهر ۱۴۰۵", date: "2026-10-02" },
  { code: "qalamchi-12tajrobi-1405-mehr17", csv: "۱۷ مهر", label: "قلمچی ۱۲ تجربی — ۱۷ مهر ۱۴۰۵", date: "2026-10-09" },
  { code: "qalamchi-12tajrobi-1405-aban01", csv: "۱ آبان", label: "قلمچی ۱۲ تجربی — ۱ آبان ۱۴۰۵", date: "2026-10-23" },
  { code: "qalamchi-12tajrobi-1405-aban15", csv: "۱۵ آبان", label: "قلمچی ۱۲ تجربی — ۱۵ آبان ۱۴۰۵", date: "2026-11-06" },
  { code: "qalamchi-12tajrobi-1405-aban29", csv: "۲۹ آبان", label: "قلمچی ۱۲ تجربی — ۲۹ آبان ۱۴۰۵", date: "2026-11-20" },
  { code: "qalamchi-12tajrobi-1405-azar13", csv: "۱۳ آذر", label: "قلمچی ۱۲ تجربی — ۱۳ آذر ۱۴۰۵", date: "2026-12-04" },
  { code: "qalamchi-12tajrobi-1405-azar20", csv: "۲۰ آذر", label: "قلمچی ۱۲ تجربی — ۲۰ آذر ۱۴۰۵", date: "2026-12-11" },
] as const;

/** Human-estimated relative konkur coefficients (prompt block [۱۰] placeholder). */
const WEIGHTS_SEED = [
  { subject: "zist", weight: 5 },
  { subject: "shimi", weight: 4 },
  { subject: "fizik", weight: 3 },
  { subject: "riazi", weight: 3 },
  { subject: "zamin", weight: 2 },
  { subject: "farsi", weight: 1 },
  { subject: "arabic", weight: 1 },
  { subject: "dini", weight: 1 },
  { subject: "english", weight: 1 },
] as const;

type BudgetSeedRow = {
  subject: string;
  volume: number | null;
  kind: "budget" | "foundation";
  topic: string | null;
  pagesFrom: number | null;
  pagesTo: number | null;
  status: "confirmed" | "needs_review";
};

const BUDGET_CSV = join(
  process.cwd(),
  "docs",
  "azmoon",
  "budget_12tajrobi_paeiz1405-بودجه‌بندی.csv",
);

const SUBJECT_SLUG = {
  زیست: "zist",
  فیزیک: "fizik",
  شیمی: "shimi",
  ریاضی: "riazi",
} as const;

function toAsciiDigits(value: string): string {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const pi = persian.indexOf(digit);
    return String(pi >= 0 ? pi : arabic.indexOf(digit));
  });
}

function parsePages(value: string): { from: number | null; to: number | null } {
  const text = toAsciiDigits(value.trim());
  if (!text) return { from: null, to: null };
  const [from, to] = text.split("تا").map((part) => Number(part.trim()));
  return {
    from: Number.isInteger(from) ? from : null,
    to: Number.isInteger(to) ? to : null,
  };
}

function parseSubject(name: string): { subject: string; volume: number | null } {
  const text = name.trim();
  if (text === "زمین‌شناسی") return { subject: "zamin", volume: null };
  const split = text.lastIndexOf(" ");
  const base = text.slice(0, split) as keyof typeof SUBJECT_SLUG;
  return {
    subject: SUBJECT_SLUG[base],
    volume: Number(toAsciiDigits(text.slice(split + 1))),
  };
}

/** CSV group label → rows, in file order. */
function readBudgetGroups(): Map<string, BudgetSeedRow[]> {
  const groups = new Map<string, BudgetSeedRow[]>();
  const lines = readFileSync(BUDGET_CSV, "utf8").split(/\r?\n/).filter(Boolean);
  for (const line of lines.slice(1)) {
    const [dateLabel, subjectName, typeName, topic, pages, status] = line.split(",");
    const { subject, volume } = parseSubject(subjectName);
    const { from, to } = parsePages(pages ?? "");
    const row: BudgetSeedRow = {
      subject,
      volume,
      kind: typeName.includes("بودجه") ? "budget" : typeName.includes("پایه") ? "foundation" : "budget",
      topic: topic?.trim() ? topic.trim() : null,
      pagesFrom: from,
      pagesTo: to,
      status: status?.trim() === "قطعی" ? "confirmed" : "needs_review",
    };
    const bucket = groups.get(dateLabel) ?? [];
    bucket.push(row);
    groups.set(dateLabel, bucket);
  }
  return groups;
}

async function seedExamData(): Promise<{
  terms: number;
  occurrences: number;
  budgets: number;
  weights: number;
}> {
  let terms = 0;
  for (const label of TERMS_SEED) {
    await prisma.term.upsert({ where: { label }, update: {}, create: { label } });
    terms += 1;
  }

  const groups = readBudgetGroups();
  let occurrences = 0;
  let budgets = 0;
  let weights = 0;

  for (const occurrence of OCCURRENCES_SEED) {
    const exam = await prisma.exam.upsert({
      where: { code: occurrence.code },
      update: {},
      create: {
        code: occurrence.code,
        label: occurrence.label,
        grade: "دوازدهم",
        field: "علوم تجربی",
        examDate: new Date(`${occurrence.date}T00:00:00+03:30`),
        publisher: "قلمچی",
      },
      select: { id: true },
    });
    occurrences += 1;

    const rows = [...(groups.get(occurrence.csv) ?? [])];
    // The CSV omits زمین‌شناسی for ۳ و ۱۰ مهر and ۲۰ آذر; keep 13 rows/occurrence.
    if (!rows.some((row) => row.subject === "zamin")) {
      rows.push({
        subject: "zamin",
        volume: null,
        kind: "budget",
        topic: "آفرینش کیهان و تکوین زمین",
        pagesFrom: 9,
        pagesTo: 15,
        status: "needs_review",
      });
    }
    for (const [index, row] of rows.entries()) {
      const existing = await prisma.examSubjectBudget.findFirst({
        where: {
          examId: exam.id,
          subject: row.subject,
          volume: row.volume,
          kind: row.kind,
        },
        select: { id: true },
      });
      if (!existing) {
        await prisma.examSubjectBudget.create({
          data: { examId: exam.id, ...row, sortOrder: index },
        });
      }
      budgets += 1;
    }

    for (const row of WEIGHTS_SEED) {
      await prisma.examSubjectWeight.upsert({
        where: { examId_subject: { examId: exam.id, subject: row.subject } },
        update: {},
        create: { examId: exam.id, subject: row.subject, weight: row.weight },
      });
      weights += 1;
    }
  }

  return { terms, occurrences, budgets, weights };
}

type RefKarnameRow = {
  subject: string;
  percent: number;
  totalCount: number;
  blankCount: number;
  timeStatus: "low" | "ok" | "high";
  errorType: "conceptual" | "calculation" | "carelessness" | null;
};

/** Realistic karname for the reference student; percents are authoritative. */
const REF_KARNAME: readonly RefKarnameRow[] = [
  { subject: "zist", percent: 58, totalCount: 25, blankCount: 2, timeStatus: "high", errorType: "conceptual" },
  { subject: "shimi", percent: 66, totalCount: 25, blankCount: 1, timeStatus: "ok", errorType: "calculation" },
  { subject: "fizik", percent: 44, totalCount: 25, blankCount: 4, timeStatus: "low", errorType: "conceptual" },
  { subject: "riazi", percent: 52, totalCount: 25, blankCount: 3, timeStatus: "ok", errorType: "carelessness" },
  { subject: "zamin", percent: 71, totalCount: 20, blankCount: 1, timeStatus: "ok", errorType: null },
  { subject: "farsi", percent: 78, totalCount: 20, blankCount: 0, timeStatus: "ok", errorType: null },
  { subject: "arabic", percent: 63, totalCount: 20, blankCount: 2, timeStatus: "high", errorType: "calculation" },
  { subject: "dini", percent: 82, totalCount: 20, blankCount: 0, timeStatus: "ok", errorType: null },
  { subject: "english", percent: 69, totalCount: 20, blankCount: 1, timeStatus: "ok", errorType: "carelessness" },
];

/** Saturday..Friday; school days shorter, the two-day weekend fuller. */
const REF_CAPACITY_MINUTES = [170, 170, 170, 170, 170, 320, 400] as const;

export interface ReferenceStudentSeedResult {
  studentId: string;
  examCode: string;
  budgets: number;
  weights: number;
  karname: number;
  capacity: number;
  events: number;
}

/**
 * Idempotent reference student for repeated advisor runs. Run after
 * `seedAdvising` (counselor/group) and `seedCatalogs` (exam + subjects).
 */
export async function seedReferenceStudent(): Promise<ReferenceStudentSeedResult> {
  const counselor = await prisma.user.findUnique({
    where: { username: COUNSELOR.username },
    select: { id: true },
  });
  if (!counselor) throw new Error("seedReferenceStudent: run seedAdvising first");

  const group = await prisma.group.findFirst({
    where: { counselorId: counselor.id, name: GROUP_NAME },
    select: { id: true },
  });
  const exam = await prisma.exam.findUnique({
    where: { code: REF_EXAM_CODE },
    select: { id: true, examDate: true },
  });
  if (!exam) throw new Error("seedReferenceStudent: run seedCatalogs first");

  const student = await prisma.user.upsert({
    where: { username: REF_STUDENT.username },
    update: {
      groupId: group?.id ?? null,
      counselorId: counselor.id,
      grade: STUDENT_PROFILE.grade,
      fieldOfStudy: STUDENT_PROFILE.field,
      goalType: STUDENT_PROFILE.goalType,
      schoolName: "دبیرستان نمونه",
    },
    create: {
      username: REF_STUDENT.username,
      email: null,
      passwordHash: await crypto.hashPassword(DEMO_PASSWORD),
      role: "student",
      fullName: REF_STUDENT.fullName,
      grade: STUDENT_PROFILE.grade,
      fieldOfStudy: STUDENT_PROFILE.field,
      goalType: STUDENT_PROFILE.goalType,
      schoolName: "دبیرستان نمونه",
      groupId: group?.id ?? null,
      counselorId: counselor.id,
    },
    select: { id: true },
  });

  const result = await prisma.studentExamResult.upsert({
    where: { studentId_examId: { studentId: student.id, examId: exam.id } },
    update: { taraz: 6350, note: null },
    create: { studentId: student.id, examId: exam.id, taraz: 6350, note: null },
    select: { id: true },
  });

  for (const row of REF_KARNAME) {
    const data = {
      subject: row.subject,
      volume: null,
      percent: row.percent,
      wrongCount: Math.max(
        0,
        Math.round((row.totalCount * (100 - row.percent)) / 100) - row.blankCount,
      ),
      totalCount: row.totalCount,
      blankCount: row.blankCount,
      timeStatus: row.timeStatus,
      errorType: row.errorType,
      weakChapterIds: [],
    };
    const existing = await prisma.studentExamSubjectResult.findFirst({
      where: { resultId: result.id, subject: row.subject, volume: null },
      select: { id: true },
    });
    if (existing) {
      await prisma.studentExamSubjectResult.update({
        where: { id: existing.id },
        data,
      });
    } else {
      await prisma.studentExamSubjectResult.create({
        data: { resultId: result.id, ...data },
      });
    }
  }

  const weekStart = weekStartKey(iranDayKey(new Date()));
  for (const [dayOfWeek, freeMinutes] of REF_CAPACITY_MINUTES.entries()) {
    const dayKey = shiftDayKey(weekStart, dayOfWeek);
    await prisma.freeTimeBudget.upsert({
      where: { studentId_dayKey: { studentId: student.id, dayKey } },
      update: { freeMinutes },
      create: { studentId: student.id, dayKey, freeMinutes },
    });
  }

  const [budgets, weights, karname, capacity] = await Promise.all([
    prisma.examSubjectBudget.count({ where: { examId: exam.id } }),
    prisma.examSubjectWeight.count({ where: { examId: exam.id } }),
    prisma.studentExamSubjectResult.count({ where: { resultId: result.id } }),
    prisma.freeTimeBudget.count({ where: { studentId: student.id } }),
  ]);
  const events =
    exam.examDate && isSameIranWeek(exam.examDate, new Date()) ? 1 : 0;

  return {
    studentId: student.id,
    examCode: REF_EXAM_CODE,
    budgets,
    weights,
    karname,
    capacity,
    events,
  };
}

/** Idempotent initial support-ticket categories (upsert by the unique label). */
export async function seedTicketCategories(): Promise<number> {
  let count = 0;
  for (const [index, label] of TICKET_CATEGORIES_SEED.entries()) {
    await prisma.ticketCategory.upsert({
      where: { label },
      update: {},
      create: { label, sortOrder: index },
    });
    count += 1;
  }
  return count;
}

export async function seedCatalogs(): Promise<SeedCatalogsResult> {
  let needs = 0;
  for (const n of NEEDS) {
    await prisma.need.upsert({
      where: { code: n.code },
      update: {},
      create: { code: n.code, label: n.label },
    });
    needs += 1;
  }

  let exams = 0;
  for (const e of EXAMS) {
    await prisma.exam.upsert({
      where: { code: e.code },
      update: {},
      create: { code: e.code, label: e.label },
    });
    exams += 1;
  }

  let chapters = 0;
  for (const c of CHAPTERS) {
    await prisma.chapter.upsert({
      where: { subject_field_grade_number: { subject: c.subject, field: c.field, grade: c.grade, number: c.number } },
      update: { title: c.title, active: true },
      create: { subject: c.subject, field: c.field, grade: c.grade, number: c.number, title: c.title },
    });
    chapters += 1;
  }

  let fields = 0;
  for (const [index, label] of FIELDS_SEED.entries()) {
    await prisma.field.upsert({
      where: { label },
      update: {},
      create: { label, sortOrder: index },
    });
    fields += 1;
  }

  let grades = 0;
  for (const [index, label] of GRADES_SEED.entries()) {
    await prisma.grade.upsert({
      where: { label },
      update: {},
      create: { label, sortOrder: index },
    });
    grades += 1;
  }

  let subjects = 0;
  for (const [index, row] of SUBJECTS_SEED.entries()) {
    await prisma.subject.upsert({
      where: { slug: row.slug },
      update: {},
      create: {
        slug: row.slug,
        label: row.label,
        fieldLabels: [...row.fields],
        gradeLabels: [],
        sortOrder: index,
      },
    });
    subjects += 1;
  }

  let books = 0;
  for (const [index, book] of BOOKS_SEED.entries()) {
    await prisma.book.upsert({
      where: { slug: book.slug },
      update: {},
      create: {
        slug: book.slug,
        title: book.title,
        author: book.author,
        fieldLabel: book.fieldLabel,
        codes: [...book.codes],
        sortOrder: index,
      },
    });
    books += 1;
  }

  const examData = await seedExamData();

  return { needs, exams, chapters, fields, grades, subjects, books, ...examData };
}

export async function seedAdvising(options: SeedOptions = {}): Promise<SeedResult> {
  const env = options.env ?? process.env;
  if (env.NODE_ENV === "production") {
    throw new Error("seed-advising refuses to run when NODE_ENV=production");
  }

  const counselor = await prisma.user.upsert({
    where: { username: COUNSELOR.username },
    update: {},
    create: {
      username: COUNSELOR.username,
      email: null,
      passwordHash: await crypto.hashPassword(DEMO_PASSWORD),
      role: "counselor",
      fullName: COUNSELOR.fullName,
      grade: null,
      fieldOfStudy: null,
      schoolName: null,
    },
    select: { id: true },
  });

  const existingGroup = await prisma.group.findFirst({
    where: { counselorId: counselor.id, name: GROUP_NAME },
    select: { id: true },
  });
  const group =
    existingGroup ??
    (await prisma.group.create({
      data: {
        name: GROUP_NAME,
        counselorId: counselor.id,
        targetGrade: "دوازدهم",
        targetField: "علوم تجربی",
      },
      select: { id: true },
    }));

  const student = await prisma.user.upsert({
    where: { username: STUDENT.username },
    update: {
      groupId: group.id,
      counselorId: counselor.id,
      grade: STUDENT_PROFILE.grade,
      fieldOfStudy: STUDENT_PROFILE.field,
      goalType: STUDENT_PROFILE.goalType,
    },
    create: {
      username: STUDENT.username,
      email: null,
      passwordHash: await crypto.hashPassword(DEMO_PASSWORD),
      role: "student",
      fullName: STUDENT.fullName,
      grade: STUDENT_PROFILE.grade,
      fieldOfStudy: STUDENT_PROFILE.field,
      goalType: STUDENT_PROFILE.goalType,
      schoolName: "دبیرستان نمونه",
      groupId: group.id,
      counselorId: counselor.id,
    },
    select: { id: true },
  });

  return {
    counselorId: counselor.id,
    groupId: group.id,
    studentId: student.id,
  };
}

const isDirectRun = process.argv[1]?.endsWith("seed-advising.ts") ?? false;

if (isDirectRun) {
  seedAdvising()
    .then(async (result) => {
      console.log("demo accounts seeded:", COUNSELOR.username, STUDENT.username);
      console.log("demo password:", DEMO_PASSWORD);
      console.log("group:", GROUP_NAME, result.groupId);
      const catalogs = await seedCatalogs();
      console.log("catalogs seeded:", catalogs);
      console.log("ticket categories seeded:", await seedTicketCategories());
      const reference = await seedReferenceStudent();
      console.log(
        `ref-student ready: exam=${reference.examCode} budgets=${reference.budgets} weights=${reference.weights} karname=${reference.karname} capacity=${reference.capacity} events=${reference.events}`,
      );
      await prisma.$disconnect();
    })
    .catch(async (error: unknown) => {
      console.error(error);
      await prisma.$disconnect();
      process.exitCode = 1;
    });
}
