/**
 * In-memory roster + student-context store for the `UI_MOCK=1` branch
 * (UI gate only). Students are seeded lazily per requesting counselor, so the
 * use case's ownership filter still runs against fake rows with real types;
 * `empty` demos the honest empty state, `fail` demos a per-card read failure.
 */

import {
  iranDayKey,
  shiftDayKey,
  weekStartKey,
} from "@/modules/advising/domain/day-key";
import { goalProgress } from "@/modules/advising/domain/weekly-goal";
import type {
  HomeworkItem,
  Page,
  PhysicalProfile,
  StudentSummary,
} from "@/modules/advising/domain/models";
import type { UserRepositoryPort } from "@/modules/advising/domain/ports";
import type {
  GetStudentContextUseCase,
  SnapshotWeekRow,
  StudentContextView,
} from "@/modules/advising/application/student-context";
import type { Actor } from "@/modules/advising/application/planning-access";
import type {
  StudentStudyPlanView,
  StudyPlanSubjectRow,
} from "@/modules/advising/application/study-plan";
import { createAdvisingFakes } from "./advising";

type PlanSeed = {
  rows: Array<{
    subject: string;
    plannedMinutes: number;
    studiedMinutes: number;
    testsDone: number;
    testsTarget: number;
  }>;
  testsDone: number;
  testsTarget: number;
};

type ContextSeed = {
  plan: PlanSeed | null;
  homework: HomeworkItem[];
  weeks: SnapshotWeekRow[];
  /** Demo the per-block honest failure on this card. */
  failBlocks?: boolean;
};

const EMPTY_PROFILE: PhysicalProfile = {
  age: null,
  gender: null,
  heightCm: null,
  weightKg: null,
  activityLevel: null,
  dietGoal: null,
};

function planView(
  student: StudentSummary,
  seed: PlanSeed | null,
  weekKey: string,
): StudentStudyPlanView {
  const rows: StudyPlanSubjectRow[] = (seed?.rows ?? []).map((row) => ({
    ...row,
    shortfallMinutes: Math.max(0, row.plannedMinutes - row.studiedMinutes),
  }));
  const plannedMinutes = rows.reduce((sum, row) => sum + row.plannedMinutes, 0);
  const studiedMinutes = rows.reduce((sum, row) => sum + row.studiedMinutes, 0);
  const testsTarget = seed?.testsTarget ?? 0;
  const totals = {
    plannedMinutes,
    studiedMinutes,
    shortfallMinutes: Math.max(0, plannedMinutes - studiedMinutes),
    testsDone: seed?.testsDone ?? 0,
    testsTarget,
  };
  return {
    plan: seed
      ? {
          id: `${student.id}:plan`,
          studentId: student.id,
          counselorId: student.counselorId ?? "",
          testsTarget,
          entries: [],
          createdAt: new Date(2026, 9, 1),
          updatedAt: new Date(2026, 9, 1),
        }
      : null,
    weekKey,
    entries: [],
    tableEntries: [],
    schoolProgram: [],
    weeklySchedule: [],
    goalProgress: goalProgress(
      null,
      { studyMinutesTarget: plannedMinutes, testsTarget },
      studiedMinutes,
    ),
    loggedMinutesByEntry: {},
    testsBySubject: {},
    rows,
    totals,
    student: {
      fullName: student.fullName,
      grade: student.grade,
      fieldOfStudy: student.fieldOfStudy,
    },
    canWrite: true,
  };
}

