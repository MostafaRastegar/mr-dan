import { describe, expect, it } from "vitest";

import {
  deriveStudentAlerts,
  GetCounselorDashboardUseCase,
} from "@/modules/advising/application/counselor-dashboard";
import type {
  SnapshotWeekRow,
  StudentContextView,
} from "@/modules/advising/application/student-context";
import type {
  StudyPlanSubjectRow,
  StudyPlanTotals,
} from "@/modules/advising/application/study-plan";
import type { Actor } from "@/modules/advising/application/planning-access";
import { shiftDayKey, weekStartKey } from "@/modules/advising/domain/day-key";
import type {
  HomeworkItem,
  Page,
  StudentSummary,
} from "@/modules/advising/domain/models";
import type { UserRepositoryPort } from "@/modules/advising/domain/ports";

const TODAY = "2026-11-20";
const CURRENT_WEEK = weekStartKey(TODAY);
const LAST_WEEK = shiftDayKey(CURRENT_WEEK, -7);

const EMPTY_TOTALS: StudyPlanTotals = {
  plannedMinutes: 0,
  studiedMinutes: 0,
  shortfallMinutes: 0,
  testsDone: 0,
  testsTarget: 0,
};

const NO_PROGRESS = {
  studyMinutes: 0,
  studyMinutesTarget: 0,
  testsDone: 0,
  testsTarget: 0,
  studyPercent: 0,
  testsPercent: 0,
};

type PlanInput = { rows: StudyPlanSubjectRow[]; totals: StudyPlanTotals } | null;

function contextOf(input: {
  plan?: PlanInput;
  homework?: HomeworkItem[];
  weeks?: SnapshotWeekRow[];
  homeworkFailed?: boolean;
} = {}): StudentContextView {
  const plan = input.plan ?? null;
  return {
    canWrite: true,
    goalType: "konkur",
    plan: {
      plan: plan
        ? {
            id: "plan-1",
            studentId: "student-1",
            counselorId: "counselor-1",
            testsTarget: plan.totals.testsTarget,
            entries: [],
            createdAt: new Date(2026, 9, 1),
            updatedAt: new Date(2026, 9, 1),
          }
        : null,
      weekKey: CURRENT_WEEK,
      entries: [],
      tableEntries: [],
      schoolProgram: [],
      weeklySchedule: [],
      goalProgress: NO_PROGRESS,
      loggedMinutesByEntry: {},
      testsBySubject: {},
      rows: plan?.rows ?? [],
      totals: plan?.totals ?? EMPTY_TOTALS,
      student: { fullName: "دانش‌آموز", grade: null, fieldOfStudy: null },
      canWrite: true,
    },
    exams: { status: "ok", data: [] },
    grades: { status: "ok", data: [] },
    weeklyHistory: { status: "ok", data: input.weeks ?? [] },
    homework: input.homeworkFailed
      ? { status: "failed" }
      : {
          status: "ok",
          data: {
            items: input.homework ?? [],
            page: 1,
            pageSize: 50,
            total: (input.homework ?? []).length,
          },
        },
    nutrition: { status: "failed" },
    freeTime: { status: "failed" },
    examContexts: { status: "ok", data: [] },
  };
}

function subjectRow(
  subject: string,
  plannedMinutes: number,
  studiedMinutes: number,
): StudyPlanSubjectRow {
  return {
    subject,
    plannedMinutes,
    studiedMinutes,
    shortfallMinutes: Math.max(0, plannedMinutes - studiedMinutes),
    testsDone: 0,
    testsTarget: 0,
  };
}

function homeworkItem(
  id: string,
  deadlineKey: string,
  completedAt: Date | null = null,
): HomeworkItem {
  return {
    id,
    studentId: "student-1",
    title: "تکلیف",
    subject: "zist",
    priority: "medium",
    deadline: new Date(`${deadlineKey}T12:00:00.000Z`),
    completedAt,
    spentMinutes: null,
    createdAt: new Date(2026, 9, 1),
    updatedAt: new Date(2026, 9, 1),
  };
}

function summary(id: string, counselorId: string): StudentSummary {
  return {
    id,
    username: id,
    fullName: `student ${id}`,
    grade: "دوازدهم",
    fieldOfStudy: "علوم تجربی",
    schoolName: null,
    groupId: null,
    groupName: null,
    counselorId,
  };
}

