/**
 * ۵.۱۱ prompt mapper — pure, byte-stable, network-free.
 *
 * The use case assembles `AdvisorContext` from recorded rows; this file only
 * formats. Every block keeps its Persian label. Missing data is never guessed:
 * the block is replaced by «داده در دسترس نیست» and listed in `missingBlocks`.
 * `assertAdvisorEligible` is the M1 refusal the generation path runs first.
 */

import { ValidationError } from "@/modules/advising/domain/errors";
import {
  goalLabel,
  type ExamBudgetKind,
  type ExamBudgetStatus,
} from "@/modules/advising/domain/models";
import { ChatPromptTemplate } from "@langchain/core/prompts";

import {
  MISSING_BLOCK_TEXT,
  PROMPT_BLOCK_LABELS,
  PROMPT_HEADER,
  PROMPT_MACHINE_SPEC,
} from "./prompt-template";

export interface AdvisorBudgetLine {
  subject: string;
  subjectLabel: string;
  topic: string | null;
  pagesFrom: number | null;
  pagesTo: number | null;
  volume: number | null;
  kind: ExamBudgetKind;
  status: ExamBudgetStatus;
}

export interface AdvisorContext {
  profile: {
    fullName: string;
    grade: string | null;
    fieldOfStudy: string | null;
    schoolName: string | null;
    goalType: string | null;
    lastTaraz: number | null;
  };
  targetExam: {
    label: string;
    examDate: Date | null;
    daysRemaining: number | null;
    budgets: AdvisorBudgetLine[];
    weights: { subject: string; label: string; weight: number }[];
  } | null;
  karname: {
    label: string;
    examDate: Date | null;
    taraz: number;
    rows: {
      subject: string;
      subjectLabel: string;
      percent: number;
      wrongCount: number | null;
      totalCount: number | null;
      blankCount: number | null;
      weakChapters: string[];
    }[];
  } | null;
  /** Saturday..Friday free minutes; null when the week budget was not read. */
  capacity: { dayOfWeek: number; freeMinutes: number }[] | null;
  /** Block [۸]: honest speed summary from the latest karname; null without it. */
  testSpeed: {
    subjectLabel: string;
    answered: number;
    total: number;
    percent: number;
  }[] | null;
  events: string[];
}

export interface BuiltPrompt {
  prompt: string;
  /** Persian labels of blocks rendered as «داده در دسترس نیست». */
  missingBlocks: string[];
}

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Every number in the prompt is Persian, matching the model's output rule. */
export function fa(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => FA_DIGITS[Number(digit)]);
}

export const DAY_LABELS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
] as const;

function dateLabel(date: Date | null): string {
  return date ? fa(date.toISOString().slice(0, 10)) : MISSING_BLOCK_TEXT;
}

function pagesLabel(line: AdvisorBudgetLine): string {
  if (line.topic) return line.topic;
  if (line.pagesFrom === null) return "—";
  const to = line.pagesTo === null ? line.pagesFrom : line.pagesTo;
  return `${fa(line.pagesFrom)} تا ${fa(to)}`;
}

function profileBlock(ctx: AdvisorContext): string {
  const p = ctx.profile;
  const grade = p.grade ?? MISSING_BLOCK_TEXT;
  const field = p.fieldOfStudy ?? MISSING_BLOCK_TEXT;
  return [
    `- پایه: ${grade}`,
    `- رشته: ${field}`,
    `- هدف: ${goalLabel(p.goalType)}`,
    `- مدرسه: ${p.schoolName ?? MISSING_BLOCK_TEXT}`,
    `- تراز آخرین آزمون: ${p.lastTaraz === null ? MISSING_BLOCK_TEXT : fa(p.lastTaraz)}`,
  ].join("\n");
}

function examBlock(exam: NonNullable<AdvisorContext["targetExam"]>): string {
  return [
    `- آزمون: ${exam.label}`,
    `- تاریخ: ${dateLabel(exam.examDate)}`,
    `- روز مانده: ${exam.daysRemaining === null ? MISSING_BLOCK_TEXT : fa(exam.daysRemaining)}`,
  ].join("\n");
}

const KIND_LABELS: Record<string, string | undefined> = {
  budget: "بودجه",
  foundation: "پایه",
};

function budgetBlock(lines: readonly AdvisorBudgetLine[]): string {
  const head = "| درس | مبحث | صفحات | جلد | نوع | وضعیت |";
  const rule = "|---|---|---|---|---|---|";
  const rows = lines.map((line) => {
    const status = line.status === "confirmed" ? "تأییدشده" : "نیازمند بازبینی";
    return `| ${line.subjectLabel} | ${line.topic ?? "—"} | ${pagesLabel(line)} | ${
      line.volume === null ? "—" : fa(line.volume)
    } | ${KIND_LABELS[line.kind] ?? "—"} | ${status} |`;
  });
  return [head, rule, ...rows].join("\n");
}

