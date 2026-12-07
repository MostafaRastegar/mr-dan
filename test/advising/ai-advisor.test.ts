/**
 * ۵.۱۱ advisor generation and batch — behavior, not wiring.
 *
 * Core invariants covered here:
 * - apply is the only `StudyPlan*` writer and replaces entries exactly once;
 * - audit rows append, never mutate;
 * - a model/parse failure writes a `failed` proposal and zero plan rows;
 * - every non-owner actor is refused before any write;
 * - the batch is bounded, chunked, isolated and idempotent across clicks.
 */

import { describe, expect, it, vi } from "vitest";

import {
  GeneratePlansBatchUseCase,
  GenerateStudentPlanUseCase,
} from "@/modules/advising/application/ai-advisor";
import {
  INCOMPLETE_WEEK_MESSAGE,
  testsMismatchMessage,
} from "@/modules/advising/application/proposal-parse";
import { TransitionReviewRequestUseCase } from "@/modules/advising/application/review-request";
import type { DayBudget } from "@/modules/advising/application/free-time";
import type { Actor } from "@/modules/advising/application/planning-access";
import {
  ForbiddenError,
  PlanModelError,
  ValidationError,
} from "@/modules/advising/domain/errors";
import type {
  ExamContext,
  ExamResultDetail,
  PlanReviewRequest,
  Role,
  SubjectRow,
} from "@/modules/advising/domain/models";
import type {
  PlanModelPort,
  ReviewRequestRepositoryPort,
} from "@/modules/advising/domain/ports";
import { env } from "@/shared/env";
import { logger } from "@/shared/logger";

import {
  FakeCatalogRepository,
  FakeStudyPlanRepository,
} from "../fakes/advisor-program";
import { createAdvisingFakes } from "../fakes/advising";
import { FakePlanModel } from "../fakes/fake-plan-model";
import { InMemoryProposalRepository } from "../fakes/in-memory-proposal-repo";

const counselor: Actor = { id: "c1", role: "counselor" };

const SUBJECTS: SubjectRow[] = [
  {
    id: "sub-zist",
    slug: "zist",
    label: "زیست‌شناسی",
    fieldLabels: [],
    gradeLabels: [],
    active: true,
    sortOrder: 0,
  },
  {
    id: "sub-riazi",
    slug: "riazi",
    label: "ریاضی",
    fieldLabels: [],
    gradeLabels: [],
    active: true,
    sortOrder: 1,
  },
];

interface SessionRow {
  day: string;
  subject: string;
  minutes: number;
  tests: number;
  topic?: string;
  pagesFrom?: number;
  pagesTo?: number;
  kind?: "بودجه" | "پایه";
}

const WEEK_DAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
] as const;

/** One session per Iran-week day; the model's day totals are honest sums. */
const WEEK: SessionRow[] = WEEK_DAYS.map((day, index) => ({
  day,
  subject: index % 2 === 0 ? "زیست‌شناسی" : "ریاضی",
  minutes: index % 2 === 0 ? 90 : 60,
  tests: index % 2 === 0 ? 30 : 20,
  topic: index === 0 ? "مشتق" : undefined,
  pagesFrom: index === 0 ? 105 : undefined,
  pagesTo: index === 0 ? 112 : undefined,
  kind: index === 0 ? ("بودجه" as const) : undefined,
}));

function totalsFor(sessions: readonly SessionRow[]) {
  return WEEK_DAYS.map((day) => ({
    day,
    minutes: sessions
      .filter((session) => session.day === day)
      .reduce((sum, session) => sum + session.minutes, 0),
    tests: sessions
      .filter((session) => session.day === day)
      .reduce((sum, session) => sum + session.tests, 0),
  }));
}

function weekOutput(sessions: readonly SessionRow[] = WEEK): string {
  return JSON.stringify({ sessions, dayTotals: totalsFor(sessions) });
}

const OUTPUT = weekOutput();
const EMPTY_PLAN = JSON.stringify({ sessions: [], dayTotals: [] });

