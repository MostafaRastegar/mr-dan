/**
 * Admin exam-occurrence editors: create, metadata edit, budget rows, weights.
 *
 * Every entry point asserts `catalog:manage`; write paths validate at this
 * boundary and the repository only accepts domain-shaped rows. Form options
 * are always read from the DB catalogs, never free text, and the submitted
 * label is re-checked here because the form values are user input.
 */

import { hasCapability } from "@/modules/advising/domain/capabilities";
import {
  ExamCodeConflictError,
  ExamFieldInvalidError,
  ExamGradeInvalidError,
  ExamPublisherInvalidError,
  ExamScopeConflictError,
  ExamSubjectOutOfFieldError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/modules/advising/domain/errors";
import type {
  ExamBudgetRow,
  ExamBudgetRowInput,
  ExamEditor,
  ExamFormOptions,
  ExamOccurrence,
  ExamWeight,
} from "@/modules/advising/domain/models";
import type {
  CatalogRepositoryPort,
  ExamBudgetRepositoryPort,
} from "@/modules/advising/domain/ports";
import type { Actor } from "./planning-access";

function assertCatalogManage(actor: Actor): void {
  if (!hasCapability(actor.role, "catalog:manage")) throw new ForbiddenError();
}

function codePart(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "");
}

/** Occurrence metadata options; publishers are the legacy `Exam` catalog rows. */
async function loadFormOptions(
  budgets: ExamBudgetRepositoryPort,
  catalogs: CatalogRepositoryPort,
): Promise<ExamFormOptions> {
  const [publishers, grades, fields] = await Promise.all([
    budgets.listPublisherLabels(),
    catalogs.listGrades(),
    catalogs.listFields(),
  ]);
  return {
    publishers,
    grades: grades.map((row) => row.label),
    fields: fields.map((row) => row.label),
  };
}

/** Subjects that belong to `field`: empty `fieldLabels` means every field. */
async function allowedSubjectSlugs(
  catalogs: CatalogRepositoryPort,
  field: string,
): Promise<Set<string>> {
  const rows = await catalogs.listSubjectLabels();
  return new Set(
    rows
      .filter(
        (row) => row.fieldLabels.length === 0 || row.fieldLabels.includes(field),
      )
      .map((row) => row.slug),
  );
}

interface OccurrenceValues {
  label: string;
  publisher: string;
  grade: string;
  field: string;
  examDate: Date;
  volume: number | null;
}

async function requireOccurrenceValues(
  budgets: ExamBudgetRepositoryPort,
  catalogs: CatalogRepositoryPort,
  input: {
    label: string;
    publisher: string;
    grade: string;
    field: string;
    examDate: string;
    volume: number | null;
  },
): Promise<OccurrenceValues> {
  const label = input.label.trim();
  const publisher = input.publisher.trim();
  const grade = input.grade.trim();
  const field = input.field.trim();
  if (!label) throw new ValidationError("عنوان آزمون الزامی است");
  if (!publisher) throw new ValidationError("منتشرکننده الزامی است");
  if (!grade) throw new ValidationError("پایه الزامی است");
  if (!field) throw new ValidationError("رشته الزامی است");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.examDate)) {
    throw new ValidationError("تاریخ آزمون الزامی است");
  }
  if (input.volume !== null && ![1, 2, 3].includes(input.volume)) {
    throw new ValidationError("volume");
  }

  const examDate = new Date(`${input.examDate}T00:00:00+03:30`);
  if (Number.isNaN(examDate.getTime())) {
    throw new ValidationError("تاریخ آزمون معتبر نیست");
  }

  const options = await loadFormOptions(budgets, catalogs);
  if (!options.publishers.includes(publisher)) throw new ExamPublisherInvalidError();
  if (!options.grades.includes(grade)) throw new ExamGradeInvalidError();
  if (!options.fields.includes(field)) throw new ExamFieldInvalidError();

  return { label, publisher, grade, field, examDate, volume: input.volume };
}

export class ListExamFormOptionsUseCase {
  constructor(
    private readonly budgets: ExamBudgetRepositoryPort,
    private readonly catalogs: CatalogRepositoryPort,
  ) {}

  async execute(input: { actor: Actor }): Promise<ExamFormOptions> {
    assertCatalogManage(input.actor);
    return loadFormOptions(this.budgets, this.catalogs);
  }
}

export class CreateExamOccurrenceUseCase {
  constructor(
    private readonly budgets: ExamBudgetRepositoryPort,
    private readonly catalogs: CatalogRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    label: string;
    publisher: string;
    grade: string;
    field: string;
    examDate: string;
    volume: number | null;
  }): Promise<{ examId: string }> {
    assertCatalogManage(input.actor);

    const values = await requireOccurrenceValues(
      this.budgets,
      this.catalogs,
      input,
    );
    const code = [
      codePart(values.publisher),
      codePart(values.grade),
      input.examDate.replaceAll("-", ""),
    ].join("-");
    if (await this.budgets.findOccurrenceByCode(code)) {
      throw new ExamCodeConflictError();
    }

    const row = await this.budgets.createOccurrence({ code, ...values });
    return { examId: row.id };
  }
}

