/**
 * ۵.۱۱ plan generation: generate → parse → apply, and the explicit batch.
 *
 * Hard invariant: the apply step is the only `StudyPlan*` writer in the whole
 * module. It runs behind `plan:write` + counselor-of-record and replaces the
 * entries in one transaction. A model/parse failure records a `failed` proposal
 * and writes zero plan rows. The batch is a bounded, explicit button (no
 * scheduler): ≤ 10 students per run, chunks of 5, failures isolated per student.
 */

import { hasCapability } from "@/modules/advising/domain/capabilities";
import {
  AppError,
  ForbiddenError,
  NotFoundError,
  PlanModelError,
  ValidationError,
} from "@/modules/advising/domain/errors";
import { iranDayKey, shiftDayKey, weekStartKey } from "@/modules/advising/domain/day-key";
import type {
  ExamBudgetRow,
  ExamResultDetail,
  ProposedEntry,
  StudentSummary,
  SubjectRow,
} from "@/modules/advising/domain/models";
import type {
  CatalogRepositoryPort,
  ExamBudgetRepositoryPort,
  ExamEntryRepositoryPort,
  PlanModelPort,
  ProposalRepositoryPort,
  StudyPlanRepositoryPort,
  UserRepositoryPort,
} from "@/modules/advising/domain/ports";
import {
  assertCounselorOfStudent,
  type Actor,
} from "@/modules/advising/application/planning-access";
import type { DayBudget, GetDayBudgetUseCase } from "@/modules/advising/application/free-time";
import { env } from "@/shared/env";
import { logger } from "@/shared/logger";

import {
  assertAdvisorEligible,
  buildPrompt,
  type AdvisorContext,
} from "./prompt-mapper";
import { parseProposedPlan } from "./proposal-parse";

export const BATCH_LIMIT = 10;
export const BATCH_CHUNK_SIZE = 5;

export type BatchFailure = { studentId: string; reason: string };

export type BatchGenerationSummary = {
  generated: number;
  failed: BatchFailure[];
  /** Eligible students left after this run (cap is 10 per click). */
  remaining: number;
};

export interface BatchGeneration {
  /** Cheap read for the dashboard card; never generates. */
  remaining(input: { actor: Actor }): Promise<number>;
  execute(input: { actor: Actor }): Promise<BatchGenerationSummary>;
}

export type GenerateStudentPlanResult = {
  status: "applied";
  entries: ProposedEntry[];
  proposalId: string;
  missingBlocks: string[];
};

type Users = Pick<UserRepositoryPort, "findById" | "listAssignableStudents">;
type Exams = Pick<ExamEntryRepositoryPort, "listResultsWithRows">;
type Budgets = Pick<ExamBudgetRepositoryPort, "listForExams">;
type Catalogs = Pick<CatalogRepositoryPort, "listSubjects">;
type FreeTime = Pick<GetDayBudgetUseCase, "execute">;
type Plans = Pick<StudyPlanRepositoryPort, "replacePlanEntries">;

function reasonOf(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "خطای غیرمنتظره";
}

/** Log-safe error class: the AppError code when known, else the constructor name. */
function errorTypeOf(error: unknown): string {
  if (error instanceof AppError) return error.code;
  if (error instanceof Error) return error.name;
  return "unknown";
}

/** English + Persian retry hint; never prompt text, never provider internals. */
function retryFeedbackFor(error: unknown): string {
  const detail = error instanceof Error ? error.message : "invalid output";
  return [
    "Your previous reply was rejected by the plan validator; do not repeat it.",
    `Validator error: ${detail}`,
    'Reply with the complete machine plan JSON only: {"sessions":[{"day":"شنبه","subject":"<catalog label>","minutes":90,"tests":30,"topic":"<topic>","kind":"بودجه"}],"dayTotals":[{"day":"شنبه","minutes":90,"tests":30}]}. All seven days Saturday..Friday, one session or more per day, minutes 15..600; dayTotals must equal the per-day sums of the sessions (minutes and tests) exactly.',
    "پاسخ قبلی معتبر نبود؛ فقط JSON کامل «برنامه ماشینی» را با برچسب دقیق درس از بلوک [۳]، دقیقهٔ ۱۵ تا ۶۰۰، تعداد تست هر جلسه و جمع دقیقه/تست هر روز (dayTotals) دوباره تولید کن؛ هر هفت روز شنبه تا جمعه باید جلسه داشته باشد.",
  ].join("\n");
}