const EXAM_CONTEXT: ExamContext = {
  examId: "exam-1",
  budgets: [
    {
      id: "b1",
      subject: "zist",
      volume: null,
      kind: "budget",
      topic: null,
      pagesFrom: 1,
      pagesTo: 20,
      status: "confirmed",
      sortOrder: 0,
    },
  ],
  weights: [
    { subject: "zist", weight: 5 },
    { subject: "riazi", weight: 3 },
  ],
};

const DAY_BUDGET: DayBudget = {
  dayKey: "2026-12-01",
  freeMinutes: 180,
  suggestedMinutes: 180,
  usedMinutes: 0,
  remainingMinutes: 180,
  plans: [],
  candidates: [],
};

function detail(): ExamResultDetail {
  return {
    examId: "exam-1",
    examLabel: "آزمون هدف",
    examDate: new Date("2026-12-20T00:00:00.000Z"),
    taraz: 6000,
    subjectCount: 1,
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    note: null,
    rows: [
      {
        subject: "zist",
        volume: null,
        percent: 60,
        wrongCount: 4,
        totalCount: 10,
        blankCount: 1,
        timeStatus: "ok",
        errorType: null,
        weakChapterIds: [],
      },
    ],
  };
}

type Users = ReturnType<typeof createAdvisingFakes>["users"];

async function addUser(
  users: Users,
  id: string,
  role: Role,
  counselorId: string | null,
): Promise<void> {
  await users.create({
    id,
    username: id,
    email: null,
    role,
    fullName: `کاربر ${id}`,
    grade: "دوازدهم",
    fieldOfStudy: "علوم تجربی",
    schoolName: "مدرسه",
    groupId: null,
    counselorId,
    passwordHash: "x",
  });
}

async function setup(input: { students?: string[]; eligible?: string[] } = {}) {
  const users: Users = createAdvisingFakes().users;
  await addUser(users, "c1", "counselor", null);
  await addUser(users, "c2", "counselor", null);
  await addUser(users, "a1", "admin", null);

  const students = input.students ?? ["s1", "s2"];
  for (const id of students) await addUser(users, id, "student", "c1");
  await addUser(users, "sx", "student", "c2");
  // The counselor scope only lists onboarded students; mark the fixture pool.
  for (const id of [...students, "sx"]) {
    await users.markOnboardedOnce(id);
  }

  const eligible = new Set(input.eligible ?? students);
  const details = new Map<string, ExamResultDetail[]>();
  for (const id of eligible) details.set(id, [detail()]);
  // The other counselor's student is eligible too; ownership must still deny.
  details.set("sx", [detail()]);

  const plans = new FakeStudyPlanRepository();
  const proposals = new InMemoryProposalRepository();
  const catalogs = new FakeCatalogRepository();
  catalogs.seed([], [], { subjects: SUBJECTS });

  const exams = {
    listResultsWithRows: async (studentId: string) =>
      details.get(studentId) ?? [],
  };
  const budgets = { listForExams: async () => [EXAM_CONTEXT] };
  const freeTime = { execute: async () => DAY_BUDGET };

  const makeGenerate = (model: PlanModelPort) =>
    new GenerateStudentPlanUseCase(
      users,
      exams,
      budgets,
      catalogs,
      freeTime,
      plans,
      proposals,
      model,
    );

  const makeBatch = (
    generate: Pick<GenerateStudentPlanUseCase, "execute" | "isEligible">,
  ) => new GeneratePlansBatchUseCase(users, generate, proposals);

  return { users, plans, proposals, makeGenerate, makeBatch };
}

