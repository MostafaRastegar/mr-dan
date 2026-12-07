"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import type {
  OnboardingSectionKey,
  OnboardingStatus,
} from "@/modules/advising/application/profile-onboarding";
import type { ProfileView } from "@/modules/advising/domain/models";
import type { SubjectRow } from "@/modules/advising/domain/models";

import { OnboardingView } from "./onboarding.view";

function minutesToHHMM(minutes: number | null): string {
  if (minutes === null) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

type StepValues = Partial<Record<OnboardingSectionKey, Record<string, unknown>>>;
type StepNumber = 1 | 2 | 3 | 4;

interface ProgramRow {
  id: string;
  dayOfWeek: number;
  subject: string;
  hours: number;
}

interface OnboardingWrapperProps {
  status: OnboardingStatus;
  profile: ProfileView;
  fieldOptions: string[];
  gradeOptions: string[];
  needOptions: { id: string; label: string }[];
  examOptions: { id: string; label: string }[];
  subjects: SubjectRow[];
  subjectLabels: Record<string, string>;
  programRows: ProgramRow[];
  examStatus: { hasExams: boolean; hasGrades: boolean };
}

export function OnboardingWrapper({
  status,
  profile,
  fieldOptions,
  gradeOptions,
  needOptions,
  examOptions,
  subjects,
  subjectLabels,
  programRows,
  examStatus,
}: OnboardingWrapperProps) {
  const router = useRouter();

  const [done, setDone] = useState<Record<OnboardingSectionKey, boolean>>(
    () =>
      Object.fromEntries(
        status.sections.map((section) => [section.key, section.done]),
      ) as Record<OnboardingSectionKey, boolean>,
  );
  const [values, setValues] = useState<StepValues>({});
  const [step, setStep] = useState<StepNumber>((status.nextStep ?? 1) as StepNumber);
  const [finished, setFinished] = useState(status.nextStep === null);
  const [rows, setRows] = useState<ProgramRow[]>(programRows);

  // Sequential access: the student may only reach a step whose predecessors are
  // all complete (the first open step plus every done step behind it).
  const firstOpenIndex = status.sections.findIndex((section) => !done[section.key]);
  const isReachable = (index: number) =>
    firstOpenIndex === -1 || index <= firstOpenIndex;

  const markDone = (key: OnboardingSectionKey, submitted: Record<string, unknown>) => {
    const nextValues = { ...values, [key]: submitted };
    const nextDone = { ...done, [key]: true };
    setValues(nextValues);
    setDone(nextDone);
    const nextOpen = status.sections.findIndex((section) => !nextDone[section.key]);
    if (nextOpen === -1) {
      setFinished(true);
      // The flag was written by the step's server action; re-render the layout
      // so the nag disappears and the exams nudge reflects the new state.
      router.refresh();
    } else {
      setStep((nextOpen + 1) as StepNumber);
    }
  };

  const initialValues = {
    school: {
      fullName: profile.fullName,
      email: profile.email ?? "",
      grade: profile.grade ?? undefined,
      fieldOfStudy: profile.fieldOfStudy ?? undefined,
      schoolName: profile.schoolName ?? undefined,
      ...values.school,
    },
    study: {
      schoolMode: profile.schoolMode ?? undefined,
      needId: profile.needId ?? undefined,
      takesMockExams: profile.takesMockExams ?? false,
      otherOccupied0: profile.otherOccupiedMinutes?.[0] != null ? profile.otherOccupiedMinutes[0] / 60 : undefined,
      otherOccupied1: profile.otherOccupiedMinutes?.[1] != null ? profile.otherOccupiedMinutes[1] / 60 : undefined,
      otherOccupied2: profile.otherOccupiedMinutes?.[2] != null ? profile.otherOccupiedMinutes[2] / 60 : undefined,
      otherOccupied3: profile.otherOccupiedMinutes?.[3] != null ? profile.otherOccupiedMinutes[3] / 60 : undefined,
      otherOccupied4: profile.otherOccupiedMinutes?.[4] != null ? profile.otherOccupiedMinutes[4] / 60 : undefined,
      otherOccupied5: profile.otherOccupiedMinutes?.[5] != null ? profile.otherOccupiedMinutes[5] / 60 : undefined,
      otherOccupied6: profile.otherOccupiedMinutes?.[6] != null ? profile.otherOccupiedMinutes[6] / 60 : undefined,
      homeworkAverageHours: profile.homeworkAverageMinutes != null ? profile.homeworkAverageMinutes / 60 : undefined,
      ...values.study,
    },
    program: { rows, ...values.program },
    sleep: {
      fullName: profile.fullName,
      email: profile.email ?? "",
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
      onStepChange={(next) => {
        if (isReachable(next)) setStep((next + 1) as StepNumber);
      }}
      onDone={markDone}
      initialValues={initialValues}
      fieldOptions={fieldOptions}
      gradeOptions={gradeOptions}
      needOptions={needOptions}
      examOptions={examOptions}
      subjects={subjects}
      subjectLabels={subjectLabels}
      programRows={rows}
      onProgramRowsChange={setRows}
      examStatus={examStatus}
    />
  );
}
