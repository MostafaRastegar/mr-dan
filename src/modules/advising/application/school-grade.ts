/**
 * ترمیم school grades: student self-entry, gated by `grade:write`.
 *
 * A term label must match an ACTIVE `Term` row. Renaming a label is therefore
 * non-retroactive: stored rows keep rendering the label they were saved with.
 */

import { hasCapability } from "@/modules/advising/domain/capabilities";
import {
  ForbiddenError,
  TermInvalidError,
  ValidationError,
} from "@/modules/advising/domain/errors";
import type { SchoolGradeRow, SchoolGradeView } from "@/modules/advising/domain/models";
import type {
  CatalogRepositoryPort,
  SchoolGradeRepositoryPort,
  TermRepositoryPort,
} from "@/modules/advising/domain/ports";
import type { Actor } from "./planning-access";

export class GetSchoolGradesUseCase {
  constructor(
    private readonly grades: SchoolGradeRepositoryPort,
    private readonly catalogs: CatalogRepositoryPort,
    private readonly terms: TermRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    subject?: string;
    status?: "pass" | "fail";
  }): Promise<SchoolGradeView> {
    if (!hasCapability(input.actor.role, "grade:read")) throw new ForbiddenError();

    const subject = input.subject?.trim() || undefined;
    // Unknown status values degrade to "no filter", never an error.
    const status =
      input.status === "pass" || input.status === "fail"
        ? input.status
        : undefined;
    const { goalType, rows } = await this.grades.getForStudent(input.actor.id, {
      subject,
      status,
    });
    const [subjectRows, termRows] = await Promise.all([
      this.catalogs.listSubjects(),
      this.terms.listActiveTerms(),
    ]);
    return {
      goalType,
      rows,
      subjects: subjectRows.map(({ slug, label }) => ({ slug, label })),
      terms: termRows.map(({ id, label }) => ({ id, label })),
    };
  }
}

export class SaveSchoolGradeUseCase {
  constructor(
    private readonly grades: SchoolGradeRepositoryPort,
    private readonly terms: TermRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    term: string;
    subject: string;
    score: number;
    maxScore: number;
  }): Promise<SchoolGradeRow> {
    if (
      !hasCapability(input.actor.role, "grade:write") ||
      input.actor.role !== "student"
    ) {
      throw new ForbiddenError();
    }
    const term = input.term.trim();
    if (term.length === 0) throw new ValidationError("term");
    const termRow = await this.terms.findTermByLabel(term);
    if (!termRow || !termRow.active) throw new TermInvalidError();
    if (!input.subject) throw new ValidationError("subject");
    if (!Number.isInteger(input.maxScore) || input.maxScore <= 0) {
      throw new ValidationError("maxScore");
    }
    if (input.score < 0 || input.score > input.maxScore) {
      throw new ValidationError("score");
    }

    return this.grades.upsert({
      studentId: input.actor.id,
      term,
      subject: input.subject,
      score: input.score,
      maxScore: input.maxScore,
    });
  }
}