describe("advisor apply path", () => {
  it("apply: replaces entries exactly once and records applied with appliedAt", async () => {
    const h = await setup();
    const generate = h.makeGenerate(new FakePlanModel({ output: OUTPUT }));
    const replace = vi.spyOn(h.plans, "replacePlanEntries");

    const result = await generate.execute({ actor: counselor, studentId: "s1" });

    expect(replace).toHaveBeenCalledTimes(1);
    expect(result.status).toBe("applied");
    expect(result.entries).toHaveLength(7);

    const plan = await h.plans.findForStudent("s1");
    expect(
      plan?.entries.map((entry) => ({
        dayOfWeek: entry.dayOfWeek,
        subject: entry.subject,
        minutes: entry.minutes,
        testsTarget: entry.testsTarget,
        note: entry.note,
      })),
    ).toEqual(result.entries);
    expect(
      plan?.entries.every(
        (entry) => entry.testsTarget > 0 && entry.chapterIds.length === 0,
      ),
    ).toBe(true);
    expect(plan?.entries[0].note).toBe("بودجه — مشتق، ص ۱۰۵–۱۱۲");
    const entryTests = result.entries.reduce(
      (sum, entry) => sum + entry.testsTarget,
      0,
    );
    expect(entryTests).toBeGreaterThan(0);
    expect(plan?.testsTarget).toBe(entryTests);

    expect(h.proposals.rows).toHaveLength(1);
    expect(h.proposals.rows[0]).toMatchObject({
      studentId: "s1",
      status: "applied",
      failureReason: null,
      rawOutput: OUTPUT,
      appliedAt: expect.any(Date),
    });
  });

  it("apply: regeneration appends a new audit row and leaves the old one intact", async () => {
    const h = await setup();
    const changed = WEEK.map((row, index) =>
      index === 0 ? { ...row, minutes: 100 } : row,
    );
    const outputs = [OUTPUT, weekOutput(changed)];
    const model: PlanModelPort = {
      complete: async () => outputs.shift() ?? "",
    };
    const generate = h.makeGenerate(model);

    await generate.execute({ actor: counselor, studentId: "s1" });
    const firstRow = { ...h.proposals.rows[0] };
    await generate.execute({ actor: counselor, studentId: "s1" });

    expect(h.proposals.rows).toHaveLength(2);
    expect(h.proposals.rows[0]).toEqual(firstRow);
    expect(h.proposals.rows[1].status).toBe("applied");

    const plan = await h.plans.findForStudent("s1");
    expect(plan?.entries.find((entry) => entry.dayOfWeek === 0)?.minutes).toBe(
      100,
    );
  });
});

