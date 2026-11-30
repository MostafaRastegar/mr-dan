import { describe, expect, it } from "vitest";

import {
  currentWeekKey,
  GetWeeklyGoalUseCase,
  resolveWeekKey,
  SetSubjectTestsUseCase,
  ToggleStudyBlockUseCase,
} from "@/modules/advising/application/weekly-goal";
import { FakeStudyPlanRepository } from "../../../../test/fakes/advisor-program";
import { FakeWeeklyGoalRepository } from "../../../../test/fakes/weekly-goal";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { StudyPlan } from "@/modules/advising/domain/models";

const actor: Actor = { id: "s1", role: "student" };

function planWithSubject(studentId: string, subject: string): StudyPlan {
  const now = new Date();
  return {
    id: "plan-1",
    studentId,
    counselorId: "c1",
    testsTarget: 100,
    entries: [
      {
        id: "entry-1",
        studentId,
        dayOfWeek: 0,
        subject,
        minutes: 60,
        testsTarget: 20,
        chapterIds: [],
        note: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

function repoWith(goal: any = {}) {
  const repo = new FakeWeeklyGoalRepository();
  if (goal.studentId) {
    repo.seed({
      id: "g1",
      studentId: goal.studentId,
      weekKey: goal.weekKey,
      testsDone: 0,
      completedBlocks: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      ...goal,
    });
  }
  return repo;
}
describe("weekly goal use cases", () => {
  it("no plan → GetWeeklyGoalUseCase returns null (0/0, percent 0)", async () => {
    const repo = new FakeWeeklyGoalRepository();
    const get = new GetWeeklyGoalUseCase(repo);

    const goal = await get.execute({ actor, weekKey: "2026-11-21" });
    expect(goal).toBeNull();
  });
  it("toggle adds one block key", async () => {
    const repo = repoWith({
      studentId: "s1",
      weekKey: "2026-11-21",
      completedBlocks: [],
    });
    const toggled = await new ToggleStudyBlockUseCase(repo).execute({
      actor,
      weekKey: "2026-11-21",
      dayKey: "2026-11-21",
      startMinute: 480,
      minutes: 50,
      completed: true,
    });
    expect(toggled.completedBlocks).toEqual(["2026-11-21:480:50"]);
  });

  it("toggling the same block twice keeps one key", async () => {
    const repo = repoWith({
      studentId: "s1",
      weekKey: "2026-11-21",
      completedBlocks: [],
    });
    const useCase = new ToggleStudyBlockUseCase(repo);
    await useCase.execute({
      actor,
      weekKey: "2026-11-21",
      dayKey: "2026-11-21",
      startMinute: 480,
      minutes: 50,
      completed: true,
    });
    await useCase.execute({
      actor,
      weekKey: "2026-11-21",
      dayKey: "2026-11-21",
      startMinute: 480,
      minutes: 50,
      completed: true,
    });
    const final = await repo.findByKey("s1", "2026-11-21");
    expect(final?.completedBlocks).toEqual(["2026-11-21:480:50"]);
  });

  it("toggle off removes the key", async () => {
    const repo = repoWith({
      studentId: "s1",
      weekKey: "2026-11-21",
      completedBlocks: ["2026-11-21:480:50"],
    });
    await new ToggleStudyBlockUseCase(repo).execute({
      actor,
      weekKey: "2026-11-21",
      dayKey: "2026-11-21",
      startMinute: 480,
      minutes: 50,
      completed: false,
    });
    const final = await repo.findByKey("s1", "2026-11-21");
    expect(final?.completedBlocks).toEqual([]);
  });

  it("setSubjectTests rejects a subject that is not in the plan and writes nothing", async () => {
    const repo = repoWith({
      studentId: "s1",
      weekKey: "2026-11-21",
      testsDone: 0,
    });
    const plans = new FakeStudyPlanRepository();
    plans.seed([planWithSubject("s1", "riazi")]);

    await expect(
      new SetSubjectTestsUseCase(repo, plans).execute({
        actor,
        weekKey: "2026-11-21",
        subject: "fizik",
        count: 5,
      }),
    ).rejects.toMatchObject({ code: "invalid_input", message: "subject" });

    expect(
      await repo.listSubjectTests({ studentId: "s1", weekKey: "2026-11-21" }),
    ).toEqual([]);
    expect((await repo.findByKey("s1", "2026-11-21"))?.testsDone).toBe(0);
  });

  it("setSubjectTests accepts a subject the counselor scheduled", async () => {
    const repo = repoWith({ studentId: "s1", weekKey: "2026-11-21" });
    const plans = new FakeStudyPlanRepository();
    plans.seed([planWithSubject("s1", "riazi")]);

    const goal = await new SetSubjectTestsUseCase(repo, plans).execute({
      actor,
      weekKey: "2026-11-21",
      subject: "riazi",
      count: 5,
    });
    expect(goal.testsDone).toBe(5);
  });

  it("resolveWeekKey clamps an invalid week to the current week on read and write", async () => {
    const weekKey = currentWeekKey();
    expect(resolveWeekKey("not-a-week")).toBe(weekKey);
    // 2026-11-22 is a Sunday, not a week-start Saturday.
    expect(resolveWeekKey("2026-11-22")).toBe(weekKey);

    const repo = repoWith({ studentId: "s1", weekKey, completedBlocks: [] });
    const goal = await new GetWeeklyGoalUseCase(repo).execute({
      actor,
      weekKey: "2026-11-22",
    });
    expect(goal?.weekKey).toBe(weekKey);
  });

  it("rejects another student's row as forbidden", async () => {
    const repo = repoWith({
      studentId: "s1",
      weekKey: "2026-11-21",
    });
    await expect(
      new SetSubjectTestsUseCase(repo, new FakeStudyPlanRepository()).execute({
        actor: { id: "s2", role: "student" },
        studentId: "s1",
        weekKey: "2026-11-21",
        subject: "riazi",
        count: 5,
      }),
    ).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("weekly goal is a student self-feature", () => {
  it("AC-7: counselor and admin toggles are forbidden", async () => {
    const repo = repoWith({
      studentId: "s1",
      weekKey: "2026-11-21",
      completedBlocks: [],
    });
    const useCase = new ToggleStudyBlockUseCase(repo);

    for (const actor of [
      { id: "c1", role: "counselor" as const },
      { id: "a1", role: "admin" as const },
    ]) {
      await expect(
        useCase.execute({
          actor,
          studentId: "s1",
          dayKey: "2026-11-21",
          startMinute: 480,
          minutes: 50,
          completed: true,
        }),
      ).rejects.toMatchObject({ code: "forbidden" });
    }
  });

  it("AC-7: counselor and admin test increments are forbidden", async () => {
    const repo = repoWith({ studentId: "s1", weekKey: "2026-11-21" });
    const useCase = new SetSubjectTestsUseCase(repo, new FakeStudyPlanRepository());

    for (const actor of [
      { id: "c1", role: "counselor" as const },
      { id: "a1", role: "admin" as const },
    ]) {
      await expect(
        useCase.execute({
          actor,
          studentId: "s1",
          weekKey: "2026-11-21",
          subject: "riazi",
          count: 5,
        }),
      ).rejects.toMatchObject({ code: "forbidden" });
    }
  });
});
