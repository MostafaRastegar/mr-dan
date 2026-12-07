import type { ReactNode } from "react";
import Link from "next/link";
import { Card, Steps } from "antd";
import Title from "antd/es/typography/Title";

import type {
  OnboardingSectionKey,
  OnboardingStatus,
} from "@/modules/advising/application/profile-onboarding";
import { examsNudgeLinks } from "@/modules/advising/application/profile-onboarding";
import { TEST_IDS } from "@/constants/test-ids";

import { SchoolStep } from "./_components/school-step.vm";
import { StudyStep } from "./_components/study-step.vm";
import { ProgramStep } from "./_components/program-step.vm";
import { SleepStep } from "./_components/sleep-step.vm";

interface OnboardingViewProps {
  status: OnboardingStatus;
  done: Record<OnboardingSectionKey, boolean>;
  step: 1 | 2 | 3 | 4;
  finished: boolean;
  onStepChange: (index: number) => void;
  onDone: (key: OnboardingSectionKey, values: Record<string, unknown>) => void;
  initialValues: {
    school: Record<string, unknown>;
    study: Record<string, unknown>;
    program: Record<string, unknown>;
    sleep: Record<string, unknown>;
  };
  fieldOptions: string[];
  gradeOptions: string[];
  needOptions: { id: string; label: string }[];
  examOptions: { id: string; label: string }[];
  subjects: unknown[];
  subjectLabels: Record<string, string>;
  programRows: { id: string; dayOfWeek: number; subject: string; hours: number }[];
  onProgramRowsChange: (rows: { id: string; dayOfWeek: number; subject: string; hours: number }[]) => void;
  examStatus: { hasExams: boolean; hasGrades: boolean };
}

export function OnboardingView(props: OnboardingViewProps): ReactNode {
  const {
    status,
    done,
    step,
    finished,
    onStepChange,
    onDone,
    initialValues,
    fieldOptions,
    gradeOptions,
    needOptions,
    examOptions,
    subjects,
    subjectLabels,
    programRows,
    onProgramRowsChange,
    examStatus,
  } = props;
  const doneCount = status.sections.filter((section) => done[section.key]).length;
  const firstOpenIndex = status.sections.findIndex((section) => !done[section.key]);
  const missingExamData = examsNudgeLinks(
    examStatus.hasExams,
    examStatus.hasGrades,
  );

  return (
    <section className="flex flex-col gap-6" data-testid={TEST_IDS.ONBOARDING.PAGE}>
      <header className="space-y-1">
        <Title level={3} className="!mb-0">
          تکمیل پروفایل
        </Title>
        <p className="m-0 text-sm text-slate-600">
          پروفایلت را تکمیل کن تا مشاوره بگیری — {doneCount} از ۴ گام کامل شد.
        </p>
      </header>

      <Steps
        current={step - 1}
        onChange={onStepChange}
        items={status.sections.map((section, index) => ({
          title: section.label,
          status: done[section.key] ? "finish" : undefined,
          disabled: firstOpenIndex !== -1 && index > firstOpenIndex,
        }))}
        data-testid={TEST_IDS.ONBOARDING.STEPS}
      />

      {finished ? (
        <Card className="rounded-2xl">
          <p
            role="status"
            className="m-0 text-base font-semibold text-brand-700"
            data-testid={TEST_IDS.ONBOARDING.DONE}
          >
            {missingExamData.length === 0
              ? "پروفایل شما کامل شد. حالا می‌توانی مشاوره بگیری."
              : "پروفایل شما کامل شد. برای شروع مشاورهٔ تحصیلی، آزمون و کارنامه را هم ثبت کن."}
          </p>
          {missingExamData.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {missingExamData.includes("exams") ? (
                <Link
                  href="/exams"
                  data-testid={TEST_IDS.ONBOARDING.LINK_EXAMS}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                >
                  ثبت آزمون
                </Link>
              ) : null}
              {missingExamData.includes("grades") ? (
                <Link
                  href="/grades"
                  data-testid={TEST_IDS.ONBOARDING.LINK_GRADES}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                >
                  ثبت کارنامه
                </Link>
              ) : null}
            </div>
          ) : null}
          <Link
            href="/dashboard"
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            رفتن به داشبورد
          </Link>
        </Card>
      ) : (
        <Card className="rounded-2xl">
          {step === 1 ? (
            <SchoolStep
              initialValues={initialValues.school}
              fieldOptions={fieldOptions}
              gradeOptions={gradeOptions}
              onDone={(values) => onDone("school", values)}
            />
          ) : null}
          {step === 2 ? (
            <StudyStep
              initialValues={initialValues.study}
              needOptions={needOptions}
              examOptions={examOptions}
              onDone={(values) => onDone("study", values)}
            />
          ) : null}
          {step === 3 ? (
            <ProgramStep
              rows={programRows}
              subjects={subjects as never}
              subjectLabels={subjectLabels}
              onRowsChange={onProgramRowsChange}
              onDone={(values) => onDone("program", values)}
            />
          ) : null}
          {step === 4 ? (
            <SleepStep
              initialValues={initialValues.sleep}
              onDone={(values) => onDone("sleep", values)}
            />
          ) : null}

          <div className="mt-6 border-t border-hairline pt-4">
            <Link
              href="/dashboard"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-medium text-slate-600 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
              data-testid={TEST_IDS.ONBOARDING.SKIP}
            >
              رد کردن، بعداً
            </Link>
          </div>
        </Card>
      )}
    </section>
  );
}