function subjectLabels(subjects: readonly SubjectRow[]): Map<string, string> {
  return new Map(subjects.map((subject) => [subject.slug, subject.label]));
}

function targetExam(
  detail: ExamResultDetail | null,
  budgets: ExamBudgetRow[],
  labels: Map<string, string>,
): NonNullable<AdvisorContext["targetExam"]> | null {
  if (!detail) return null;
  const daysRemaining = detail.examDate
    ? Math.max(
        0,
        Math.round(
          (detail.examDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000),
        ),
      )
    : null;
  return {
    label: detail.examLabel,
    examDate: detail.examDate,
    daysRemaining,
    budgets: budgets.map((budget) => ({
      subject: budget.subject,
      subjectLabel: labels.get(budget.subject) ?? budget.subject,
      topic: budget.topic,
      pagesFrom: budget.pagesFrom,
      pagesTo: budget.pagesTo,
      volume: budget.volume,
      kind: budget.kind,
      status: budget.status,
    })),
    weights: [] as NonNullable<AdvisorContext["targetExam"]>["weights"],
  };
}

export class GenerateStudentPlanUseCase {
  constructor(
    private readonly users: Users,
    private readonly exams: Exams,
    private readonly budgets: Budgets,
    private readonly catalogs: Catalogs,
    private readonly freeTime: FreeTime,
    private readonly plans: Plans,
    private readonly proposals: ProposalRepositoryPort,
    private readonly model: PlanModelPort,
  ) {}

  /** M1 eligibility without assembling the prompt: karname exam + budget rows. */
  async isEligible(studentId: string): Promise<boolean> {
    const details = await this.exams.listResultsWithRows(studentId);
    const latest = details[0];
    if (!latest) return false;
    const contexts = await this.budgets.listForExams([latest.examId]);
    return (contexts[0]?.budgets.length ?? 0) > 0;
  }