function karnameBlock(
  karname: NonNullable<AdvisorContext["karname"]>,
): string {
  const head = "| درس | درصد | غلط/کل | نزده | فصل ضعیف |";
  const rule = "|---|---|---|---|---|";
  const rows = karname.rows.map((row) => {
    const wrong =
      row.wrongCount === null || row.totalCount === null
        ? "—"
        : `${fa(row.wrongCount)}/${fa(row.totalCount)}`;
    const blank = row.blankCount === null ? "—" : fa(row.blankCount);
    const weak = row.weakChapters.length > 0 ? row.weakChapters.join("، ") : "—";
    return `| ${row.subjectLabel} | ${fa(row.percent)} | ${wrong} | ${blank} | ${weak} |`;
  });
  return [
    `- آزمون: ${karname.label} (${dateLabel(karname.examDate)})`,
    `- تراز: ${fa(karname.taraz)}`,
    "",
    head,
    rule,
    ...rows,
  ].join("\n");
}

function capacityBlock(
  capacity: NonNullable<AdvisorContext["capacity"]>,
): string {
  return capacity
    .slice()
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
    .map((day) => `- ${DAY_LABELS[day.dayOfWeek]}: ${fa(day.freeMinutes)} دقیقه`)
    .join("\n");
}

function testSpeedBlock(
  lines: NonNullable<AdvisorContext["testSpeed"]>,
): string {
  return lines
    .map(
      (line) =>
        `- ${line.subjectLabel}: ${fa(line.answered)} از ${fa(line.total)} تست پاسخ‌داده، درصد ${fa(line.percent)}`,
    )
    .join("\n");
}

function weightsBlock(
  weights: NonNullable<AdvisorContext["targetExam"]>["weights"],
): string {
  return weights
    .map((weight) => `- ${weight.label}: ${fa(weight.weight)}`)
    .join("\n");
}

function renderSection(index: number, body: string | null): string {
  const label = PROMPT_BLOCK_LABELS[index];
  return `## ${label}\n${body ?? MISSING_BLOCK_TEXT}`;
}

/** Header + block body as one system message; the JSON spec stays a plain tail. */
const ADVISOR_TEMPLATE = ChatPromptTemplate.fromMessages([
  ["system", `${PROMPT_HEADER}\n{blocks}`],
]);

/**
 * Assemble the prompt. Missing data is dropped-and-listed, never fabricated.
 * The target exam is only required by `assertAdvisorEligible`, so the mapper
 * itself can always produce a diagnostic prompt.
 */
export async function buildPrompt(ctx: AdvisorContext): Promise<BuiltPrompt> {
  const missingBlocks: string[] = [];
  const sections: Array<string | null> = Array.from({ length: 10 }, () => null);

  sections[0] = profileBlock(ctx);

  if (ctx.targetExam) {
    sections[1] = examBlock(ctx.targetExam);
    if (ctx.targetExam.budgets.length > 0) {
      sections[2] = budgetBlock(ctx.targetExam.budgets);
    } else {
      missingBlocks.push(PROMPT_BLOCK_LABELS[2]);
    }
    if (ctx.targetExam.weights.length > 0) {
      sections[9] = weightsBlock(ctx.targetExam.weights);
    } else {
      missingBlocks.push(PROMPT_BLOCK_LABELS[9]);
    }
  } else {
    missingBlocks.push(PROMPT_BLOCK_LABELS[1], PROMPT_BLOCK_LABELS[2]);
  }

  if (ctx.karname) {
    sections[3] = karnameBlock(ctx.karname);
  } else {
    missingBlocks.push(PROMPT_BLOCK_LABELS[3]);
  }

  // Blocks [۵][۷] have no source in this phase; the labels stay visible.
  missingBlocks.push(PROMPT_BLOCK_LABELS[4], PROMPT_BLOCK_LABELS[6]);

  if (ctx.capacity && ctx.capacity.length > 0) {
    sections[5] = capacityBlock(ctx.capacity);
  } else {
    missingBlocks.push(PROMPT_BLOCK_LABELS[5]);
  }

  if (ctx.testSpeed && ctx.testSpeed.length > 0) {
    sections[7] = testSpeedBlock(ctx.testSpeed);
  } else {
    missingBlocks.push(PROMPT_BLOCK_LABELS[7]);
  }

  sections[8] = ctx.events.length > 0 ? ctx.events.map((e) => `- ${e}`).join("\n") : null;
  if (!sections[8]) missingBlocks.push(PROMPT_BLOCK_LABELS[8]);

  const body = sections.map((section, index) => renderSection(index, section)).join("\n\n");
  const [message] = await ADVISOR_TEMPLATE.formatMessages({ blocks: body });
  const prompt = `${String(message.content)}\n\n${PROMPT_MACHINE_SPEC}`;
  return { prompt, missingBlocks };
}

/** M1: no target exam or no budget rows means the advisor must refuse. */
export function assertAdvisorEligible(ctx: AdvisorContext): void {
  if (!ctx.targetExam || ctx.targetExam.budgets.length === 0) {
    throw new ValidationError("no_target_exam");
  }
}