describe("advisor failure path", () => {
  it("no write: a model failure records failed and leaves plan rows untouched", async () => {
    const h = await setup();
    await h.plans.upsertHeader({
      studentId: "s1",
      counselorId: "c1",
      testsTarget: 300,
    });
    const before = await h.plans.findForStudent("s1");
    const replace = vi.spyOn(h.plans, "replacePlanEntries");
    const generate = h.makeGenerate(new FakePlanModel({ throwOnCall: true }));

    await expect(
      generate.execute({ actor: counselor, studentId: "s1" }),
    ).rejects.toBeInstanceOf(PlanModelError);

    expect(replace).not.toHaveBeenCalled();
    expect((await h.plans.findForStudent("s1"))?.entries).toEqual(
      before?.entries,
    );
    expect(h.proposals.rows).toHaveLength(1);
    expect(h.proposals.rows[0]).toMatchObject({
      status: "failed",
      rawOutput: "",
      appliedAt: null,
    });
    expect(h.proposals.rows[0].failureReason).toBeTruthy();
  });

  it("no write: an unparseable completion records failed and writes zero plan rows", async () => {
    const h = await setup();
    const replace = vi.spyOn(h.plans, "replacePlanEntries");
    const generate = h.makeGenerate(new FakePlanModel({ output: EMPTY_PLAN }));

    await expect(
      generate.execute({ actor: counselor, studentId: "s1" }),
    ).rejects.toBeInstanceOf(ValidationError);

    expect(replace).not.toHaveBeenCalled();
    expect(await h.plans.findForStudent("s1")).toBeNull();
    expect(h.proposals.rows[0]).toMatchObject({ status: "failed", appliedAt: null });
    expect(h.proposals.rows[0].failureReason).toContain("جلسهٔ معتبر");
  });

  it("no write: an incomplete week fails and leaves plan rows untouched", async () => {
    const h = await setup();
    await h.plans.upsertHeader({
      studentId: "s1",
      counselorId: "c1",
      testsTarget: 300,
    });
    const before = await h.plans.findForStudent("s1");
    const replace = vi.spyOn(h.plans, "replacePlanEntries");
    const sixDays = WEEK.filter((row) => row.day !== "جمعه");
    const generate = h.makeGenerate(
      new FakePlanModel({ output: weekOutput(sixDays) }),
    );

    await expect(
      generate.execute({ actor: counselor, studentId: "s1" }),
    ).rejects.toBeInstanceOf(ValidationError);

    expect(replace).not.toHaveBeenCalled();
    expect((await h.plans.findForStudent("s1"))?.entries).toEqual(
      before?.entries,
    );
    expect(h.proposals.rows).toHaveLength(1);
    expect(h.proposals.rows[0]).toMatchObject({
      status: "failed",
      appliedAt: null,
    });
    expect(h.proposals.rows[0].failureReason).toBe(INCOMPLETE_WEEK_MESSAGE);
  });

  it("no write: a dayTotals mismatch exhausts retries and writes zero plan rows", async () => {
    const h = await setup();
    const attempts = Math.max(1, env.LLM_RETRY_ATTEMPTS);
    const replace = vi.spyOn(h.plans, "replacePlanEntries");
    const mismatch = JSON.stringify({
      sessions: WEEK,
      dayTotals: totalsFor(WEEK).map((total) =>
        total.day === "دوشنبه" ? { ...total, tests: total.tests + 5 } : total,
      ),
    });
    let calls = 0;
    const model: PlanModelPort = {
      complete: async () => {
        calls += 1;
        return mismatch;
      },
    };

    await expect(
      h.makeGenerate(model).execute({ actor: counselor, studentId: "s1" }),
    ).rejects.toBeInstanceOf(ValidationError);

    expect(calls).toBe(attempts);
    expect(replace).not.toHaveBeenCalled();
    expect(await h.plans.findForStudent("s1")).toBeNull();
    expect(h.proposals.rows).toHaveLength(1);
    expect(h.proposals.rows[0]).toMatchObject({
      status: "failed",
      appliedAt: null,
    });
    expect(h.proposals.rows[0].failureReason).toBe(
      testsMismatchMessage("دوشنبه"),
    );
  });

  it("retry: a validation rejection is re-prompted with feedback and can succeed", async () => {
    const h = await setup();
    const warn = vi.spyOn(logger, "warn");
    const warnCalls = () =>
      warn.mock.calls as unknown as Array<[Record<string, unknown>, string]>;
    const outputs = [EMPTY_PLAN, OUTPUT];
    const feedbacks: Array<string | undefined> = [];
    const model: PlanModelPort = {
      complete: async (_prompt, options) => {
        feedbacks.push(options?.retryFeedback);
        return outputs.shift() ?? "";
      },
    };

    const result = await h
      .makeGenerate(model)
      .execute({ actor: counselor, studentId: "s1" });

    expect(result.entries).toHaveLength(7);
    expect(feedbacks).toHaveLength(2);
    expect(feedbacks[0]).toBeUndefined();
    expect(feedbacks[1]).toContain("Validator error");
    expect(feedbacks[1]).toContain("JSON");
    expect(feedbacks[1]).toContain("tests");
    expect(feedbacks[1]).toContain("dayTotals");

    const retry = warnCalls().find(
      ([, msg]) => msg === "plan generation retry",
    );
    expect(retry?.[0]).toMatchObject({
      service: "ai-advisor",
      studentId: "s1",
      counselorId: "c1",
      attempt: 1,
      maxAttempts: expect.any(Number),
    });
  });

  it("retry: always-bad JSON fails after LLM_RETRY_ATTEMPTS with one failed proposal", async () => {
    const h = await setup();
    const attempts = Math.max(1, env.LLM_RETRY_ATTEMPTS);
    const calls: Array<string | undefined> = [];
    const model: PlanModelPort = {
      complete: async (_prompt, options) => {
        calls.push(options?.retryFeedback);
        return EMPTY_PLAN;
      },
    };

    await expect(
      h.makeGenerate(model).execute({ actor: counselor, studentId: "s1" }),
    ).rejects.toBeInstanceOf(ValidationError);

    expect(calls).toHaveLength(attempts);
    expect(h.proposals.rows).toHaveLength(1);
    expect(h.proposals.rows[0]).toMatchObject({
      status: "failed",
      appliedAt: null,
    });
  });
});

