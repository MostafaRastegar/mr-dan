/**
 * In-memory read models for the `UI_MOCK=1` branch (UI gate only).
 *
 * Implements the same `execute(...)` contracts as the real use cases, so the
 * pages and views stay unchanged. `empty` demos the honest empty states and
 * `fail` throws like a failed read so the route error state renders. The
 * production branch keeps the Prisma-backed use cases (`container.test.ts`).
 */

import type {
  CatalogOptions,
  GetCatalogOptionsUseCase,
} from "@/modules/advising/application/catalog-options";
import type {
  GetStudentStudyPlanUseCase,
  StudentStudyPlanView,
} from "@/modules/advising/application/study-plan";
import type { ListSchoolProgramUseCase } from "@/modules/advising/application/school-program";
import type { ListHomeworkUseCase } from "@/modules/advising/application/homework";
import type { Actor } from "@/modules/advising/application/planning-access";
import { currentWeekKey } from "@/modules/advising/application/weekly-goal";
import type {
  EnergyEstimate,
  GetNutritionOverviewUseCase,
  NutritionOverview,
} from "@/modules/advising/application/nutrition";
import type {
  DayBudget,
  GetDayBudgetUseCase,
} from "@/modules/advising/application/free-time";
import type {
  GetLeisureSuggestionUseCase,
  LeisureOverview,
} from "@/modules/advising/application/leisure";
import type { CounselorRosterUseCase } from "@/modules/advising/application/groups";
import type { GetProfileUseCase } from "@/modules/advising/application/profile";
import type {
  GetStudyProfileUseCase,
  StudyProfileView,
} from "@/modules/advising/application/study-profile";
import { computeEnergy, mealDistribution } from "@/modules/advising/domain/energy";
import { suggestLeisure } from "@/modules/advising/domain/leisure";
import { iranDayKey, startOfIranDay } from "@/modules/advising/domain/day-key";
import type {
  BookRow,
  Chapter,
  FieldRow,
  GradeRow,
  GroupSummary,
  HomeworkItem,
  Page,
  ProfileView,
  SchoolProgramEntry,
  StudentSummary,
  StudyPlan,
  StudyPlanEntry,
  SubjectRow,
  UserAccount,
} from "@/modules/advising/domain/models";

export interface MockReadOptions {
  /** `UI_MOCK_EMPTY=1`: an honest empty read model. */
  empty?: boolean;
  /** `UI_MOCK_FAIL=1`: the read throws so the error state demos. */
  fail?: boolean;
}

const STUDENT_ID = "mock-student";
const STUDENT_NAME = "سارا محمدی";
const FIXED = new Date("2026-11-20T00:00:00.000Z");

export const MOCK_CATALOG_SUBJECTS: readonly SubjectRow[] = [
  ["zist", "زیست‌شناسی"],
  ["shimi", "شیمی"],
  ["fizik", "فیزیک"],
  ["riazi", "ریاضی"],
  ["zamin", "زمین‌شناسی"],
  ["farsi", "فارسی"],
  ["arabic", "عربی"],
  ["dini", "دین و زندگی"],
  ["english", "زبان انگلیسی"],
].map(([slug, label], index) => ({
  id: `subject-${slug}`,
  slug,
  label,
  fieldLabels: [],
  gradeLabels: [],
  active: true,
  sortOrder: index,
}));

export const MOCK_CATALOG_GRADES: readonly GradeRow[] = ["دهم", "یازدهم", "دوازدهم"].map(
  (label, index) => ({
    id: `grade-${index}`,
    label,
    active: true,
    sortOrder: index,
  }),
);

export const MOCK_CATALOG_FIELDS: readonly FieldRow[] = ["علوم تجربی", "ریاضی فیزیک"].map(
  (label, index) => ({
    id: `field-${index}`,
    label,
    active: true,
    sortOrder: index,
  }),
);

const ROSTER_GROUPS: readonly GroupSummary[] = [
  {
    id: "mock-group-1",
    name: "گروه الف",
    description: null,
    targetGrade: "دوازدهم",
    targetField: "علوم تجربی",
    color: "var(--brand)",
    counselorId: "mock-counselor",
    studentCount: 2,
  },
  {
    id: "mock-group-2",
    name: "گروه ب",
    description: null,
    targetGrade: null,
    targetField: null,
    color: "#2e7cd6",
    counselorId: "mock-counselor",
    studentCount: 1,
  },
];

