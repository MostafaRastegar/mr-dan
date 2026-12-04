/**
 * Exam-admin use cases against the in-memory ports.
 *
 * Covers the `catalog:manage` rail, occurrence create (F3: derived-code
 * uniqueness), occurrence list ordering, budget/weight replace and the Term
 * catalog lifecycle. F4: the legacy publisher catalog is retained because the
 * profile taraz flow reads its rows (`study-profile.ts`), so `EXAM_CONFIG`
 * stays and is intentionally not exercised here.
 */

import { describe, expect, it } from "vitest";

import {
  CreateExamOccurrenceUseCase,
  GetExamEditorUseCase,
  ListExamFormOptionsUseCase,
  ListExamOccurrencesUseCase,
  SaveExamBudgetUseCase,
  SaveExamWeightsUseCase,
  UpdateExamOccurrenceUseCase,
} from "@/modules/advising/application/exam-admin";
import {
  ManageTermsUseCase,
} from "@/modules/advising/application/term-catalog";
import type {
  FieldRow,
  GradeRow,
  SubjectRow,
} from "@/modules/advising/domain/models";
import { InMemoryExamData } from "../../../../test/fakes/in-memory-exam-data";
import { FakeCatalogRepository } from "../../../../test/fakes/advisor-program";

const admin = { id: "user-admin", role: "admin" as const };
const student = { id: "user-student", role: "student" as const };

function subject(
  slug: string,
  label: string,
  fieldLabels: string[],
): SubjectRow {
  return {
    id: `subject-${slug}`,
    slug,
    label,
    fieldLabels,
    gradeLabels: [],
    active: true,
    sortOrder: 0,
  };
}

function catalog(): FakeCatalogRepository {
  const catalogs = new FakeCatalogRepository();
  catalogs.seed(
    [],
    [
      { id: "exam-qalamchi", code: "qalamchi", label: "قلمچی", active: true },
      { id: "exam-gaj", code: "gaj", label: "گاج", active: true },
    ],
    {
      grades: [
        { id: "grade-12", label: "دوازدهم", active: true, sortOrder: 0 },
        { id: "grade-11", label: "یازدهم", active: true, sortOrder: 1 },
      ] satisfies GradeRow[],
      fields: [
        { id: "field-tajrobi", label: "علوم تجربی", active: true, sortOrder: 0 },
        { id: "field-riazi", label: "ریاضی فیزیک", active: true, sortOrder: 1 },
      ] satisfies FieldRow[],
      subjects: [
        subject("zist", "زیست‌شناسی", ["علوم تجربی"]),
        subject("riazi", "ریاضی", ["ریاضی فیزیک"]),
        subject("farsi", "فارسی", []),
      ],
    },
  );
  return catalogs;
}

function setup() {
  const store = new InMemoryExamData();
  const catalogs = catalog();
  return {
    store,
    catalogs,
    create: new CreateExamOccurrenceUseCase(store, catalogs),
    update: new UpdateExamOccurrenceUseCase(store, catalogs),
    editor: new GetExamEditorUseCase(store, catalogs),
    options: new ListExamFormOptionsUseCase(store, catalogs),
    list: new ListExamOccurrencesUseCase(store),
    budgets: new SaveExamBudgetUseCase(store, catalogs),
    weights: new SaveExamWeightsUseCase(store, catalogs),
    terms: new ManageTermsUseCase(store),
  };
}

const valid = {
  label: "آزمون آزمایشی",
  publisher: "قلمچی",
  grade: "دوازدهم",
  field: "علوم تجربی",
  examDate: "2027-01-15",
  volume: 3,
};

