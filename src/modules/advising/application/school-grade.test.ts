/**
 * ترمیم school-grade use cases against the in-memory ports.
 *
 * A term label must match an ACTIVE `Term` row (`term_invalid` otherwise);
 * renames are non-retroactive because `SchoolGrade.term` stores the label.
 */

import { describe, expect, it } from "vitest";

import {
  GetSchoolGradesUseCase,
  SaveSchoolGradeUseCase,
} from "@/modules/advising/application/school-grade";
import { gradesEnabled } from "@/modules/advising/domain/models";
import { FakeCatalogRepository } from "../../../../test/fakes/advisor-program";
import { InMemoryExamData } from "../../../../test/fakes/in-memory-exam-data";

const student = { id: "student-1", role: "student" as const };

function setup() {
  const store = new InMemoryExamData();
  const catalogs = new FakeCatalogRepository();
  catalogs.seed([], [], {
    subjects: [
      {
        id: "subject-zist",
        slug: "zist",
        label: "زیست‌شناسی",
        fieldLabels: [],
        gradeLabels: [],
        active: true,
        sortOrder: 0,
      },
    ],
  });
  return {
    store,
    get: new GetSchoolGradesUseCase(store, catalogs, store),
    save: new SaveSchoolGradeUseCase(store, store),
  };
}

const input = {
  actor: student,
  term: "نوبت اول ۱۴۰۵–۱۴۰۶",
  subject: "zist",
  score: 18.5,
  maxScore: 20,
};

describe("school grades", () => {
  it("accepts a seeded active term", async () => {
    const { save, get, store } = setup();
    store.setGoalType(student.id, "termim");
    const row = await save.execute(input);
    expect(row.term).toBe(input.term);
    const view = await get.execute({ actor: student });
    expect(view.goalType).toBe("termim");
    expect(view.rows).toHaveLength(1);
    expect(view.terms.map((term) => term.label)).toContain(input.term);
  });

  it("rejects an unknown or retired term with term_invalid and zero writes", async () => {
    const { save, get } = setup();
    await expect(
      save.execute({ ...input, term: "ترم ناموجود" }),
    ).rejects.toMatchObject({ code: "term_invalid" });
    await expect(
      save.execute({ ...input, term: "نوبت اول ۱۴۰۴–۱۴۰۵" }),
    ).rejects.toMatchObject({ code: "term_invalid" });
    expect((await get.execute({ actor: student })).rows).toHaveLength(0);
  });

  it("validates score bounds", async () => {
    const { save } = setup();
    await expect(save.execute({ ...input, score: 21 })).rejects.toMatchObject({
      code: "invalid_input",
    });
    await expect(save.execute({ ...input, maxScore: 0 })).rejects.toMatchObject({
      code: "invalid_input",
    });
  });

  it("rejects non-students with forbidden", async () => {
    const { save } = setup();
    for (const role of ["counselor", "admin"] as const) {
      await expect(
        save.execute({ ...input, actor: { id: "x", role } }),
      ).rejects.toMatchObject({ code: "forbidden" });
    }
  });

  it("updates the same (student, term, subject) row", async () => {
    const { save, get } = setup();
    await save.execute(input);
    await save.execute({ ...input, score: 19 });
    const view = await get.execute({ actor: student });
    expect(view.rows).toHaveLength(1);
    expect(view.rows[0].score).toBe(19);
  });
});

describe("grades surface gate", () => {
  it("opens for termim and both, and stays closed otherwise", () => {
    expect(gradesEnabled("termim")).toBe(true);
    expect(gradesEnabled("both")).toBe(true);
    for (const value of ["konkur", null, "other"]) {
      expect(gradesEnabled(value)).toBe(false);
    }
  });
});