function rosterStudent(
  index: number,
  fullName: string,
  grade: string,
  group: { id: string; name: string } | null,
): StudentSummary {
  return {
    id: `mock-student-${index}`,
    username: `student-${index}`,
    fullName,
    grade,
    fieldOfStudy: "علوم تجربی",
    schoolName: null,
    groupId: group?.id ?? null,
    groupName: group?.name ?? null,
    counselorId: "mock-counselor",
  };
}

const MY_STUDENTS: readonly StudentSummary[] = [
  rosterStudent(1, "سارا محمدی", "دوازدهم", ROSTER_GROUPS[0]),
  rosterStudent(2, "رضا کریمی", "یازدهم", ROSTER_GROUPS[0]),
  rosterStudent(3, "نیلوفر احمدی", "دهم", ROSTER_GROUPS[1]),
];

const UNASSIGNED_STUDENTS: readonly StudentSummary[] = [
  rosterStudent(4, "علی نادری", "دوازدهم", null),
  rosterStudent(5, "مریم شریفی", "یازدهم", null),
];

function pageOf<T>(rows: readonly T[], page: number): Page<T> {
  const pageSize = 10;
  return {
    items: rows.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    total: rows.length,
  };
}

/** Read fake for the counselor roster (`students` page) under `UI_MOCK=1`. */
export class InMemoryCounselorRoster
  implements Pick<CounselorRosterUseCase, "execute">
{
  constructor(private readonly options: MockReadOptions = {}) {}

  async execute(
    input: Parameters<CounselorRosterUseCase["execute"]>[0],
  ): ReturnType<CounselorRosterUseCase["execute"]> {
    if (this.options.fail) throw new Error("mock: counselor roster read failed");
    const empty = this.options.empty ?? false;
    const myPage = Math.max(1, Number(input.myPage ?? "1") || 1);
    const unassignedPage = Math.max(
      1,
      Number(input.unassignedPage ?? "1") || 1,
    );
    return {
      groups: empty ? [] : [...ROSTER_GROUPS],
      myStudents: pageOf(empty ? [] : MY_STUDENTS, myPage),
      unassigned: pageOf(empty ? [] : UNASSIGNED_STUDENTS, unassignedPage),
      assignable: empty ? [] : [...UNASSIGNED_STUDENTS],
    };
  }
}

export class InMemoryCatalogOptions
  implements Pick<GetCatalogOptionsUseCase, "execute">
{
  constructor(private readonly options: MockReadOptions = {}) {}

  async execute(): Promise<CatalogOptions> {
    if (this.options.fail) throw new Error("mock: catalog read failed");
    if (this.options.empty) {
      return { fields: [], grades: [], subjects: [], subjectLabels: {} };
    }
    return {
      fields: [...MOCK_CATALOG_FIELDS],
      grades: [...MOCK_CATALOG_GRADES],
      subjects: [...MOCK_CATALOG_SUBJECTS],
      subjectLabels: Object.fromEntries(
        MOCK_CATALOG_SUBJECTS.map((row) => [row.slug, row.label]),
      ),
    };
  }
}

const DEMO_CHAPTERS: readonly Chapter[] = [
  {
    id: "zist-12-1",
    subject: "zist",
    field: "علوم تجربی",
    grade: "دوازدهم",
    number: 1,
    title: "مولکول‌های اطلاعاتی",
    active: true,
  },
  {
    id: "shimi-12-1",
    subject: "shimi",
    field: "علوم تجربی",
    grade: "دوازدهم",
    number: 1,
    title: "مولکول‌ها در خدمت تندرستی",
    active: true,
  },
  {
    id: "riazi-12-1",
    subject: "riazi",
    field: "ریاضی فیزیک",
    grade: "دوازدهم",
    number: 1,
    title: "تابع",
    active: true,
  },
];

export function demoChapters(): Chapter[] {
  return DEMO_CHAPTERS.map((row) => ({ ...row }));
}

const ENTRY_TEMPLATE: readonly {
  dayOfWeek: number;
  subject: string;
  minutes: number;
  testsTarget: number;
  chapterIds: string[];
  note: string | null;
}[] = [
  {
    dayOfWeek: 0,
    subject: "zist",
    minutes: 90,
    testsTarget: 30,
    chapterIds: ["zist-12-1"],
    note: "فصل ۳، ص ۴۰–۵۵",
  },
  {
    dayOfWeek: 1,
    subject: "riazi",
    minutes: 60,
    testsTarget: 20,
    chapterIds: ["riazi-12-1"],
    note: null,
  },
  {
    dayOfWeek: 3,
    subject: "shimi",
    minutes: 75,
    testsTarget: 25,
    chapterIds: ["shimi-12-1"],
    note: "مرور فصل ۲",
  },
];

