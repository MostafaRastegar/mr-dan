"use server";

import type { BatchGenerationSummary } from "@/modules/advising/application/ai-advisor";
import { ForbiddenError } from "@/modules/advising/domain/errors";
import { getContainer } from "@/server/container";
import { requireSessionUser } from "@/server/advising-guards";
import type { ActionState } from "@/utils/app-error";
import { runAction } from "@/utils/server-action";

/**
 * «تولید برنامه برای همهٔ واجد شرایط‌ها» — the explicit batch, no scheduler.
 * Counselor-only: admin supervision stays read-only. The backend use case owns
 * eligibility, the cap and per-student isolation; at the UI gate the port is
 * the in-memory fake.
 */
export async function generatePlansBatchAction(
  _previous: ActionState<BatchGenerationSummary> | null,
  _formData: FormData,
): Promise<ActionState<BatchGenerationSummary>> {
  const { user } = await requireSessionUser();

  return runAction(async () => {
    if (user.role !== "counselor") throw new ForbiddenError();
    const batch = getContainer().advising.batchGeneration;
    if (!batch) throw new Error("batch generation unavailable");
    return batch.execute({ actor: { id: user.id, role: user.role } });
  });
}