function countOf(
  alerts: ReturnType<typeof deriveStudentAlerts>,
  signal: string,
): number {
  return alerts.find((alert) => alert.signal === signal)?.count ?? 0;
}

describe("deriveStudentAlerts", () => {
  it("S1 alerts for homework overdue before today, not for a deadline today", () => {
    const alerts = deriveStudentAlerts(
      contextOf({
        homework: [
          homeworkItem("overdue", shiftDayKey(TODAY, -1)),
          homeworkItem("due-today", TODAY),
          homeworkItem(
            "done",
            shiftDayKey(TODAY, -2),
            new Date(`${TODAY}T10:00:00.000Z`),
          ),
        ],
      }),
      TODAY,
    );
    expect(countOf(alerts, "S1")).toBe(1);
  });

  it("S2 alerts for every subject with a shortfall, none when shortfall is zero", () => {
    const behind = deriveStudentAlerts(
      contextOf({
        plan: {
          rows: [subjectRow("zist", 120, 40), subjectRow("shimi", 60, 60)],
          totals: { ...EMPTY_TOTALS, plannedMinutes: 180, studiedMinutes: 100 },
        },
      }),
      TODAY,
    );
    expect(countOf(behind, "S2")).toBe(1);

    const onTrack = deriveStudentAlerts(
      contextOf({
        plan: {
          rows: [subjectRow("zist", 60, 60)],
          totals: { ...EMPTY_TOTALS, plannedMinutes: 60, studiedMinutes: 60 },
        },
      }),
      TODAY,
    );
    expect(countOf(onTrack, "S2")).toBe(0);
  });

  it("S3 alerts for one of the last 2 Iran weeks without a logged block", () => {
    const plan = {
      rows: [subjectRow("zist", 60, 60)],
      totals: { ...EMPTY_TOTALS, plannedMinutes: 60, studiedMinutes: 60 },
    };
    const behind = deriveStudentAlerts(
      contextOf({
        plan,
        weeks: [
          { weekKey: CURRENT_WEEK, testsDone: 10, loggedBlocks: 2 },
          { weekKey: LAST_WEEK, testsDone: 0, loggedBlocks: 0 },
        ],
      }),
      TODAY,
    );
    expect(countOf(behind, "S3")).toBe(1);

    const onTrack = deriveStudentAlerts(
      contextOf({
        plan,
        weeks: [
          { weekKey: CURRENT_WEEK, testsDone: 10, loggedBlocks: 2 },
          { weekKey: LAST_WEEK, testsDone: 8, loggedBlocks: 1 },
        ],
      }),
      TODAY,
    );
    expect(countOf(onTrack, "S3")).toBe(0);

    // Without a plan the week signal is not the counselor's to read (S5 instead).
    const noPlan = deriveStudentAlerts(
      contextOf({
        weeks: [{ weekKey: LAST_WEEK, testsDone: 0, loggedBlocks: 0 }],
      }),
      TODAY,
    );
    expect(countOf(noPlan, "S3")).toBe(0);
  });

  it("S4 reports the exact tests gap against the weekly target", () => {
    const alerts = deriveStudentAlerts(
      contextOf({
        plan: {
          rows: [subjectRow("zist", 60, 60)],
          totals: { ...EMPTY_TOTALS, testsTarget: 100, testsDone: 60 },
        },
      }),
      TODAY,
    );
    expect(countOf(alerts, "S4")).toBe(40);

    const met = deriveStudentAlerts(
      contextOf({
        plan: {
          rows: [subjectRow("zist", 60, 60)],
          totals: { ...EMPTY_TOTALS, testsTarget: 100, testsDone: 100 },
        },
      }),
      TODAY,
    );
    expect(countOf(met, "S4")).toBe(0);
  });

  it("S5 alerts once when the student has no study plan", () => {
    const alerts = deriveStudentAlerts(contextOf(), TODAY);
    expect(alerts).toEqual([
      { signal: "S5", count: 1, label: "پلن مطالعه ندارد" },
    ]);
  });

  it("returns no alerts for an on-track student", () => {
    const alerts = deriveStudentAlerts(
      contextOf({
        plan: {
          rows: [subjectRow("zist", 60, 60)],
          totals: { ...EMPTY_TOTALS, plannedMinutes: 60, studiedMinutes: 60 },
        },
        homework: [homeworkItem("done", shiftDayKey(TODAY, -2), new Date(TODAY))],
        weeks: [{ weekKey: CURRENT_WEEK, testsDone: 10, loggedBlocks: 3 }],
      }),
      TODAY,
    );
    expect(alerts).toEqual([]);
  });
});