function contextFor(
  student: StudentSummary,
  seed: ContextSeed,
  todayKey: string,
): StudentContextView {
  const weekKey = weekStartKey(todayKey);
  return {
    canWrite: true,
    goalType: "konkur",
    plan: planView(student, seed.plan, weekKey),
    exams: { status: "ok", data: [] },
    grades: { status: "ok", data: [] },
    weeklyHistory: seed.failBlocks
      ? { status: "failed" }
      : { status: "ok", data: seed.weeks },
    homework: seed.failBlocks
      ? { status: "failed" }
      : {
          status: "ok",
          data: {
            items: seed.homework,
            page: 1,
            pageSize: 50,
            total: seed.homework.length,
          },
        },
    nutrition: {
      status: "ok",
      data: { profile: EMPTY_PROFILE, energy: null, todayKey, todayPlan: null },
    },
    freeTime: {
      status: "ok",
      data: {
        dayKey: todayKey,
        freeMinutes: null,
        suggestedMinutes: 0,
        usedMinutes: 0,
        remainingMinutes: 0,
        plans: [],
        candidates: [],
      },
    },
    examContexts: { status: "ok", data: [] },
  };
}

function homework(
  studentId: string,
  index: number,
  deadline: Date,
  completedAt: Date | null,
): HomeworkItem {
  return {
    id: `${studentId}:hw-${index}`,
    studentId,
    title: `تکلیف نمونه ${index}`,
    subject: "zist",
    priority: "medium",
    deadline,
    completedAt,
    spentMinutes: null,
    createdAt: new Date(2026, 9, 1),
    updatedAt: new Date(2026, 9, 1),
  };
}

function at(dayKey: string): Date {
  return new Date(`${dayKey}T12:00:00.000Z`);
}

type DemoKind = "behind" | "no-plan" | "healthy";

/** Three grades across the 12 demo rows so the grade filter visibly narrows. */
const GRADES = ["دهم", "یازدهم", "دوازدهم"] as const;

/** The three demo shapes, so the named and generated rows cannot drift. */
function demoSeed(
  kind: DemoKind,
  studentId: string,
  dates: {
    currentWeek: string;
    lastWeek: string;
    yesterday: string;
    tomorrow: string;
  },
  failBlocks = false,
): ContextSeed {
  if (kind === "no-plan") {
    return {
      plan: null,
      homework: [homework(studentId, 1, at(dates.tomorrow), null)],
      weeks: [],
    };
  }
  if (kind === "healthy") {
    return {
      plan: {
        rows: [
          {
            subject: "zist",
            plannedMinutes: 120,
            studiedMinutes: 120,
            testsDone: 40,
            testsTarget: 40,
          },
        ],
        testsDone: 40,
        testsTarget: 40,
      },
      homework: [
        homework(studentId, 1, at(dates.tomorrow), null),
        homework(
          studentId,
          2,
          at(dates.yesterday),
          new Date(`${dates.yesterday}T15:00:00.000Z`),
        ),
      ],
      weeks: [
        { weekKey: dates.currentWeek, testsDone: 40, loggedBlocks: 2 },
        { weekKey: dates.lastWeek, testsDone: 30, loggedBlocks: 1 },
      ],
    };
  }
  return {
    plan: {
      rows: [
        {
          subject: "zist",
          plannedMinutes: 180,
          studiedMinutes: 60,
          testsDone: 40,
          testsTarget: 60,
        },
        {
          subject: "shimi",
          plannedMinutes: 90,
          studiedMinutes: 90,
          testsDone: 0,
          testsTarget: 40,
        },
      ],
      testsDone: 40,
      testsTarget: 100,
    },
    homework: [
      homework(studentId, 1, at(dates.yesterday), null),
      homework(studentId, 2, at(dates.tomorrow), null),
    ],
    weeks: [
      { weekKey: dates.currentWeek, testsDone: 60, loggedBlocks: 3 },
      { weekKey: dates.lastWeek, testsDone: 0, loggedBlocks: 0 },
    ],
    failBlocks,
  };
}

export interface CounselorDashboardMockOptions {
  /** `UI_MOCK_EMPTY=1`: no students → the honest empty state. */
  empty?: boolean;
  /** `UI_MOCK_FAIL=1`: one card fails its block reads. */
  fail?: boolean;
}