export class UpdateExamOccurrenceUseCase {
  constructor(
    private readonly budgets: ExamBudgetRepositoryPort,
    private readonly catalogs: CatalogRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    examId: string;
    label: string;
    publisher: string;
    grade: string;
    field: string;
    examDate: string;
    volume: number | null;
  }): Promise<{ examId: string }> {
    assertCatalogManage(input.actor);

    const data = await this.budgets.getForExam(input.examId);
    if (!data) throw new NotFoundError("exam");

    const values = await requireOccurrenceValues(
      this.budgets,
      this.catalogs,
      input,
    );

    // A field change must leave every existing subject valid for the new field,
    // otherwise budgets/weights would point at subjects outside the exam scope.
    if (data.exam.field !== values.field) {
      const allowed = await allowedSubjectSlugs(this.catalogs, values.field);
      const orphan = [...data.budgets, ...data.weights].some(
        (row) => !allowed.has(row.subject),
      );
      if (orphan) throw new ExamScopeConflictError();
    }

    const row = await this.budgets.updateOccurrence(input.examId, values);
    return { examId: row.id };
  }
}

export class ListExamOccurrencesUseCase {
  constructor(private readonly budgets: ExamBudgetRepositoryPort) {}

  async execute(input: { actor: Actor }): Promise<ExamOccurrence[]> {
    assertCatalogManage(input.actor);
    return this.budgets.listAll();
  }
}

export class GetExamEditorUseCase {
  constructor(
    private readonly budgets: ExamBudgetRepositoryPort,
    private readonly catalogs: CatalogRepositoryPort,
  ) {}

  async execute(input: { actor: Actor; examId: string }): Promise<ExamEditor> {
    assertCatalogManage(input.actor);
    const data = await this.budgets.getForExam(input.examId);
    if (!data) throw new NotFoundError("exam");

    const allowed = data.exam.field
      ? await allowedSubjectSlugs(this.catalogs, data.exam.field)
      : null;
    const subjects = (await this.catalogs.listSubjectLabels())
      .filter(({ slug }) => !allowed || allowed.has(slug))
      .map(({ slug, label }) => ({ slug, label }));

    const options = await loadFormOptions(this.budgets, this.catalogs);
    return { ...data, subjects, options };
  }
}

async function requireExamSubjects(
  budgets: ExamBudgetRepositoryPort,
  catalogs: CatalogRepositoryPort,
  examId: string,
  subjects: readonly string[],
): Promise<void> {
  const data = await budgets.getForExam(examId);
  if (!data) throw new NotFoundError("exam");
  if (!data.exam.field) return;
  const allowed = await allowedSubjectSlugs(catalogs, data.exam.field);
  if (subjects.some((subject) => !allowed.has(subject))) {
    throw new ExamSubjectOutOfFieldError();
  }
}

export class SaveExamBudgetUseCase {
  constructor(
    private readonly budgets: ExamBudgetRepositoryPort,
    private readonly catalogs: CatalogRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    examId: string;
    rows: readonly ExamBudgetRowInput[];
  }): Promise<ExamBudgetRow[]> {
    assertCatalogManage(input.actor);

    const seen = new Set<string>();
    for (const row of input.rows) {
      if (!row.subject) throw new ValidationError("subject");
      if (row.volume !== null && ![1, 2, 3].includes(row.volume)) {
        throw new ValidationError("volume");
      }
      if (
        row.pagesFrom !== null &&
        row.pagesTo !== null &&
        row.pagesFrom > row.pagesTo
      ) {
        throw new ValidationError("pages");
      }
      const key = `${row.subject}|${row.volume ?? "all"}|${row.kind}`;
      if (seen.has(key)) throw new ValidationError("duplicate");
      seen.add(key);
    }

    await requireExamSubjects(
      this.budgets,
      this.catalogs,
      input.examId,
      input.rows.map((row) => row.subject),
    );
    return this.budgets.replaceRows(input.examId, input.rows);
  }
}

export class SaveExamWeightsUseCase {
  constructor(
    private readonly budgets: ExamBudgetRepositoryPort,
    private readonly catalogs: CatalogRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    examId: string;
    weights: readonly ExamWeight[];
  }): Promise<ExamWeight[]> {
    assertCatalogManage(input.actor);

    const seen = new Set<string>();
    for (const row of input.weights) {
      if (!row.subject) throw new ValidationError("subject");
      if (!Number.isInteger(row.weight) || row.weight <= 0) {
        throw new ValidationError("weight");
      }
      if (seen.has(row.subject)) throw new ValidationError("duplicate");
      seen.add(row.subject);
    }

    await requireExamSubjects(
      this.budgets,
      this.catalogs,
      input.examId,
      input.weights.map((row) => row.subject),
    );
    return this.budgets.replaceWeights(input.examId, input.weights);
  }
}