describe("exam-admin", () => {
  it("lists only occurrences, newest first", async () => {
    const { list } = setup();
    const rows = await list.execute({ actor: admin });
    expect(rows.length).toBe(8);
    for (let i = 1; i < rows.length; i += 1) {
      expect(rows[i - 1].examDate!.getTime()).toBeGreaterThanOrEqual(
        rows[i].examDate!.getTime(),
      );
    }
  });

  it("creates an occurrence with a derived code and lists it", async () => {
    const { create, list, store } = setup();
    const { examId } = await create.execute({ actor: admin, ...valid });
    const rows = await list.execute({ actor: admin });
    const created = rows.find((row) => row.id === examId);
    expect(created?.code).toBe("قلمچی-دوازدهم-20270115");
    expect(created?.publisher).toBe("قلمچی");
    expect(created?.volume).toBe(3);
    expect(rows[0].id).toBe(examId);
    expect(await store.findOccurrenceByCode("قلمچی-دوازدهم-20270115")).not.toBeNull();
  });

  it("rejects a duplicate create with code_conflict and writes nothing", async () => {
    const { create, list } = setup();
    await create.execute({ actor: admin, ...valid });
    const before = (await list.execute({ actor: admin })).length;
    await expect(create.execute({ actor: admin, ...valid })).rejects.toMatchObject({
      code: "code_conflict",
    });
    expect((await list.execute({ actor: admin })).length).toBe(before);
  });

  it("requires every create field", async () => {
    const { create } = setup();
    await expect(
      create.execute({ actor: admin, ...valid, publisher: "  " }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      create.execute({ actor: admin, ...valid, examDate: "2026/10/30" }),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("keeps the catalog:manage rail on create and writes", async () => {
    const { create, budgets, weights } = setup();
    await expect(create.execute({ actor: student, ...valid })).rejects.toMatchObject({
      code: "forbidden",
    });
    await expect(
      budgets.execute({ actor: student, examId: "x", rows: [] }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      weights.execute({ actor: student, examId: "x", weights: [] }),
    ).rejects.toMatchObject({ code: "forbidden" });
  });

  it("replaces budget rows and weights", async () => {
    const { store, budgets, weights } = setup();
    const rows = await budgets.execute({
      actor: admin,
      examId: "qalamchi-12tajrobi-1405-mehr03",
      rows: [
        {
          subject: "zist",
          volume: 3,
          kind: "budget",
          topic: "فصل ۱",
          pagesFrom: 1,
          pagesTo: 50,
          status: "confirmed",
        },
      ],
    });
    expect(rows).toHaveLength(1);
    const saved = await weights.execute({
      actor: admin,
      examId: "qalamchi-12tajrobi-1405-mehr03",
      weights: [{ subject: "zist", weight: 5 }],
    });
    expect(saved).toEqual([{ subject: "zist", weight: 5 }]);
    expect((await store.getForExam("qalamchi-12tajrobi-1405-mehr03"))?.budgets).toHaveLength(1);
  });

  it("rejects duplicate budget keys and non-positive weights", async () => {
    const { budgets, weights } = setup();
    const row = {
      subject: "zist",
      volume: 3,
      kind: "budget" as const,
      topic: null,
      pagesFrom: null,
      pagesTo: null,
      status: "confirmed" as const,
    };
    await expect(
      budgets.execute({ actor: admin, examId: "x", rows: [row, row] }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      weights.execute({ actor: admin, examId: "x", weights: [{ subject: "zist", weight: 0 }] }),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("feeds the form options from the DB catalogs", async () => {
    const { options } = setup();
    expect(await options.execute({ actor: admin })).toEqual({
      publishers: ["قلمچی", "گزینه دو", "گاج", "سنجش"],
      grades: ["دوازدهم", "یازدهم"],
      fields: ["علوم تجربی", "ریاضی فیزیک"],
    });
  });

  it("rejects catalog values that are not active rows", async () => {
    const { create, list } = setup();
    const before = (await list.execute({ actor: admin })).length;
    await expect(
      create.execute({ actor: admin, ...valid, publisher: "قلمچی تقلبی" }),
    ).rejects.toMatchObject({ code: "publisher_invalid" });
    await expect(
      create.execute({ actor: admin, ...valid, grade: "سیزدهم" }),
    ).rejects.toMatchObject({ code: "grade_invalid" });
    await expect(
      create.execute({ actor: admin, ...valid, field: "هنر" }),
    ).rejects.toMatchObject({ code: "field_invalid" });
    expect((await list.execute({ actor: admin })).length).toBe(before);
  });

  it("updates occurrence metadata without touching budgets", async () => {
    const { update, editor } = setup();
    const examId = "qalamchi-12tajrobi-1405-mehr03";
    const before = await editor.execute({ actor: admin, examId });
    await update.execute({
      actor: admin,
      examId,
      ...valid,
      label: "قلمچی — آزمون اصلاح‌شده",
      publisher: "گاج",
      volume: null,
    });
    const after = await editor.execute({ actor: admin, examId });
    expect(after.exam.label).toBe("قلمچی — آزمون اصلاح‌شده");
    expect(after.exam.publisher).toBe("گاج");
    expect(after.exam.code).toBe(before.exam.code);
    expect(after.budgets).toEqual(before.budgets);
    expect(after.weights).toEqual(before.weights);
  });

  it("rejects a field change that would orphan budget subjects", async () => {
    const { update, editor } = setup();
    const examId = "qalamchi-12tajrobi-1405-mehr03";
    const before = await editor.execute({ actor: admin, examId });
    await expect(
      update.execute({
        actor: admin,
        examId,
        ...valid,
        field: "ریاضی فیزیک",
      }),
    ).rejects.toMatchObject({ code: "exam_scope_conflict" });
    expect((await editor.execute({ actor: admin, examId })).exam.field).toBe(
      before.exam.field,
    );
  });

  it("scopes the editor subjects to the exam field", async () => {
    const { editor } = setup();
    const view = await editor.execute({
      actor: admin,
      examId: "qalamchi-12tajrobi-1405-mehr03",
    });
    expect(view.subjects.map((row) => row.slug)).toEqual(["zist", "farsi"]);
  });

  it("rejects a budget row whose subject is outside the exam field", async () => {
    const { budgets } = setup();
    await expect(
      budgets.execute({
        actor: admin,
        examId: "qalamchi-12tajrobi-1405-mehr03",
        rows: [
          {
            subject: "riazi",
            volume: 3,
            kind: "budget",
            topic: null,
            pagesFrom: null,
            pagesTo: null,
            status: "confirmed",
          },
        ],
      }),
    ).rejects.toMatchObject({ code: "subject_out_of_field" });
  });

  it("manages the Term catalog lifecycle", async () => {
    const { terms } = setup();
    expect((await terms.list({ actor: admin, page: 1, pageSize: 20 })).total).toBe(3);

    const created = await terms.create({
      actor: admin,
      label: "نوبت سوم ۱۴۰۵–۱۴۰۶",
    });
    await expect(
      terms.create({ actor: admin, label: "نوبت سوم ۱۴۰۵–۱۴۰۶" }),
    ).rejects.toMatchObject({ code: "slug_conflict" });
    await terms.update({ actor: admin, id: created.id, label: "نوبت سوم ۱۴۰۵" });
    await terms.retire({ actor: admin, id: created.id });
    const afterRetire = await terms.list({ actor: admin, page: 1, pageSize: 20 });
    expect(afterRetire.items.find((row) => row.id === created.id)?.active).toBe(false);
    await terms.reactivate({ actor: admin, id: created.id });
    const after = await terms.list({ actor: admin, page: 1, pageSize: 20 });
    expect(after.items.find((row) => row.id === created.id)?.active).toBe(true);
  });

  it("filters Terms by q and the active tri-state", async () => {
    const { terms } = setup();
    const alpha = await terms.create({ actor: admin, label: "Alpha Term" });
    const beta = await terms.create({ actor: admin, label: "Beta Term" });
    await terms.retire({ actor: admin, id: beta.id });

    const byName = await terms.list({
      actor: admin,
      page: 1,
      pageSize: 20,
      q: " alpha ",
    });
    expect(byName.items.map((row) => row.id)).toEqual([alpha.id]);
    expect(byName.total).toBe(1);

    const onlyRetired = await terms.list({
      actor: admin,
      page: 1,
      pageSize: 20,
      active: false,
    });
    expect(onlyRetired.items.map((row) => row.id)).toContain(beta.id);
    expect(onlyRetired.items.every((row) => !row.active)).toBe(true);
    expect(onlyRetired.total).toBe(2);

    const onlyActive = await terms.list({
      actor: admin,
      page: 1,
      pageSize: 20,
      active: true,
    });
    expect(onlyActive.total).toBe(3);
    expect(onlyActive.items.every((row) => row.active)).toBe(true);
  });

  it("keeps catalog:manage on every Term entry point", async () => {
    const { terms } = setup();
    await expect(
      terms.list({ actor: student, page: 1, pageSize: 20 }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      terms.create({ actor: student, label: "ترم جدید" }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      terms.update({ actor: student, id: "term-1", label: "ترم جدید" }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      terms.retire({ actor: student, id: "term-1" }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      terms.reactivate({ actor: student, id: "term-1" }),
    ).rejects.toMatchObject({ code: "forbidden" });
  });
});
