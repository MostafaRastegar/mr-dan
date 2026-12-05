"use client";

import { useState } from "react";

import type {
  OnboardingSectionKey,
  OnboardingStatus,
} from "@/modules/advising/application/profile-onboarding";
import type { ProfileView } from "@/modules/advising/domain/models";

import { OnboardingView } from "./onboarding.view";

function minutesToHHMM(minutes: number | null): string {
  if (minutes === null) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

type StepValues = Partial<Record<OnboardingSectionKey, Record<string, unknown>>>;
type StepNumber = 1 | 2 | 3 | 4;

interface OnboardingWrapperProps {
  status: OnboardingStatus;
  profile: ProfileView;
  fieldOptions: string[];
  gradeOptions: string[];
}

export function OnboardingWrapper({
  status,
  profile,
  fieldOptions,
  gradeOptions,
}: OnboardingWrapperProps) {
  const [done, setDone] = useState<Record<OnboardingSectionKey, boolean>>(
    () =>
      Object.fromEntries(
        status.sections.map((section) => [section.key, section.done]),
      ) as Record<OnboardingSectionKey, boolean>,
  );
  const [values, setValues] = useState<StepValues>({});
  const [step, setStep] = useState<StepNumber>((status.nextStep ?? 1) as StepNumber);
  const [finished, setFinished] = useState(status.nextStep === null);

  const markDone = (key: OnboardingSectionKey, submitted: Record<string, unknown>) => {
    const nextValues = { ...values, [key]: submitted };
    const nextDone = { ...done, [key]: true };
    setValues(nextValues);
    setDone(nextDone);
    const nextOpen = status.sections.findIndex((section) => !nextDone[section.key]);
    if (nextOpen === -1) {
      setFinished(true);
    } else {
      setStep((nextOpen + 1) as StepNumber);
    }
  };

  const initialValues = {
    goal: { goalType: profile.goalType ?? undefined, ...values.goal },
    school: {
      grade: profile.grade ?? undefined,
      fieldOfStudy: profile.fieldOfStudy ?? undefined,
      schoolName: profile.schoolName ?? undefined,
      ...values.school,
    },
    study: {
      schoolMode: profile.schoolMode ?? undefined,
      takesMockExams: profile.takesMockExams ?? false,
      ...values.study,
    },
    sleep: {
      sleepTime: minutesToHHMM(profile.sleepMinutes),
      wakeTime: minutesToHHMM(profile.wakeMinutes),
      ...values.sleep,
    },
  };

  return (
    <OnboardingView
      status={status}
      done={done}
      step={step}
      finished={finished}
      onStepChange={(next) => setStep((next + 1) as StepNumber)}
      onDone={markDone}
      initialValues={initialValues}
      fieldOptions={fieldOptions}
      gradeOptions={gradeOptions}
    />
  );
}
