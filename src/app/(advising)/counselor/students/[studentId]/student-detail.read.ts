import { getContainer } from "@/server/container";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { StudentStudyPlanView } from "@/modules/advising/application/study-plan";
import type { StudentSnapshotView } from "@/modules/advising/application/student-snapshot";
import { iranDayKey } from "@/modules/advising/domain/day-key";
import type { SupervisionSections } from "./_components/supervision-sections.view";

export interface StudentDetailData {
  view: StudentStudyPlanView;
  canWrite: boolean;
  supervision: SupervisionSections | null;
  snapshot: StudentSnapshotView | null;
}

/**
 * Student-detail read for the shared counselor/supervision surface.
 *
 * `GetStudentStudyPlanUseCase` authorizes counselor-of-record (writable) or a
 * `supervise:read` holder (read-only); the snapshot rail repeats that check.
 * Both roles then see the same read-only homework/nutrition/budget blocks
 * through `assertPlanRead`-guarded read use cases — only plan data stays
 * writable for the counselor.
 */
export async function readStudentDetail(
  actor: Actor,
  studentId: string,
): Promise<StudentDetailData> {
  const container = getContainer();
  const view = await container.advising.getStudentStudyPlan.execute({
    actor,
    studentId,
  });
  const snapshot = await container.advising.getStudentSnapshot.execute({
    actor,
    studentId,
  });

  const dayKey = iranDayKey(new Date());
  const [homework, nutrition, budget] = await Promise.allSettled([
    container.advising.listHomework.execute({ actor, studentId }),
    container.advising.getNutritionOverview.execute({ actor, studentId }),
    container.advising.getDayBudget.execute({ actor, studentId, dayKey }),
  ]);

  return {
    view,
    canWrite: view.canWrite,
    // A failed block is `null`, never an empty list, so the view can show an
    // honest read-failed state and keep the other two blocks.
    supervision: {
      homework: homework.status === "fulfilled" ? homework.value.items : null,
      nutrition: nutrition.status === "fulfilled" ? nutrition.value : null,
      budget: budget.status === "fulfilled" ? budget.value : null,
    },
    snapshot,
  };
}