describe("advisor owner gates", () => {
  it("owner: student, non-owner counselor and admin are forbidden and write nothing", async () => {
    const h = await setup();
    const generate = h.makeGenerate(new FakePlanModel({ output: OUTPUT }));
    const replace = vi.spyOn(h.plans, "replacePlanEntries");

    const denied: Actor[] = [
      { id: "s1", role: "student" },
      { id: "c2", role: "counselor" },
      { id: "a1", role: "admin" },
    ];
    for (const actor of denied) {
      await expect(
        generate.execute({ actor, studentId: "s1" }),
      ).rejects.toBeInstanceOf(ForbiddenError);
    }

    expect(replace).not.toHaveBeenCalled();
    expect(h.proposals.rows).toHaveLength(0);
  });

  it("owner: admin and non-owner counselor cannot transition a request", async () => {
    const h = await setup();
    const request: PlanReviewRequest = {
      id: "r1",
      studentId: "s1",
      studentName: "سارا",
      status: "open",
      message: "بازبینی",
      response: null,
      handledBy: null,
      resolvedAt: null,
      createdAt: new Date("2026-12-01T00:00:00.000Z"),
      updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    };
    const transition = vi.fn(async () => request);
    const requests: ReviewRequestRepositoryPort = {
      create: async () => request,
      findById: async (id) => (id === request.id ? request : null),
      list: async () => ({
        items: [request],
        page: 1,
        pageSize: 10,
        total: 1,
      }),
      transition,
      stats: async () => ({ open: 1, thisWeek: 1 }),
    };
    const useCase = new TransitionReviewRequestUseCase(requests, h.users);

    const denied: Actor[] = [
      { id: "a1", role: "admin" },
      { id: "s1", role: "student" },
      { id: "c2", role: "counselor" },
    ];
    for (const actor of denied) {
      await expect(
        useCase.execute({ actor, id: "r1", to: "in_review" }),
      ).rejects.toBeInstanceOf(ForbiddenError);
    }
    expect(transition).not.toHaveBeenCalled();
  });
});