function demoEntries(studentId: string): StudyPlanEntry[] {
  return ENTRY_TEMPLATE.map((entry, index) => ({
    id: `${studentId}:entry-${index + 1}`,
    studentId,
    dayOfWeek: entry.dayOfWeek,
    subject: entry.subject,
    minutes: entry.minutes,
    testsTarget: entry.testsTarget,
    chapterIds: [...entry.chapterIds],
    note: entry.note,
    createdAt: FIXED,
    updatedAt: FIXED,
  }));
}

function emptyStudyPlan(studentId: string, weekKey: string): StudentStudyPlanView {
  return {
    plan: null,
    weekKey,
    entries: [],
    tableEntries: [],
    schoolProgram: [],
    weeklySchedule: [],
    goalProgress: {
      studyMinutes: 0,
      studyMinutesTarget: 0,
      testsDone: 0,
      testsTarget: 0,
      studyPercent: 0,
      testsPercent: 0,
    },
    loggedMinutesByEntry: {},
    testsBySubject: {},
    rows: [],
    totals: {
      plannedMinutes: 0,
      studiedMinutes: 0,
      shortfallMinutes: 0,
      testsDone: 0,
      testsTarget: 0,
    },
    student: { fullName: STUDENT_NAME, grade: "دوازدهم", fieldOfStudy: "علوم تجربی" },
    canWrite: false,
  };
}

function filledStudyPlan(studentId: string, weekKey: string): StudentStudyPlanView {
  const entries = demoEntries(studentId);
  const plannedMinutes = entries.reduce((sum, entry) => sum + entry.minutes, 0);
  const testsTarget = entries.reduce((sum, entry) => sum + entry.testsTarget, 0);
  const plan: StudyPlan = {
    id: `mock-plan-${studentId}`,
    studentId,
    counselorId: "mock-counselor",
    testsTarget,
    entries,
    createdAt: FIXED,
    updatedAt: FIXED,
  };
  const rows = entries.map((entry) => ({
    subject: entry.subject,
    plannedMinutes: entry.minutes,
    studiedMinutes: entry.dayOfWeek === 0 ? entry.minutes : 0,
    shortfallMinutes: entry.dayOfWeek === 0 ? 0 : entry.minutes,
    testsDone: entry.dayOfWeek === 0 ? 20 : 0,
    testsTarget: entry.testsTarget,
  }));
  const studiedMinutes = rows.reduce((sum, row) => sum + row.studiedMinutes, 0);
  const testsDone = rows.reduce((sum, row) => sum + row.testsDone, 0);

  return {
    plan,
    weekKey,
    entries,
    tableEntries: entries,
    schoolProgram: [],
    weeklySchedule: [],
    goalProgress: {
      studyMinutes: studiedMinutes,
      studyMinutesTarget: plannedMinutes,
      testsDone,
      testsTarget,
      studyPercent:
        plannedMinutes === 0 ? 0 : Math.round((studiedMinutes / plannedMinutes) * 100),
      testsPercent: testsTarget === 0 ? 0 : Math.round((testsDone / testsTarget) * 100),
    },
    loggedMinutesByEntry: { [entries[0].id]: entries[0].minutes },
    testsBySubject: { zist: 20 },
    rows,
    totals: {
      plannedMinutes,
      studiedMinutes,
      shortfallMinutes: plannedMinutes - studiedMinutes,
      testsDone,
      testsTarget,
    },
    student: { fullName: STUDENT_NAME, grade: "دوازدهم", fieldOfStudy: "علوم تجربی" },
    canWrite: false,
  };
}

export class InMemoryStudyPlan
  implements Pick<GetStudentStudyPlanUseCase, "execute">
{
  constructor(private readonly options: MockReadOptions = {}) {}

  async execute(input: {
    actor: Actor;
    studentId: string;
    weekKey?: string;
  }): Promise<StudentStudyPlanView> {
    if (this.options.fail) throw new Error("mock: study plan read failed");
    const weekKey = input.weekKey ?? currentWeekKey();
    return this.options.empty
      ? emptyStudyPlan(input.studentId, weekKey)
      : filledStudyPlan(input.studentId, weekKey);
  }
}