  async execute(input: {
    actor: Actor;
    studentId: string;
  }): Promise<GenerateStudentPlanResult> {
    await assertCounselorOfStudent(this.users, input.actor, input.studentId);
    const subjects = await this.catalogs.listSubjects();
    const context = await this.loadContext(input.actor, input.studentId, subjects);
    assertAdvisorEligible(context);
    const built = await buildPrompt(context);

    const startedAt = Date.now();
    // The human sees whether a real provider call happens: one start line per
    // generation, no prompt text and no secrets.
    logger.info(
      {
        service: "ai-advisor",
        studentId: input.studentId,
        counselorId: input.actor.id,
        model: env.LLM_MODEL,
      },
      "plan generation start",
    );

    const maxAttempts = Math.max(1, env.LLM_RETRY_ATTEMPTS);
    let rawOutput = "";
    let entries: ProposedEntry[] | null = null;
    let failure: unknown = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        rawOutput = await this.model.complete(
          built.prompt,
          attempt > 1 ? { retryFeedback: retryFeedbackFor(failure) } : undefined,
        );
        entries = parseProposedPlan(rawOutput, subjects);
        break;
      } catch (error) {
        failure = error;
        // Only a parse rejection is worth a re-prompt; transport errors have
        // already been retried inside the adapter.
        if (!(error instanceof ValidationError) || attempt === maxAttempts) {
          break;
        }
        logger.warn(
          {
            service: "ai-advisor",
            studentId: input.studentId,
            counselorId: input.actor.id,
            attempt,
            maxAttempts,
            reason: reasonOf(error),
          },
          "plan generation retry",
        );
      }
    }

    if (entries === null) {
      await this.recordFailure(input, rawOutput, built.missingBlocks, failure);
      logger.warn(
        {
          service: "ai-advisor",
          studentId: input.studentId,
          counselorId: input.actor.id,
          durationMs: Date.now() - startedAt,
          failureReason: reasonOf(failure),
          errorType: errorTypeOf(failure),
        },
        "plan generation failed",
      );
      throw failure instanceof AppError ? failure : new PlanModelError(failure);
    }

    await this.plans.replacePlanEntries({
      studentId: input.studentId,
      counselorId: input.actor.id,
      entries,
    });
    const proposal = await this.proposals.create({
      studentId: input.studentId,
      generatedBy: input.actor.id,
      status: "applied",
      rawOutput,
      failureReason: null,
      missingBlocks: built.missingBlocks,
      appliedAt: new Date(),
    });
    logger.info(
      {
        service: "ai-advisor",
        studentId: input.studentId,
        counselorId: input.actor.id,
        durationMs: Date.now() - startedAt,
        proposalId: proposal.id,
        entryCount: entries.length,
      },
      "plan generation succeeded",
    );
    return {
      status: "applied",
      entries,
      proposalId: proposal.id,
      missingBlocks: built.missingBlocks,
    };
  }

  private async recordFailure(
    input: { actor: Actor; studentId: string },
    rawOutput: string,
    missingBlocks: string[],
    error: unknown,
  ): Promise<void> {
    await this.proposals.create({
      studentId: input.studentId,
      generatedBy: input.actor.id,
      status: "failed",
      rawOutput,
      failureReason: reasonOf(error),
      missingBlocks,
      appliedAt: null,
    });
  }

  private async loadContext(
    actor: Actor,
    studentId: string,
    subjects: readonly SubjectRow[],
  ): Promise<AdvisorContext> {
    const owner = await this.users.findById(studentId);
    if (!owner || owner.role !== "student") {
      throw new NotFoundError("student");
    }
    const labels = subjectLabels(subjects);
    const details = await this.exams.listResultsWithRows(studentId);
    const latest = details[0] ?? null;
    const contexts = latest
      ? await this.budgets.listForExams([latest.examId])
      : [];
    const examContext = contexts[0] ?? null;

    const exam = targetExam(latest, examContext?.budgets ?? [], labels);
    if (exam && examContext) {
      exam.weights = examContext.weights.map((weight) => ({
        subject: weight.subject,
        label: labels.get(weight.subject) ?? weight.subject,
        weight: weight.weight,
      }));
    }

    const weekStart = weekStartKey(iranDayKey(new Date()));
    const capacity = await Promise.all(
      Array.from({ length: 7 }, (_, dayOfWeek) =>
        this.freeTime
          .execute({ actor, studentId, dayKey: shiftDayKey(weekStart, dayOfWeek) })
          .then((budget: DayBudget) => ({
            dayOfWeek,
            freeMinutes: budget.freeMinutes ?? budget.suggestedMinutes,
          })),
      ),
    ).catch(() => null);

    return {
      profile: {
        fullName: owner.fullName,
        grade: owner.grade,
        fieldOfStudy: owner.fieldOfStudy,
        schoolName: owner.schoolName,
        goalType: owner.goalType,
        lastTaraz: latest?.taraz ?? null,
      },
      targetExam: exam,
      karname: latest
        ? {
            label: latest.examLabel,
            examDate: latest.examDate,
            taraz: latest.taraz,
            rows: latest.rows.map((row) => ({
              subject: row.subject,
              subjectLabel: labels.get(row.subject) ?? row.subject,
              percent: row.percent,
              wrongCount: row.wrongCount,
              totalCount: row.totalCount,
              blankCount: row.blankCount,
              weakChapters: row.weakChapterIds,
            })),
          }
        : null,
      capacity,
      testSpeed: this.testSpeedFor(latest, labels),
      events: this.eventsFor(latest),
    };
  }

  /** Block [۸] from the karname: answered = total − blank, percent recorded. */
  private testSpeedFor(
    latest: ExamResultDetail | null,
    labels: Map<string, string>,
  ): AdvisorContext["testSpeed"] {
    if (!latest) return null;
    const lines = latest.rows.flatMap((row) => {
      if (row.totalCount === null) return [];
      return [
        {
          subjectLabel: labels.get(row.subject) ?? row.subject,
          answered: Math.max(0, row.totalCount - (row.blankCount ?? 0)),
          total: row.totalCount,
          percent: row.percent,
        },
      ];
    });
    return lines.length > 0 ? lines : null;
  }

  /** Deterministic, honest: only facts derivable in this phase. */
  private eventsFor(latest: ExamResultDetail | null): string[] {
    const events: string[] = [];
    if (latest?.examDate) {
      events.push(
        `آزمون هدف ${latest.examLabel} در ${iranDayKey(latest.examDate)} برگزار می‌شود.`,
      );
      events.push("روز اول هفته: تحلیل کارنامهٔ آزمون قبل.");
    }
    if (events.length === 0) events.push("هفتهٔ عادی بدون رویداد ثبت‌شده.");
    return events;
  }
}