describe("advisor batch", () => {
  it("batch: selects eligible own students, caps at 10 and advances remaining", async () => {
    const eligibleIds = Array.from({ length: 12 }, (_, i) => `b${i + 1}`);
    const h = await setup({
      students: [...eligibleIds, "b13"], // b13 has no target-exam data
      eligible: eligibleIds,
    });
    const batch = h.makeBatch(
      h.makeGenerate(new FakePlanModel({ output: OUTPUT })),
    );

    const first = await batch.execute({ actor: counselor });
    expect(first.generated).toBe(10);
    expect(first.failed).toEqual([]);
    expect(first.remaining).toBe(2);

    const second = await batch.execute({ actor: counselor });
    expect(second.generated).toBe(2);
    expect(second.remaining).toBe(0);

    const third = await batch.execute({ actor: counselor });
    expect(third.generated).toBe(0);
    expect(third.remaining).toBe(0);

    // 12 eligible students, never the ineligible one.
    expect(h.proposals.rows).toHaveLength(12);
    expect(h.proposals.rows.some((row) => row.studentId === "b13")).toBe(false);
  });

  it("batch: runs in chunks of five, not one student at a time", async () => {
    const ids = Array.from({ length: 10 }, (_, i) => `e${i + 1}`);
    const h = await setup({ students: ids });
    let inflight = 0;
    let maxInflight = 0;
    const model: PlanModelPort = {
      complete: async () => {
        inflight += 1;
        maxInflight = Math.max(maxInflight, inflight);
        await new Promise((resolve) => setTimeout(resolve, 5));
        inflight -= 1;
        return OUTPUT;
      },
    };
    const batch = h.makeBatch(h.makeGenerate(model));

    const summary = await batch.execute({ actor: counselor });
    expect(summary.generated).toBe(10);
    expect(maxInflight).toBeGreaterThan(1);
    expect(maxInflight).toBeLessThanOrEqual(5);
  });

  it("batch: isolates a per-student failure and never throws as a whole", async () => {
    const ids = Array.from({ length: 6 }, (_, i) => `d${i + 1}`);
    const h = await setup({ students: ids });
    const original = h.plans.replacePlanEntries.bind(h.plans);
    vi.spyOn(h.plans, "replacePlanEntries").mockImplementation(async (input) => {
      if (input.studentId === "d3") throw new Error("write failed");
      return original(input);
    });
    const batch = h.makeBatch(
      h.makeGenerate(new FakePlanModel({ output: OUTPUT })),
    );

    const summary = await batch.execute({ actor: counselor });
    expect(summary.generated).toBe(5);
    expect(summary.failed).toEqual([
      { studentId: "d3", reason: "write failed" },
    ]);
  });

  it("batch: admin and student cannot run the batch", async () => {
    const h = await setup();
    const batch = h.makeBatch(
      h.makeGenerate(new FakePlanModel({ output: OUTPUT })),
    );
    await expect(
      batch.execute({ actor: { id: "a1", role: "admin" } }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      batch.execute({ actor: { id: "s1", role: "student" } }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(h.proposals.rows).toHaveLength(0);
  });
});

describe("advisor observability", () => {
  it("logging: start, success, failure and batch lines carry the advisor fields", async () => {
    const info = vi.spyOn(logger, "info");
    const warn = vi.spyOn(logger, "warn");
    const infoCalls = () =>
      info.mock.calls as unknown as Array<[Record<string, unknown>, string]>;
    const warnCalls = () =>
      warn.mock.calls as unknown as Array<[Record<string, unknown>, string]>;

    const h = await setup();
    await h
      .makeGenerate(new FakePlanModel({ output: OUTPUT }))
      .execute({ actor: counselor, studentId: "s1" });

    expect(
      infoCalls().find(([, msg]) => msg === "plan generation start")?.[0],
    ).toMatchObject({
      service: "ai-advisor",
      studentId: "s1",
      counselorId: "c1",
      model: env.LLM_MODEL,
    });
    expect(
      infoCalls().find(([, msg]) => msg === "plan generation succeeded")?.[0],
    ).toMatchObject({
      service: "ai-advisor",
      studentId: "s1",
      counselorId: "c1",
      durationMs: expect.any(Number),
      proposalId: expect.any(String),
      entryCount: 7,
    });

    await expect(
      h
        .makeGenerate(new FakePlanModel({ throwOnCall: true }))
        .execute({ actor: counselor, studentId: "s1" }),
    ).rejects.toBeInstanceOf(PlanModelError);

    const failure = warnCalls().find(
      ([, msg]) => msg === "plan generation failed",
    )?.[0];
    expect(failure).toMatchObject({
      service: "ai-advisor",
      studentId: "s1",
      counselorId: "c1",
      durationMs: expect.any(Number),
      failureReason: expect.any(String),
      errorType: expect.any(String),
    });
    expect(failure).not.toHaveProperty("prompt");

    info.mockClear();
    await h
      .makeBatch(h.makeGenerate(new FakePlanModel({ output: OUTPUT })))
      .execute({ actor: counselor });

    expect(
      infoCalls().find(([, msg]) => msg === "plan generation batch start")?.[0],
    ).toMatchObject({
      service: "ai-advisor",
      counselorId: "c1",
      eligibleCount: 2,
      batchCount: 2,
    });
    expect(
      infoCalls().find(([, msg]) => msg === "plan generation batch done")?.[0],
    ).toMatchObject({
      service: "ai-advisor",
      counselorId: "c1",
      durationMs: expect.any(Number),
      generated: 2,
      failedCount: 0,
      remaining: 0,
    });
  });
});