function usersOf(
  rows: StudentSummary[],
): Pick<UserRepositoryPort, "listStudentsPaged"> {
  return {
    async listStudentsPaged(): Promise<Page<StudentSummary>> {
      return { items: rows, page: 1, pageSize: 50, total: rows.length };
    },
  };
}

function contextPort(
  byStudent: Record<string, StudentContextView | Error>,
): { execute: (input: { actor: Actor; studentId: string }) => Promise<StudentContextView> } {
  return {
    async execute(input) {
      const value = byStudent[input.studentId];
      if (!value) throw new Error(`no context for ${input.studentId}`);
      if (value instanceof Error) throw value;
      return value;
    },
  };
}

const COUNSELOR: Actor = { id: "counselor-1", role: "counselor" };

describe("GetCounselorDashboardUseCase", () => {
  it("scope: lists only the actor's own students even when the repository over-returns", async () => {
    const rows = [
      summary("mine-1", "counselor-1"),
      summary("foreign", "counselor-2"),
      summary("mine-2", "counselor-1"),
    ];
    const useCase = new GetCounselorDashboardUseCase(
      usersOf(rows),
      contextPort({
        "mine-1": contextOf(),
        "mine-2": contextOf(),
        foreign: contextOf(),
      }),
    );

    const view = await useCase.execute({ actor: COUNSELOR, todayKey: TODAY });
    expect(view.students.map((row) => row.student.id)).toEqual([
      "mine-1",
      "mine-2",
    ]);
    expect(view.unassigned).toBeNull();
  });

  it("returns the honest empty view for an admin, never another counselor's rows", async () => {
    const useCase = new GetCounselorDashboardUseCase(
      usersOf([summary("mine-1", "counselor-1")]),
      contextPort({ "mine-1": contextOf() }),
    );

    // Admin holds `group:manage`, so the roster read happens; it must still
    // never surface a student owned by another counselor.
    const view = await useCase.execute({
      actor: { id: "admin-1", role: "admin" },
      todayKey: TODAY,
    });
    expect(view).toEqual({
      students: [],
      unassigned: null,
      reviewRequests: null,
      batchRemaining: null,
    });
  });

  it("returns an empty list for a counselor with an empty roster", async () => {
    const useCase = new GetCounselorDashboardUseCase(
      usersOf([]),
      contextPort({}),
    );
    const view = await useCase.execute({ actor: COUNSELOR, todayKey: TODAY });
    expect(view.students).toEqual([]);
  });

  it("marks a failed block read honestly and leaves other students untouched", async () => {
    const useCase = new GetCounselorDashboardUseCase(
      usersOf([
        summary("broken", "counselor-1"),
        summary("healthy", "counselor-1"),
        summary("gone", "counselor-1"),
      ]),
      contextPort({
        broken: contextOf({
          plan: {
            rows: [subjectRow("zist", 60, 60)],
            totals: { ...EMPTY_TOTALS, plannedMinutes: 60, studiedMinutes: 60, testsTarget: 100, testsDone: 60 },
          },
          homeworkFailed: true,
        }),
        healthy: contextOf({
          plan: {
            rows: [subjectRow("zist", 60, 60)],
            totals: { ...EMPTY_TOTALS, plannedMinutes: 60, studiedMinutes: 60 },
          },
          weeks: [{ weekKey: CURRENT_WEEK, testsDone: 10, loggedBlocks: 2 }],
        }),
        gone: new Error("student deleted mid-read"),
      }),
    );

    const view = await useCase.execute({ actor: COUNSELOR, todayKey: TODAY });
    expect(view.students).toHaveLength(3);
    expect(view.students[0]).toMatchObject({
      student: { id: "broken" },
      alerts: [{ signal: "S4", count: 40 }],
      blockFailed: true,
    });
    expect(view.students[1]).toMatchObject({
      student: { id: "healthy" },
      alerts: [],
      blockFailed: false,
    });
    expect(view.students[2]).toMatchObject({
      student: { id: "gone" },
      blockFailed: true,
    });
  });
});