function chunks<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    out.push(items.slice(index, index + size));
  }
  return out;
}

export class GeneratePlansBatchUseCase implements BatchGeneration {
  constructor(
    private readonly users: Pick<UserRepositoryPort, "listAssignableStudents">,
    private readonly generate: Pick<
      GenerateStudentPlanUseCase,
      "execute" | "isEligible"
    >,
    private readonly proposals: Pick<ProposalRepositoryPort, "listForStudent">,
  ) {}

  async remaining(input: { actor: Actor }): Promise<number> {
    const eligible = await this.eligible(input.actor);
    return eligible.length;
  }

  async execute(input: { actor: Actor }): Promise<BatchGenerationSummary> {
    const startedAt = Date.now();
    const eligible = await this.eligible(input.actor);
    const batch = eligible.slice(0, BATCH_LIMIT);
    let generated = 0;
    const failed: BatchFailure[] = [];
    logger.info(
      {
        service: "ai-advisor",
        counselorId: input.actor.id,
        eligibleCount: eligible.length,
        batchCount: batch.length,
      },
      "plan generation batch start",
    );

    for (const chunk of chunks(batch, BATCH_CHUNK_SIZE)) {
      const results = await Promise.allSettled(
        chunk.map((student) =>
          this.generate.execute({ actor: input.actor, studentId: student.id }),
        ),
      );
      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          generated += 1;
        } else {
          failed.push({
            studentId: chunk[index].id,
            reason: reasonOf(result.reason),
          });
        }
      });
    }

    const summary = {
      generated,
      failed,
      remaining: Math.max(0, eligible.length - batch.length),
    };
    logger.info(
      {
        service: "ai-advisor",
        counselorId: input.actor.id,
        durationMs: Date.now() - startedAt,
        generated: summary.generated,
        failedCount: summary.failed.length,
        remaining: summary.remaining,
      },
      "plan generation batch done",
    );
    return summary;
  }

  private async eligible(actor: Actor): Promise<StudentSummary[]> {
    if (actor.role !== "counselor" || !hasCapability(actor.role, "group:manage")) {
      throw new ForbiddenError();
    }
    // `listAssignableStudents` also returns unassigned students; generation is
    // own-students-only (`assertCounselorOfStudent` would reject the rest).
    const students = (await this.users.listAssignableStudents(actor.id)).filter(
      (student) => student.counselorId === actor.id,
    );
    // A student who already has an applied run is done; the cap covers the rest
    // on the next click instead of regenerating the same first ten forever.
    const checks = await Promise.all(
      students.map(async (student) => {
        if (await this.hasApplied(student.id).catch(() => true)) return false;
        return this.generate.isEligible(student.id).catch(() => false);
      }),
    );
    return students.filter((_, index) => checks[index]);
  }

  /** Newest proposal `applied` means the batch already generated this student. */
  private async hasApplied(studentId: string): Promise<boolean> {
    const rows = await this.proposals.listForStudent(studentId, 1);
    return rows[0]?.status === "applied";
  }
}