export class InMemoryCounselorDashboard
  implements
    Pick<UserRepositoryPort, "listStudentsPaged">,
    Pick<GetStudentContextUseCase, "execute">
{
  private readonly advising = createAdvisingFakes();
  private readonly contexts = new Map<string, StudentContextView>();
  private readonly seeded = new Set<string>();
  private readonly empty: boolean;
  private readonly fail: boolean;

  constructor(options: CounselorDashboardMockOptions = {}) {
    this.empty = options.empty ?? false;
    this.fail = options.fail ?? false;
  }

  async listStudentsPaged(
    scope: "mine" | "unassigned",
    counselorId: string,
    page: number,
    pageSize: number,
    q?: string,
  ): Promise<Page<StudentSummary>> {
    if (!this.empty) await this.seed(counselorId);
    return this.advising.users.listStudentsPaged(
      scope,
      counselorId,
      page,
      pageSize,
      q,
    );
  }

  async execute(input: {
    actor: Actor;
    studentId: string;
  }): Promise<StudentContextView> {
    // The use case scopes rows before calling here; a miss is a real bug.
    const context = this.contexts.get(input.studentId);
    if (!context) throw new Error("mock: unknown student");
    return context;
  }

  private async seed(counselorId: string): Promise<void> {
    if (this.seeded.has(counselorId)) return;
    this.seeded.add(counselorId);

    const todayKey = iranDayKey(new Date());
    const currentWeek = weekStartKey(todayKey);
    const lastWeek = shiftDayKey(currentWeek, -7);
    const yesterday = shiftDayKey(todayKey, -1);
    const tomorrow = shiftDayKey(todayKey, 1);

    const behind = await this.student(counselorId, "demo-1", "سارا محمدی", "دوازدهم");
    const noPlan = await this.student(counselorId, "demo-2", "رضا کریمی", "یازدهم");
    const healthy = await this.student(counselorId, "demo-3", "نیلوفر احمدی", "دهم");
    const dates = { currentWeek, lastWeek, yesterday, tomorrow };

    this.contexts.set(
      behind.id,
      contextFor(
        behind,
        demoSeed("behind", behind.id, dates, this.fail),
        todayKey,
      ),
    );
    this.contexts.set(
      noPlan.id,
      contextFor(noPlan, demoSeed("no-plan", noPlan.id, dates), todayKey),
    );
    this.contexts.set(
      healthy.id,
      contextFor(healthy, demoSeed("healthy", healthy.id, dates), todayKey),
    );

    // Nine more rows: without them the table never has a second page and the
    // filters have nothing to narrow.
    const extra = [
      "علی نادری",
      "مریم شریفی",
      "حسین کاظمی",
      "فاطمه رحیمی",
      "محمد اکبری",
      "زهرا موسوی",
      "سینا جعفری",
      "الهام قاسمی",
      "پویا سلطانی",
    ] as const;
    const kinds = ["behind", "no-plan", "healthy"] as const;
    for (const [index, fullName] of extra.entries()) {
      const student = await this.student(
        counselorId,
        `demo-${index + 4}`,
        fullName,
        GRADES[(index + 3) % GRADES.length],
      );
      this.contexts.set(
        student.id,
        contextFor(
          student,
          demoSeed(kinds[index % kinds.length], student.id, dates),
          todayKey,
        ),
      );
    }
  }

  private student(
    counselorId: string,
    key: string,
    fullName: string,
    grade: string,
  ): Promise<StudentSummary> {
    return this.advising.users
      .create({
        id: `${counselorId}:${key}`,
        username: `${counselorId}-${key}`,
        email: null,
        role: "student",
        fullName,
        grade,
        fieldOfStudy: "علوم تجربی",
        schoolName: null,
        groupId: null,
        counselorId,
        passwordHash: "mock",
      })
      .then((user) => ({
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        grade: user.grade,
        fieldOfStudy: user.fieldOfStudy,
        schoolName: user.schoolName,
        groupId: user.groupId,
        groupName: null,
        counselorId: user.counselorId,
      }));
  }
}
