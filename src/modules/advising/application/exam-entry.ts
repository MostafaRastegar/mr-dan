/**
 * Student karname entry: exam list scoped to the actor's grade/field, the
 * budget rows of the picked occurrence, and the chapters weak marks may use.
 *
 * Weak chapters are always ⊆ the chapters implied by that exam's budget rows
 * and never more than `WEAK_CHAPTERS_MAX`, enforced server-side.
 */

import { hasCapability } from "@/modules/advising/domain/capabilities";
import { subjectLabelMap } from "@/modules/advising/domain/catalog";
import {
  ExamOutOfProfileError,
  ForbiddenError,
  NotFoundError,
  TooManyWeakChaptersError,
  ValidationError,
  WeakChapterOutOfScopeError,
} from "@/modules/advising/domain/errors";
import {
  WEAK_CHAPTERS_MAX,
  type ExamBudgetRow,
  type ExamChapterOption,
  type ExamEntryView,
  type ExamOccurrence,
  type ExamResultSummary,
  type ExamSubjectResultRow,
} from "@/modules/advising/domain/models";
import type {
  CatalogRepositoryPort,
  ChapterRepositoryPort,
  ExamBudgetRepositoryPort,
  ExamEntryRepositoryPort,
  UserRepositoryPort,
} from "@/modules/advising/domain/ports";
import type { Actor } from "./planning-access";

/** Seed assumption (OQ-5): volume 1/2/3 = دهم/یازدهم/دوازدهم. */
const VOLUME_GRADE: Record<number, string> = {
  1: "دهم",
  2: "یازدهم",
  3: "دوازدهم",
};

/** Budget-scoped chapters: volume 1/2/3 maps to its grade; null = all exam grades. */
export async function chaptersForExam(
  exam: ExamOccurrence,
  budgets: readonly ExamBudgetRow[],
  chapters: ChapterRepositoryPort,
): Promise<ExamChapterOption[]> {
  const byId = new Map<string, ExamChapterOption>();
  for (const row of budgets) {
    const grade = row.volume === null ? exam.grade : VOLUME_GRADE[row.volume];
    if (!grade) continue;
    const rows = await chapters.listForSubject({
      subject: row.subject,
      grade,
      field: exam.field,
    });
    for (const chapter of rows) {
      byId.set(chapter.id, {
        id: chapter.id,
        subject: chapter.subject,
        grade: chapter.grade,
        title: chapter.title,
      });
    }
  }
  return [...byId.values()];
}

export class GetExamEntryUseCase {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly budgets: ExamBudgetRepositoryPort,
    private readonly entries: ExamEntryRepositoryPort,
    private readonly chapters: ChapterRepositoryPort,
    private readonly catalogs: CatalogRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    examId?: string | null;
  }): Promise<ExamEntryView> {
    if (!hasCapability(input.actor.role, "exam:read")) throw new ForbiddenError();

    const user = await this.users.findById(input.actor.id);
    if (!user) throw new NotFoundError("user");

    const subjectLabels = subjectLabelMap(await this.catalogs.listSubjectLabels());

    if (!user.grade || !user.fieldOfStudy) {
      return { exams: [], selected: null, profileIncomplete: true, subjectLabels };
    }

    const exams = await this.budgets.listOccurrences({
      grade: user.grade,
      field: user.fieldOfStudy,
    });
    // The form opens only for an explicitly requested exam; the page owns
    // create/edit mode, so there is no implicit "first exam" selection.
    const exam = input.examId
      ? exams.find((row) => row.id === input.examId)
      : null;
    if (!exam) return { exams, selected: null, profileIncomplete: false, subjectLabels };

    const data = await this.budgets.getForExam(exam.id);
    const budgets = data?.budgets ?? [];
    const chapters = await chaptersForExam(exam, budgets, this.chapters);
    const existing = await this.entries.findResult({
      studentId: user.id,
      examId: exam.id,
    });

    return {
      exams,
      selected: { exam, budgets, chapters, existing },
      profileIncomplete: false,
      subjectLabels,
    };
  }

}

/** The actor's own saved karnames; never another student's rows. */
export class ListExamResultsUseCase {
  constructor(private readonly entries: ExamEntryRepositoryPort) {}

  async execute(input: {
    actor: Actor;
    q?: string;
    status?: "withSubjects" | "totalsOnly";
  }): Promise<ExamResultSummary[]> {
    if (!hasCapability(input.actor.role, "exam:read")) throw new ForbiddenError();
    const q = input.q?.trim() || undefined;
    // Unknown status values degrade to "no filter", never an error.
    const status =
      input.status === "withSubjects" || input.status === "totalsOnly"
        ? input.status
        : undefined;
    return this.entries.listResults(input.actor.id, { q, status });
  }
}

export class SaveExamEntryUseCase {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly entries: ExamEntryRepositoryPort,
    private readonly budgets: ExamBudgetRepositoryPort,
    private readonly chapters: ChapterRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    examId: string;
    taraz: number;
    note: string | null;
    rows: readonly ExamSubjectResultRow[];
  }): Promise<{ resultId: string }> {
    if (
      !hasCapability(input.actor.role, "exam:write") ||
      input.actor.role !== "student"
    ) {
      throw new ForbiddenError();
    }
    if (!input.examId) throw new ValidationError("exam");
    if (!Number.isInteger(input.taraz) || input.taraz < 0 || input.taraz > 10000) {
      throw new ValidationError("taraz");
    }

    const user = await this.users.findById(input.actor.id);
    if (!user) throw new NotFoundError("user");

    const data = await this.budgets.getForExam(input.examId);
    if (!data) throw new NotFoundError("exam");
    if (
      !user.grade ||
      !user.fieldOfStudy ||
      data.exam.grade !== user.grade ||
      data.exam.field !== user.fieldOfStudy
    ) {
      throw new ExamOutOfProfileError();
    }
    const allowed = new Set(
      (await chaptersForExam(data.exam, data.budgets, this.chapters)).map(
        (chapter) => chapter.id,
      ),
    );

    const seen = new Set<string>();
    for (const row of input.rows) {
      const key = `${row.subject}|${row.volume ?? "all"}`;
      if (seen.has(key)) throw new ValidationError("duplicate");
      seen.add(key);

      if (!Number.isInteger(row.percent) || row.percent < 0 || row.percent > 100) {
        throw new ValidationError("percent");
      }
      if (
        row.totalCount !== null &&
        row.wrongCount !== null &&
        row.wrongCount > row.totalCount
      ) {
        throw new ValidationError("wrongCount");
      }
      if (
        row.totalCount !== null &&
        row.blankCount !== null &&
        row.blankCount > row.totalCount
      ) {
        throw new ValidationError("blankCount");
      }
      if (row.weakChapterIds.length > WEAK_CHAPTERS_MAX) {
        throw new TooManyWeakChaptersError();
      }
      for (const chapterId of row.weakChapterIds) {
        if (!allowed.has(chapterId)) throw new WeakChapterOutOfScopeError();
      }
    }

    return this.entries.saveResult({
      studentId: input.actor.id,
      examId: input.examId,
      taraz: input.taraz,
      note: input.note,
      rows: input.rows,
    });
  }
}
