import { getContainer } from "@/server/container";
import { StudentNotOnboardedError } from "@/modules/advising/domain/errors";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { StudentStudyPlanView } from "@/modules/advising/application/study-plan";
import type { StudentSnapshotView } from "@/modules/advising/application/student-context";
import type { SupervisionSections } from "./_components/supervision-sections.view";
import type { StudentReviewRequests } from "./_components/review-requests.view";

export interface StudentDetailData {
  view: StudentStudyPlanView;
  canWrite: boolean;
  supervision: SupervisionSections | null;
  snapshot: StudentSnapshotView | null;
  reviewRequests: StudentReviewRequests | null;
}

/**
 * Student-detail read for the shared counselor/supervision surface.
 *
 * One `GetStudentContextUseCase` call runs the ownership rail
 * (counselor-of-record writable, `supervise:read` read-only) and returns the
 * plan plus every read-only block; this file only maps that view into the
 * page's unchanged shape. A failed block stays `null`, never an empty list, so
 * the view can show an honest read-failed state and keep the other blocks.
 */
export async function readStudentDetail(
  actor: Actor,
  studentId: string,
): Promise<StudentDetailData> {
  const container = getContainer();
  // A flag-null student is not a counseling subject yet: refuse before the
  // heavy context read so no detail surface ever renders.
  const profile = await container.advising.getProfile.execute({
    userId: studentId,
  });
  if (profile && profile.role === "student" && !profile.onboardedAt) {
    throw new StudentNotOnboardedError();
  }
  const context = await container.advising.getStudentContext.execute({
    actor,
    studentId,
  });

  return {
    view: context.plan,
    canWrite: context.canWrite,
    supervision: {
      homework: context.homework.status === "ok" ? context.homework.data.items : null,
      nutrition: context.nutrition.status === "ok" ? context.nutrition.data : null,
      budget: context.freeTime.status === "ok" ? context.freeTime.data : null,
    },
    snapshot: {
      canWrite: context.canWrite,
      goalType: context.goalType,
      exams: context.exams,
      grades: context.grades,
      weeklyHistory: context.weeklyHistory,
    },
    reviewRequests: container.advising.reviewRequests
      ? await container.advising.reviewRequests.list
          .execute({ actor, studentId, pageSize: 10 })
          .then((result) => ({
            requests: result.page.items,
            readFailed: false,
          }))
          .catch(() => ({ requests: [], readFailed: true }))
      : null,
  };
}
