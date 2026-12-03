"use client";

import type { StudentStudyPlanView } from "@/modules/advising/application/study-plan";
import type { StudentSnapshotView } from "@/modules/advising/application/student-context";
import type { Chapter, SubjectRow } from "@/modules/advising/domain/models";

import { CounselorStudentView } from "./counselor-student.view";
import type { SupervisionSections } from "./_components/supervision-sections.view";
import type { StudentReviewRequests } from "./_components/review-requests.view";

interface CounselorStudentVMProps {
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

export function CounselorStudentWrapper({
  studentId,
  view,
  canWrite,
  supervision,
  snapshot,
  reviewRequests,
  chapters,
  subjects,
  labels,
}: CounselorStudentVMProps) {
  return (
    <CounselorStudentView
      studentId={studentId}
      view={view}
      canWrite={canWrite}
      supervision={supervision}
      snapshot={snapshot}
      reviewRequests={reviewRequests}
      chapters={chapters}
      subjects={subjects}
      labels={labels}
    />
  );
}
