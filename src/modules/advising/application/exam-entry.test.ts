/**
 * Karname entry use cases against the in-memory ports.
 *
 * Covers student-only authz, profile_incomplete, budget-scoped weak chapters
 * (≤ 3), bounds, and replace-not-duplicate saves.
 */

import { describe, expect, it } from "vitest";

import {
  GetExamEntryUseCase,
  ListExamResultsUseCase,
  SaveExamEntryUseCase,
} from "@/modules/advising/application/exam-entry";
import type { ExamSubjectResultRow } from "@/modules/advising/domain/models";
import { createAdvisingFakes } from "../../../../test/fakes/advising";
import {
  FakeCatalogRepository,
  FakeChapterRepository,
} from "../../../../test/fakes/advisor-program";
import { InMemoryExamData } from "../../../../test/fakes/in-memory-exam-data";

const EXAM_ID = "qalamchi-12tajrobi-1405-mehr03";
const SUBJECTS = [
  { id: "subject-zist", slug: "zist", label: "زیست‌شناسی", fieldLabels: [], gradeLabels: [], active: true, sortOrder: 0 },
];

async function setup(
  grade: string | null = "دوازدهم",
  field: string | null = "علوم تجربی",
) {
  const { users } = createAdvisingFakes();
  const store = new InMemoryExamData();
  const chapters = new FakeChapterRepository();
  chapters.seed(
    store.chapters().map((chapter, index) => ({
      ...chapter,
      field: "علوم تجربی",
      number: index + 1,
      active: true,
    })),
  );
  const catalogs = new FakeCatalogRepository();
  catalogs.seed([], [], { subjects: SUBJECTS });

  const student = await users.create({
    username: `student-${Math.random().toString(36).slice(2)}`,
    email: null,
    passwordHash: "x",
    role: "student",
    fullName: "دانش‌آموز",
    grade,
    fieldOfStudy: field,
    schoolName: null,
    groupId: null,
    counselorId: null,
  });
  const actor = { id: student.id, role: student.role };
  return {
    store,
    users,
    actor,
    get: new GetExamEntryUseCase(users, store, store, chapters, catalogs),
    list: new ListExamResultsUseCase(store),
    save: new SaveExamEntryUseCase(users, store, store, chapters),
  };
}

function row(overrides: Partial<ExamSubjectResultRow> = {}): ExamSubjectResultRow {
  return {
    subject: "zist",
    volume: 3,
    percent: 42,
    wrongCount: 12,
    totalCount: 35,
    blankCount: 2,
    timeStatus: "high",
    errorType: null,
    weakChapterIds: [],
    ...overrides,
  };
}

