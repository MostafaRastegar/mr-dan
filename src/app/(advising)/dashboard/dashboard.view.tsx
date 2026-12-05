import type { ReactNode } from "react";
import Link from "next/link";
import { Alert } from "antd";
import type { StudyBlock } from "@/modules/advising/domain/study-blocks";
import type { DashboardReadModel } from "@/modules/advising/application/dashboard";

import { HomeworkTodayView } from "./_components/homework-today.view";
import { StudyPlanView } from "./_components/study-plan.view";
import { FreeTimeCardView } from "./_components/free-time-card.view";
import { WeeklyGoalView } from "./_components/weekly-goal.view";
import { NutritionWidgetView } from "./_components/nutrition-widget.view";
import { TEST_IDS } from "@/constants/test-ids";

interface DashboardViewProps {
  overview: DashboardReadModel;
  studiedMinutes: number;
  homeworkMinutes: Map<string, number>;
  testsDone: number;
  onSetHomeworkMinutes: (id: string, minutes: number | null) => void;
  onToggleHomework: (id: string) => void;
  onSaveBlockMinutes: (block: StudyBlock, minutes: number) => void;
  onToggleMeal: (slot: string) => void;
  onSaveTests: (subject: string, count: number) => void;
  error: string | null;
  labels: Record<string, string>;
  onboarding: { doneCount: number } | null;
}

export function DashboardView(props: DashboardViewProps): ReactNode {
  const {
    overview,
    studiedMinutes,
    homeworkMinutes,
    testsDone,
    onSetHomeworkMinutes,
    onToggleHomework,
    onSaveBlockMinutes,
    onToggleMeal,
    onSaveTests,
    error,
    labels,
    onboarding,
  } = props;

  if (error) {
    return (
      <Alert
        type="error"
        showIcon
        message="ذخیره نشد"
        description={error}
        data-testid={TEST_IDS.DASHBOARD.ACTION_ERROR}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {/* Hero — the one bold element: brand green greeting card */}
      <section
        className="relative overflow-hidden rounded-2xl bg-brand-600 px-6 py-7 text-white"
        data-testid={TEST_IDS.DASHBOARD.CARD("greeting")}
      >
        <span
          className="pointer-events-none absolute -top-8 -left-8 size-28 rounded-full bg-accent-400/20"
          aria-hidden="true"
        />
        <h1 className="text-2xl font-bold text-balance">
          سلام {overview.profile.fullName.split(" ")[0]}!
        </h1>
        <p className="mt-2 text-sm text-white/90">
          امروز چه کار داری؟ تکالیف، برنامه مطالعه و وقت آزادت همین‌جاست.
        </p>
      </section>

      {onboarding ? (
        <section
          data-testid={TEST_IDS.ONBOARDING.CALLOUT}
          className="flex flex-col gap-3 rounded-2xl border border-accent-400 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="m-0 text-sm font-semibold text-ink">
              {onboarding.doneCount} از ۴ گام کامل شد
            </p>
            <p className="m-0 text-sm text-slate-600">
              پروفایلت را تکمیل کن تا مشاوره بگیری.
            </p>
          </div>
          <Link
            href="/onboarding"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            تکمیل پروفایل
          </Link>
        </section>
      ) : null}

      <HomeworkTodayView
        labels={labels}
        items={[...overview.homework.today, ...overview.homework.tomorrow]}
        homeworkMinutes={homeworkMinutes}
        onSetHomeworkMinutes={onSetHomeworkMinutes}
        onToggleHomework={onToggleHomework}
      />

      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        <StudyPlanView
          labels={labels}
          blocks={overview.blocks}
          onSaveMinutes={onSaveBlockMinutes}
          book={overview.book}
        />
        <FreeTimeCardView
          freeMinutes={overview.freeMinutes}
          breakdown={overview.freeTimeBreakdown}
        />
      </div>

      <WeeklyGoalView
        goal={overview.goal}
        testsDone={testsDone}
        studiedMinutes={studiedMinutes}
        labels={labels}
        needLabel={overview.needLabel}
        onSaveTests={onSaveTests}
      />

      <NutritionWidgetView
        plan={overview.meal.plan}
        eatenSlots={new Set(overview.meal.plan?.eatenSlots ?? [])}
        targetCalories={overview.meal.targetCalories}
        hasPhysicalProfile={overview.meal.hasPhysicalProfile}
        onToggleMeal={onToggleMeal}
      />
    </div>
  );
}
