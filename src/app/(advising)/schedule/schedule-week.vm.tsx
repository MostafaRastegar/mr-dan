"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type { StudentStudyPlanView } from "@/modules/advising/application/study-plan";
import type { Chapter, SchoolProgramEntry as SchoolProgramRow, StudyPlanEntry, SubjectRow } from "@/modules/advising/domain/models";
import { shiftDayKey } from "@/modules/advising/domain/day-key";
import type { SchoolProgramEntry } from "./_components/school-program-form.view";
import { ScheduleWeekView, type ScheduleRow } from "./schedule-week.view";
import { setStudyMinutesAction, setSubjectTestsAction } from "./study-log.actions";
import type { ScheduleReviewsData } from "./_components/my-review-requests.view";

interface ScheduleWeekVMProps {
  program: StudentStudyPlanView;
  subjectFilter: string;
  dayFilter: string;
  chapters: Chapter[];
  currentWeekKey: string;
  schoolProgram: SchoolProgramRow[];
  canWriteProgram: boolean;
  fieldOfStudy: string | null;
  subjects: SubjectRow[];
  labels: Record<string, string>;
  reviews: ScheduleReviewsData;
}

export function ScheduleWeekWrapper(props: ScheduleWeekVMProps) {
  const {
    program,
    schoolProgram,
    subjectFilter: initialSubject,
    dayFilter: initialDay,
    ...rest
  } = props;
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [subjectFilter, setSubjectFilter] = useState(initialSubject);
  const [dayFilter, setDayFilter] = useState(initialDay);

  // The URL is the only filter state; back/forward re-syncs the controls.
  useEffect(() => {
    setSubjectFilter(initialSubject);
    setDayFilter(initialDay);
  }, [initialSubject, initialDay]);

  // Filters are server-side; the URL is the only filter state.
  const pushFilter = (next: { subject: string; day: string }) => {
    const search = new URLSearchParams(window.location.search);
    if (next.subject) search.set("subject", next.subject);
    else search.delete("subject");
    if (next.day) search.set("day", next.day);
    else search.delete("day");
    const query = search.toString();
    router.push(query ? `/schedule?${query}` : "/schedule");
  };

  const rows: ScheduleRow[] = program.tableEntries
    .map((entry: StudyPlanEntry) => ({
      ...entry,
      dayKey: shiftDayKey(program.weekKey, entry.dayOfWeek),
      loggedMinutes: program.loggedMinutesByEntry[entry.id] ?? 0,
    }))
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek);

  const saveMinutes = useCallback(
    async (row: ScheduleRow, minutes: number) => {
      setError(null);
      const result = await setStudyMinutesAction({
        weekKey: program.weekKey,
        dayKey: row.dayKey,
        entryId: row.id,
        minutes,
      });
      if (result.ok) router.refresh();
      else setError(result.error.message);
    },
    [program.weekKey, router],
  );

  const saveTests = useCallback(
    async (subject: string, count: number) => {
      setError(null);
      const result = await setSubjectTestsAction({
        weekKey: program.weekKey,
        subject,
        count,
      });
      if (result.ok) router.refresh();
      else setError(result.error.message);
    },
    [program.weekKey, router],
  );

  const goToWeek = useCallback(
    (weekKey: string) =>
      router.push(
        weekKey === props.currentWeekKey ? "/schedule" : `/schedule?week=${weekKey}`,
      ),
    [props.currentWeekKey, router],
  );

  const schoolProgramEntries: SchoolProgramEntry[] = schoolProgram.map(
    (entry) => ({
      id: entry.id,
      dayOfWeek: entry.dayOfWeek,
      subject: entry.subject,
      hours: entry.minutes / 60,
    }),
  );

  return (
    <ScheduleWeekView
      {...rest}
      rows={rows}
      hasAnyRows={program.entries.length > 0}
      subjectFilter={subjectFilter}
      dayFilter={dayFilter}
      onSubjectFilterChange={(value) => {
        setSubjectFilter(value);
        pushFilter({ subject: value, day: dayFilter });
      }}
      onDayFilterChange={(value) => {
        setDayFilter(value);
        pushFilter({ subject: subjectFilter, day: value });
      }}
      weekKey={program.weekKey}
      plannedMinutes={program.totals.plannedMinutes}
      testsTarget={program.totals.testsTarget}
      studiedMinutes={program.goalProgress.studyMinutes}
      testsDone={program.goalProgress.testsDone}
      testsBySubject={program.testsBySubject}
      schoolProgramEntries={schoolProgramEntries}
      hasPlan={program.plan !== null}
      error={error}
      onSaveMinutes={saveMinutes}
      onSaveTests={saveTests}
      onGoToWeek={goToWeek}
    />
  );
}