describe("exam entry", () => {
  it("returns the actor's occurrences and budget-scoped chapters", async () => {
    const { get, actor } = await setup();
    const view = await get.execute({ actor, examId: EXAM_ID });
    expect(view.profileIncomplete).toBe(false);
    expect(view.exams.length).toBe(8);
    expect(view.selected?.exam.id).toBe(EXAM_ID);
    expect(view.selected?.budgets.length).toBe(13);
    expect(view.selected?.chapters.length).toBeGreaterThan(0);
  });

  it("keeps the form closed until an exam is explicitly requested", async () => {
    const { get, actor } = await setup();
    const view = await get.execute({ actor });
    expect(view.exams).toHaveLength(8);
    expect(view.selected).toBeNull();
    expect(view.profileIncomplete).toBe(false);
  });

  it("returns profile_incomplete when grade or field is missing", async () => {
    const { get, actor } = await setup(null);
    const view = await get.execute({ actor });
    expect(view).toMatchObject({ exams: [], selected: null, profileIncomplete: true });
  });

  it("rejects non-student callers with forbidden", async () => {
    const { save } = await setup();
    for (const role of ["counselor", "admin", "operator"] as const) {
      await expect(
        save.execute({ actor: { id: "x", role }, examId: EXAM_ID, taraz: 5000, note: null, rows: [] }),
      ).rejects.toMatchObject({ code: "forbidden" });
    }
  });

  it("rejects a save outside the student's grade or field", async () => {
    const wrongGrade = await setup("یازدهم");
    await expect(
      wrongGrade.save.execute({
        actor: wrongGrade.actor,
        examId: EXAM_ID,
        taraz: 5000,
        note: null,
        rows: [row()],
      }),
    ).rejects.toMatchObject({ code: "exam_out_of_profile" });
    expect(
      await wrongGrade.store.findResult({
        studentId: wrongGrade.actor.id,
        examId: EXAM_ID,
      }),
    ).toBeNull();

    const wrongField = await setup("دوازدهم", "ریاضی فیزیک");
    await expect(
      wrongField.save.execute({
        actor: wrongField.actor,
        examId: EXAM_ID,
        taraz: 5000,
        note: null,
        rows: [row()],
      }),
    ).rejects.toMatchObject({ code: "exam_out_of_profile" });
  });

  it("rejects weak chapters outside the exam budget scope", async () => {
    const { save, store, actor } = await setup();
    await expect(
      save.execute({
        actor,
        examId: EXAM_ID,
        taraz: 5000,
        note: null,
        rows: [row({ weakChapterIds: ["not-in-scope"] })],
      }),
    ).rejects.toMatchObject({ code: "weak_chapter_out_of_scope" });
    expect(await store.findResult({ studentId: actor.id, examId: EXAM_ID })).toBeNull();
  });

  it("accepts in-scope weak chapters and enforces the max of 3", async () => {
    const { save, get, actor } = await setup();
    const view = await get.execute({ actor, examId: EXAM_ID });
    const ids = view.selected!.chapters.slice(0, 3).map((chapter) => chapter.id);

    const saved = await save.execute({
      actor,
      examId: EXAM_ID,
      taraz: 5000,
      note: "یادداشت",
      rows: [row({ weakChapterIds: ids })],
    });
    expect(saved.resultId).toBeTruthy();
    expect(ids).toHaveLength(3);

    const four = view.selected!.chapters.slice(0, 4).map((chapter) => chapter.id);
    if (four.length === 4) {
      await expect(
        save.execute({
          actor,
          examId: EXAM_ID,
          taraz: 5000,
          note: null,
          rows: [row({ weakChapterIds: four })],
        }),
      ).rejects.toMatchObject({ code: "too_many_weak_chapters" });
    }
  });

  it("validates percent bounds and duplicate row keys", async () => {
    const { save, actor } = await setup();
    await expect(
      save.execute({ actor, examId: EXAM_ID, taraz: 5000, note: null, rows: [row({ percent: 101 })] }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      save.execute({ actor, examId: EXAM_ID, taraz: 5000, note: null, rows: [row(), row()] }),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("updates the same result instead of duplicating rows", async () => {
    const { save, store, actor } = await setup();
    const first = await save.execute({
      actor,
      examId: EXAM_ID,
      taraz: 5000,
      note: null,
      rows: [row(), row({ subject: "zist", volume: 2 })],
    });
    const second = await save.execute({
      actor,
      examId: EXAM_ID,
      taraz: 5100,
      note: null,
      rows: [row({ percent: 50 })],
    });
    expect(second.resultId).toBe(first.resultId);
    const stored = await store.findResult({ studentId: actor.id, examId: EXAM_ID });
    expect(stored?.taraz).toBe(5100);
    expect(stored?.rows).toHaveLength(1);
  });
});

describe("exam results history", () => {
  it("returns an empty list for a student with no saved karname", async () => {
    const { list, actor } = await setup();
    expect(await list.execute({ actor })).toEqual([]);
  });

  it("lists only the acting student's rows, never another student's", async () => {
    const { save, list, users, actor } = await setup();
    await save.execute({ actor, examId: EXAM_ID, taraz: 5000, note: null, rows: [row()] });

    const other = await users.create({
      username: `other-${Math.random().toString(36).slice(2)}`,
      email: null,
      passwordHash: "x",
      role: "student",
      fullName: "دانش‌آموز دوم",
      grade: "دوازدهم",
      fieldOfStudy: "علوم تجربی",
      schoolName: null,
      groupId: null,
      counselorId: null,
    });
    await save.execute({
      actor: { id: other.id, role: "student" },
      examId: EXAM_ID,
      taraz: 4200,
      note: null,
      rows: [],
    });

    const mine = await list.execute({ actor });
    expect(mine.map((item) => item.examId)).toEqual([EXAM_ID]);
    expect(mine[0]).toMatchObject({ taraz: 5000, subjectCount: 1, examLabel: expect.any(String) });

    const theirs = await list.execute({ actor: { id: other.id, role: "student" } });
    expect(theirs).toHaveLength(1);
    expect(theirs[0]).toMatchObject({ examId: EXAM_ID, taraz: 4200, subjectCount: 0 });
    expect(mine[0]?.taraz).toBe(5000);
  });

  it("rejects roles without exam:read", async () => {
    const { list } = await setup();
    await expect(
      list.execute({ actor: { id: "x", role: "counselor" } }),
    ).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("exam results filters (S3)", () => {
  async function saved() {
    const fakes = await setup();
    const exams = (await fakes.get.execute({ actor: fakes.actor })).exams;
    const withRows = exams[0];
    const totalsOnly = exams[1];
    await fakes.save.execute({
      actor: fakes.actor,
      examId: withRows.id,
      taraz: 5000,
      note: null,
      rows: [row()],
    });
    await fakes.save.execute({
      actor: fakes.actor,
      examId: totalsOnly.id,
      taraz: 4000,
      note: null,
      rows: [],
    });
    return { ...fakes, withRows, totalsOnly };
  }

  it("absent args return the unchanged list", async () => {
    const { list, actor, withRows, totalsOnly } = await saved();
    const all = await list.execute({ actor });

    expect(all.map((item) => item.examId).sort()).toEqual(
      [withRows.id, totalsOnly.id].sort(),
    );
  });

  it("q narrows by exam title, case-insensitively and trimmed", async () => {
    const { list, actor, withRows } = await saved();
    const fragment = withRows.label.slice(withRows.label.indexOf("—") + 1).trim();

    const rows = await list.execute({ actor, q: `  ${fragment}  ` });

    expect(rows.map((item) => item.examId)).toEqual([withRows.id]);
    expect(rows[0]?.examLabel).toBe(withRows.label);
  });

  it("status splits results with and without subject rows", async () => {
    const { list, actor, withRows, totalsOnly } = await saved();

    const withSubjects = await list.execute({ actor, status: "withSubjects" });
    expect(withSubjects.map((item) => item.examId)).toEqual([withRows.id]);

    const totals = await list.execute({ actor, status: "totalsOnly" });
    expect(totals.map((item) => item.examId)).toEqual([totalsOnly.id]);
  });

  it("combines q and status, and ignores an unknown status", async () => {
    const { list, actor, withRows, totalsOnly } = await saved();

    const combined = await list.execute({
      actor,
      q: withRows.label,
      status: "totalsOnly",
    });
    expect(combined).toEqual([]);

    const unknown = await list.execute({
      actor,
      status: "nonsense" as "totalsOnly",
    });
    expect(unknown.map((item) => item.examId).sort()).toEqual(
      [withRows.id, totalsOnly.id].sort(),
    );
  });

  it("never returns another student's rows", async () => {
    const { list, save, users, actor, withRows } = await saved();
    const other = await users.create({
      username: `filter-other-${Math.random().toString(36).slice(2)}`,
      email: null,
      passwordHash: "x",
      role: "student",
      fullName: "دانش‌آموز سوم",
      grade: "دوازدهم",
      fieldOfStudy: "علوم تجربی",
      schoolName: null,
      groupId: null,
      counselorId: null,
    });
    await save.execute({
      actor: { id: other.id, role: "student" },
      examId: withRows.id,
      taraz: 3000,
      note: null,
      rows: [row()],
    });

    const mine = await list.execute({ actor, q: withRows.label });
    expect(mine.map((item) => item.taraz)).toEqual([5000]);

    const theirs = await list.execute({
      actor: { id: other.id, role: "student" },
      q: withRows.label,
    });
    expect(theirs.map((item) => item.taraz)).toEqual([3000]);
  });
});