const SCHOOL_TEMPLATE: readonly { dayOfWeek: number; subject: string; minutes: number }[] = [
  { dayOfWeek: 0, subject: "zist", minutes: 120 },
  { dayOfWeek: 2, subject: "riazi", minutes: 90 },
];

export class InMemorySchoolProgram
  implements Pick<ListSchoolProgramUseCase, "execute">
{
  constructor(private readonly options: MockReadOptions = {}) {}

  async execute(input: { actor: Actor; studentId?: string }): Promise<SchoolProgramEntry[]> {
    if (this.options.fail) throw new Error("mock: school program read failed");
    if (this.options.empty) return [];
    const studentId = input.studentId ?? STUDENT_ID;
    return SCHOOL_TEMPLATE.map((row, index) => ({
      id: `mock-school-${index + 1}`,
      studentId,
      dayOfWeek: row.dayOfWeek,
      subject: row.subject,
      minutes: row.minutes,
      createdAt: FIXED,
      updatedAt: FIXED,
    }));
  }
}

function demoHomework(studentId: string): HomeworkItem[] {
  const dayStart = startOfIranDay(new Date()).getTime();
  const rows: readonly [string, string, "high" | "medium" | "low", number][] = [
    ["حل تمرین فصل ۳ زیست", "zist", "high", 8],
    ["خواندن درسنامهٔ مشتق", "riazi", "medium", 20],
    ["تست‌های شیمی فصل ۲", "shimi", "low", 44],
  ];
  return rows.map(([title, subject, priority, hours], index) => ({
    id: `mock-homework-${index + 1}`,
    studentId,
    title,
    subject,
    priority,
    deadline: new Date(dayStart + hours * 3_600_000),
    completedAt: null,
    spentMinutes: null,
    createdAt: FIXED,
    updatedAt: FIXED,
  }));
}

export class InMemoryHomework implements Pick<ListHomeworkUseCase, "execute"> {
  constructor(private readonly options: MockReadOptions = {}) {}

  async execute(input: {
    actor: Actor;
    studentId?: string;
    filter?: "all" | "pending" | "done";
    page?: string;
  }): Promise<Page<HomeworkItem>> {
    if (this.options.fail) throw new Error("mock: homework read failed");
    const page = Math.max(1, Number(input.page ?? "1") || 1);
    const pageSize = 10;
    const all = this.options.empty ? [] : demoHomework(input.studentId ?? STUDENT_ID);
    return {
      items: all.slice((page - 1) * pageSize, page * pageSize),
      page,
      pageSize,
      total: all.length,
    };
  }
}

const MOCK_USER: UserAccount = {
  id: STUDENT_ID,
  username: "sara",
  email: null,
  role: "student",
  fullName: STUDENT_NAME,
  grade: "دوازدهم",
  fieldOfStudy: "علوم تجربی",
  schoolName: "دبیرستان نمونه",
  groupId: null,
  counselorId: null,
  sleepMinutes: 23 * 60,
  wakeMinutes: 7 * 60,
  schoolMode: "in_person",
  goalType: "konkur",
  needId: null,
  takesMockExams: true,
  otherOccupiedMinutes: null,
  homeworkAverageMinutes: 120,
  createdAt: FIXED,
};

export class InMemoryNutrition
  implements Pick<GetNutritionOverviewUseCase, "execute">
{
  constructor(private readonly options: MockReadOptions = {}) {}

  async execute(input: { actor: Actor; studentId?: string; now?: Date }): Promise<NutritionOverview> {
    if (this.options.fail) throw new Error("mock: nutrition read failed");
    const todayKey = iranDayKey(input.now ?? new Date());
    if (this.options.empty) {
      return {
        profile: {
          age: null,
          gender: null,
          heightCm: null,
          weightKg: null,
          activityLevel: null,
          dietGoal: null,
        },
        energy: null,
        todayKey,
        todayPlan: null,
      };
    }
    const energy: EnergyEstimate = computeEnergy({
      age: 17,
      gender: "female",
      heightCm: 165,
      weightKg: 55,
      activityLevel: "moderate",
      dietGoal: "maintain",
    });
    return {
      profile: {
        age: 17,
        gender: "female",
        heightCm: 165,
        weightKg: 55,
        activityLevel: "moderate",
        dietGoal: "maintain",
      },
      energy,
      todayKey,
      todayPlan: {
        id: "mock-meal-plan",
        studentId: input.studentId ?? STUDENT_ID,
        dayKey: todayKey,
        targetCalories: energy.targetCalories,
        meals: mealDistribution(energy.targetCalories).map((meal) => ({
          ...meal,
          label: meal.label,
        })),
        eatenSlots: ["breakfast"],
        createdAt: FIXED,
        updatedAt: FIXED,
      },
    };
  }
}

