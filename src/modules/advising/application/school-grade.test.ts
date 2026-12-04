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

describe("school grades filters (S4)", () => {
  const other = { id: "student-2", role: "student" as const };

  async function seeded() {
    const fakes = setup();
    fakes.store.setGoalType(student.id, "termim");
    await fakes.save.execute({ ...input, subject: "zist", score: 18.5, maxScore: 20 });
    await fakes.save.execute({ ...input, subject: "riazi", score: 9, maxScore: 20 });
    await fakes.save.execute({ ...input, subject: "fizik", score: 10, maxScore: 20 });
    await fakes.save.execute({
      ...input,
      actor: other,
      subject: "zist",
      score: 19,
    });
    return fakes;
  }

  it("absent args return the unchanged rows and goalType", async () => {
    const { get } = await seeded();
    const view = await get.execute({ actor: student });

    expect(view.goalType).toBe("termim");
    expect(view.rows.map((row) => row.subject).sort()).toEqual([
      "fizik",
      "riazi",
      "zist",
    ]);
  });

  it("subject filters by equality and trims blank input", async () => {
    const { get } = await seeded();

    const riazi = await get.execute({ actor: student, subject: " riazi " });
    expect(riazi.rows.map((row) => row.subject)).toEqual(["riazi"]);

    const blank = await get.execute({ actor: student, subject: "  " });
    expect(blank.rows).toHaveLength(3);
  });

  it("pass boundary counts score*2 == maxScore as قبول", async () => {
    const { get } = await seeded();

    const pass = await get.execute({ actor: student, status: "pass" });
    expect(pass.rows.map((row) => row.subject).sort()).toEqual(["fizik", "zist"]);

    const fail = await get.execute({ actor: student, status: "fail" });
    expect(fail.rows.map((row) => row.subject)).toEqual(["riazi"]);
  });

  it("combines subject and status and ignores an unknown status", async () => {
    const { get } = await seeded();

    const combined = await get.execute({
      actor: student,
      subject: "zist",
      status: "fail",
    });
    expect(combined.rows).toEqual([]);

    const unknown = await get.execute({
      actor: student,
      status: "nonsense" as "fail",
    });
    expect(unknown.rows).toHaveLength(3);
  });

  it("never returns another student's rows", async () => {
    const { get } = await seeded();

    const mine = await get.execute({ actor: student, status: "pass" });
    expect(mine.rows.every((row) => row.id.startsWith(`${student.id}:`))).toBe(true);
    expect(mine.rows.map((row) => row.score)).not.toContain(19);
  });
});
