import type { ReactNode } from "react";
import { Card, Collapse, Tag } from "antd";
import Title from "antd/es/typography/Title";

import type { SubjectRow } from "@/modules/advising/domain/models";
import { labelOf, subjectOptions } from "@/modules/advising/domain/catalog";
import { goalLabel } from "@/modules/advising/domain/models";

import { TEST_IDS } from "@/constants/test-ids";
import type { Chapter } from "@/modules/advising/domain/models";
import type { StudentStudyPlanView } from "@/modules/advising/application/study-plan";
import type { StudentSnapshotView } from "@/modules/advising/application/student-context";
import { SubjectProgressView } from "./_components/subject-progress.view";
import { SchoolProgramAccordionView } from "./_components/school-program-accordion.view";
import {
  SupervisionSectionsView,
  type SupervisionSections,
} from "./_components/supervision-sections.view";
import { ExamHistorySectionView } from "./_components/exam-history-section.view";
import { GradesSectionView } from "./_components/grades-section.view";
import { WeeklyHistorySectionView } from "./_components/weekly-history-section.view";
import { StudyPlanHeaderForm } from "./_components/study-plan-header-form.vm";
import { GeneratePlan } from "./_components/generate-plan.vm";
import { StudyPlanEntryForm } from "./_components/study-plan-entry-form.vm";
import { StudyPlanTable } from "./_components/study-plan-table.vm";
import {
  StudentReviewRequestsView,
  type StudentReviewRequests,
} from "./_components/review-requests.view";

interface CounselorStudentViewProps {
  studentId: string;
  view: StudentStudyPlanView;
  canWrite: boolean;
  supervision: SupervisionSections | null;
  snapshot: StudentSnapshotView | null;
  reviewRequests: StudentReviewRequests | null;
  chapters: Chapter[];
  subjects: SubjectRow[];
  labels: Record<string, string>;
}

export function CounselorStudentView(props: CounselorStudentViewProps): ReactNode {
  const { studentId, view, canWrite, supervision, snapshot, reviewRequests, chapters, subjects, labels } =
    props;
  const options = subjectOptions(subjects, {
    field: view.student.fieldOfStudy,
    grade: view.student.grade,
  });

  return (
    <div className="flex flex-col gap-6" data-testid={TEST_IDS.COUNSELOR_PLAN.PAGE}>
      <div data-testid={TEST_IDS.COUNSELOR_PLAN.HEADER}>
      <Card className="rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Title level={3} className="!mb-0">
            {view.student.fullName}
          </Title>
          <div className="flex flex-wrap items-center gap-2">
            {snapshot ? (
              <Tag data-testid={TEST_IDS.SNAPSHOT.GOAL}>
                هدف: {goalLabel(snapshot.goalType)}
              </Tag>
            ) : null}
            {canWrite ? null : (
              <Tag color="gold" data-testid={TEST_IDS.SUPERVISION.READONLY}>
                نمایش نظارتی · فقط خواندنی
              </Tag>
            )}
          </div>
        </div>
        <p className="text-sm text-slate-500" dir="ltr">
          دانش‌آموز · برنامهٔ مطالعه
        </p>
      </Card>
      </div>

      {supervision ? (
        <SupervisionSectionsView supervision={supervision} labels={labels} />
      ) : null}

      <Card className="rounded-2xl">
        <h2 className="mb-3 text-lg font-semibold text-ink">برنامهٔ مدرسه</h2>
        <SchoolProgramAccordionView
          entries={view.schoolProgram.map((entry) => ({
            id: entry.id,
            dayOfWeek: entry.dayOfWeek,
            subjectLabel: labelOf(labels, entry.subject),
            minutes: entry.minutes,
          }))}
        />
      </Card>

      <SubjectProgressView
        entries={view.rows.map((row) => ({
          subject: row.subject,
          subjectLabel: labelOf(labels, row.subject),
          plannedMinutes: row.plannedMinutes,
          studiedMinutes: row.studiedMinutes,
          testsDone: row.testsDone,
          testsTarget: row.testsTarget,
        }))}
        testsTarget={view.totals.testsTarget}
        testsDone={view.totals.testsDone}
      />

      <div data-testid={TEST_IDS.COUNSELOR_PLAN.PLAN_EDITOR}>
      <Card className="rounded-2xl">
        <h2 className="mb-3 text-lg font-semibold text-ink">برنامهٔ مطالعهٔ دانش‌آموز</h2>

        {canWrite ? (
          <>
            <div className="mb-6">
              <GeneratePlan studentId={studentId} />
            </div>

            <div className="mb-6">
              <StudyPlanHeaderForm
                studentId={studentId}
                testsTarget={view.totals.testsTarget}
              />
            </div>

            <div className="mb-6">
              <StudyPlanEntryForm
                studentId={studentId}
                chapters={chapters}
                subjectOptions={options}
                fieldOfStudy={view.student.fieldOfStudy}
              />
            </div>
          </>
        ) : null}

        <StudyPlanTable
          studentId={studentId}
          entries={view.entries}
          chapters={chapters}
          labels={labels}
          canWrite={canWrite}
        />
      </Card>
      </div>

      <StudentReviewRequestsView data={reviewRequests} />

      {snapshot ? (
        <Card className="rounded-2xl">
        <Collapse
          defaultActiveKey={["weekly", "exams", "grades"]}
          items={[
            {
              key: "weekly",
              label: "سابقهٔ هفتگی",
              children: (
                <WeeklyHistorySectionView weeks={snapshot.weeklyHistory} />
              ),
            },
            {
              key: "exams",
              label: "کارنامهٔ آزمون‌ها",
              children: (
                <ExamHistorySectionView exams={snapshot.exams} labels={labels} />
              ),
            },
            {
              key: "grades",
              label: "نمرات ترمیم",
              children: (
                <GradesSectionView
                  grades={snapshot.grades}
                  goalType={snapshot.goalType}
                  labels={labels}
                />
              ),
            },
          ]}
        />
        </Card>
      ) : null}
    </div>
  );
}
