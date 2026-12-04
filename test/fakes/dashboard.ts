/**
 * In-memory dashboard read model for the `UI_MOCK=1` branch (UI gate only).
 *
 * Implements the same `execute({ actor, now })` contract as the real
 * `GetDashboardOverviewUseCase`, so the page and view stay unchanged. `empty`
 * demos the honest empty states; `fail` throws like a failed read so the route
 * error state renders.
 */

import type {
  DashboardGoal,
  DashboardReadModel,
} from "@/modules/advising/application/dashboard";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { GetDashboardOverviewUseCase } from "@/modules/advising/application/dashboard";
import {
  iranDayKey,
  startOfIranDay,
} from "@/modules/advising/domain/day-key";
import { mealDistribution } from "@/modules/advising/domain/energy";
import type {
  HomeworkItem,
  MealPlanRecord,
} from "@/modules/advising/domain/models";
import type { StudyBlock } from "@/modules/advising/domain/study-blocks";

export interface DashboardMockOptions {
  /** `UI_MOCK_EMPTY=1`: nothing scheduled, no plan, no physical profile. */
  empty?: boolean;
  /** `UI_MOCK_FAIL=1`: the read fails so the route error state demos. */
  fail?: boolean;
}

const STUDENT_ID = "mock-student";
const STUDENT_NAME = "سارا محمدی";
const TARGET_CALORIES = 2100;

function homework(
  id: string,
  title: string,
  subject: string,
  deadline: Date,
): HomeworkItem {
  return {
    id,
    studentId: STUDENT_ID,
    title,
    subject,
    priority: "high",
    deadline,
    completedAt: null,
    spentMinutes: null,
    createdAt: deadline,
    updatedAt: deadline,
  };
}

export class InMemoryDashboardOverview
  implements Pick<GetDashboardOverviewUseCase, "execute">
{
  constructor(private readonly options: DashboardMockOptions = {}) {}

  async execute(input: { actor: Actor; now?: Date }): Promise<DashboardReadModel> {
    if (this.options.fail) throw new Error("mock: dashboard read failed");

    const now = input.now ?? new Date();
    const dayStart = startOfIranDay(now).getTime();
    const todayKey = iranDayKey(now);
    const profile = { fullName: STUDENT_NAME, role: input.actor.role };
    const empty = this.options.empty === true;

    if (empty) {
      return {
        greetingName: STUDENT_NAME,
        todayKey,
        homework: { today: [], tomorrow: [] },
        blocks: [],
        freeMinutes: 0,
        freeTimeBreakdown: {
          wakingMinutes: 0,
          schoolMinutes: 0,
          otherOccupiedMinutes: 0,
          homeworkAverageMinutes: 0,
        },
        book: null,
        needLabel: "برنامهٔ مشاور ثبت نشده است",
        goal: null,
        meal: { plan: null, targetCalories: null, hasPhysicalProfile: false },
        profile,
      };
    }

    const blocks: StudyBlock[] = [
      {
        dayKey: todayKey,
        startMinute: 960,
        minutes: 50,
        subject: "zist",
        entryId: "mock-block-1",
        loggedMinutes: 50,
        testsTarget: 30,
      },
      {
        dayKey: todayKey,
        startMinute: 1080,
        minutes: 50,
        subject: "riazi",
        entryId: "mock-block-2",
        loggedMinutes: 20,
        testsTarget: 20,
      },
    ];
    const goal: DashboardGoal = {
      studiedMinutes: 240,
      studyMinutesTarget: 600,
      testsTarget: 100,
      testsDone: 32,
      completedBlocks: ["mock-block-1"],
      testsBySubject: { zist: 20, riazi: 12 },
      subjects: ["zist", "riazi", "fizik"],
      testsTargetBySubject: { zist: 50, riazi: 30, fizik: 20 },
    };
    const mealPlan: MealPlanRecord = {
      id: "mock-meal",
      studentId: STUDENT_ID,
      dayKey: todayKey,
      targetCalories: TARGET_CALORIES,
      meals: mealDistribution(TARGET_CALORIES),
      eatenSlots: ["breakfast"],
      createdAt: now,
      updatedAt: now,
    };

    return {
      greetingName: STUDENT_NAME,
      todayKey,
      homework: {
        today: [
          homework(
            "mock-homework-1",
            "حل تمرین فصل ۳ زیست",
            "zist",
            new Date(dayStart + 14 * 3_600_000),
          ),
          homework(
            "mock-homework-2",
            "خواندن درسنامهٔ مشتق",
            "riazi",
            new Date(dayStart + 18 * 3_600_000),
          ),
        ],
        tomorrow: [
          homework(
            "mock-homework-3",
            "تست‌های شیمی فصل ۲",
            "shimi",
            new Date(dayStart + 38 * 3_600_000),
          ),
        ],
      },
      blocks,
      freeMinutes: 240,
      freeTimeBreakdown: {
        wakingMinutes: 960,
        schoolMinutes: 360,
        otherOccupiedMinutes: 90,
        homeworkAverageMinutes: 60,
      },
      book: "زیست‌شناسی جامع — فصل ۳",
      needLabel: "نیاز به ۳۶۰ دقیقه مطالعه بیشتر برای رسیدن به هدف هفته",
      goal,
      meal: {
        plan: mealPlan,
        targetCalories: TARGET_CALORIES,
        hasPhysicalProfile: true,
      },
      profile,
    };
  }
}
