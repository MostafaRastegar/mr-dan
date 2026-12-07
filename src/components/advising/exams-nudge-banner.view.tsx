import Link from "next/link";
import { IconChartBar } from "@tabler/icons-react";

import { TEST_IDS } from "@/constants/test-ids";
import { examsNudgeLinks } from "@/modules/advising/application/profile-onboarding";

export interface ExamsNudgeBannerProps {
  hasExamResults?: boolean;
  hasSchoolGrades?: boolean;
  examCount?: number;
  gradeCount?: number;
  profileComplete?: boolean;
}

export function ExamsNudgeBanner(props: ExamsNudgeBannerProps) {
  const profileComplete = props.profileComplete ?? true;
  if (!profileComplete) return null;
  const hasExams =
    props.hasExamResults ?? ((props.examCount ?? 0) > 0);
  const hasGrades =
    props.hasSchoolGrades ?? ((props.gradeCount ?? 0) > 0);
  const links = examsNudgeLinks(hasExams, hasGrades);
  if (links.length === 0) return null;

  return (
    <div
      role="status"
      data-testid={TEST_IDS.EXAMS_NUDGE.BANNER}
      className="mb-4 flex flex-col gap-2 rounded-2xl border border-accent-400 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="m-0 flex items-center gap-2 text-sm text-ink">
        <IconChartBar size={18} stroke={1.8} aria-hidden="true" className="text-accent-500" />
        آزمون و کارنامه برای مشاورهٔ تحصیلی لازم است — همین حالا تکمیل کن.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {links.includes("exams") ? (
          <Link
            href="/exams"
            data-testid={TEST_IDS.EXAMS_NUDGE.LINK_EXAMS}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            ثبت آزمون
          </Link>
        ) : null}
        {links.includes("grades") ? (
          <Link
            href="/grades"
            data-testid={TEST_IDS.EXAMS_NUDGE.LINK_GRADES}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            ثبت کارنامه
          </Link>
        ) : null}
      </div>
    </div>
  );
}