const MOCK_BOOK: BookRow = {
  id: "book-1",
  slug: "sookht-elm",
  title: "سوخت علم",
  author: "اریک بارکر",
  fieldLabel: "علوم تجربی",
  codes: ["balanced"],
  active: true,
  sortOrder: 0,
};

export class InMemoryLeisure
  implements Pick<GetLeisureSuggestionUseCase, "execute">
{
  constructor(private readonly options: MockReadOptions = {}) {}

  async execute(): Promise<LeisureOverview> {
    if (this.options.fail) throw new Error("mock: leisure read failed");
    const inputs = this.options.empty
      ? { plannedMinutes7d: 0, freeMinutes7d: 0, pendingHomework: 0, overdueHomework: 0 }
      : { plannedMinutes7d: 480, freeMinutes7d: 600, pendingHomework: 3, overdueHomework: 1 };
    return {
      suggestion: suggestLeisure(inputs),
      book: this.options.empty ? null : MOCK_BOOK,
      inputs,
    };
  }
}

export class InMemoryDayBudget
  implements Pick<GetDayBudgetUseCase, "execute">
{
  constructor(private readonly options: MockReadOptions = {}) {}

  async execute(input: { actor: Actor; studentId?: string; dayKey: string }): Promise<DayBudget> {
    if (this.options.fail) throw new Error("mock: budget read failed");
    if (this.options.empty) {
      return {
        dayKey: input.dayKey,
        freeMinutes: null,
        suggestedMinutes: 180,
        usedMinutes: 0,
        remainingMinutes: 0,
        plans: [],
        candidates: [],
      };
    }
    return {
      dayKey: input.dayKey,
      freeMinutes: 240,
      suggestedMinutes: 180,
      usedMinutes: 60,
      remainingMinutes: 180,
      plans: [
        { id: "mock-plan-1", homeworkId: "mock-homework-1", title: "حل تمرین فصل ۳ زیست", plannedMinutes: 60 },
      ],
      candidates: [
        { id: "mock-homework-2", title: "خواندن درسنامهٔ مشتق", deadline: new Date(startOfIranDay(new Date()).getTime() + 5 * 3_600_000) },
      ],
    };
  }
}

export class InMemoryProfile
  implements Pick<GetProfileUseCase, "execute">
{
  constructor(private readonly options: MockReadOptions = {}) {}

  async execute(input: { userId: string }): Promise<ProfileView | null> {
    if (this.options.fail) throw new Error("mock: profile read failed");
    return {
      ...MOCK_USER,
      id: input.userId,
      groupName: this.options.empty ? null : "گروه الف",
      counselorName: this.options.empty ? null : "آقای رضایی",
    };
  }
}

export class InMemoryStudyProfile
  implements Pick<GetStudyProfileUseCase, "execute">
{
  constructor(private readonly options: MockReadOptions = {}) {}

  async execute(input: { actor: Actor; studentId?: string }): Promise<StudyProfileView> {
    if (this.options.fail) throw new Error("mock: study profile read failed");
    return {
      user: { ...MOCK_USER, id: input.studentId ?? input.actor.id },
      needs: this.options.empty ? [] : [{ id: "need-1", code: "tamrin", label: "تمرین بیشتر", active: true }],
      exams: this.options.empty ? [] : [{ id: "exam-1", code: "ghalamchi", label: "قلم‌چی", active: true }],
      examResults: this.options.empty
        ? []
        : [
            { id: "res-1", studentId: input.studentId ?? input.actor.id, examId: "exam-1", taraz: 6200, createdAt: FIXED, updatedAt: FIXED },
          ],
      courses: this.options.empty
        ? []
        : [{ id: "course-1", studentId: input.studentId ?? input.actor.id, title: "کلاس ریاضی خصوصی", mode: "in_person", weeklyMinutes: 120, createdAt: FIXED }],
    };
  }
}
