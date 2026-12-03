"use server";

import { z } from "zod";

import {
  REVIEW_REQUEST_RESPONSE_MAX,
  type ReviewRequestStatus,
} from "@/modules/advising/domain/models";
import { getContainer } from "@/server/container";
import { requireSessionUser } from "@/server/advising-guards";
import type { ActionState } from "@/utils/app-error";
import { formValues } from "@/utils/form-data";
import { runAction } from "@/utils/server-action";

const TRANSITIONS = ["in_review", "resolved"] as const;

const schema = z.object({
  id: z.string().min(1, "درخواست نامعتبر است"),
  to: z.enum(TRANSITIONS),
  response: z
    .string()
    .trim()
    .max(
      REVIEW_REQUEST_RESPONSE_MAX,
      `یادداشت نباید بیشتر از ${REVIEW_REQUEST_RESPONSE_MAX} نویسه باشد`,
    )
    .optional()
    .default(""),
});

/**
 * One action for both legal moves. The use case owns the state machine and the
 * counselor-of-record check; a rejected move is a Persian field error, never a
 * silent no-op.
 */
export async function transitionReviewRequestAction(
  _previous: ActionState<{ id: string }> | null,
  formData: FormData,
): Promise<ActionState<{ id: string }>> {
  const { user } = await requireSessionUser();

  return runAction(async () => {
    const input = schema.parse(formValues(formData));
    const review = getContainer().advising.reviewRequests;
    if (!review) throw new Error("review requests unavailable");
    const updated = await review.transition.execute({
      actor: { id: user.id, role: user.role },
      id: input.id,
      to: input.to as ReviewRequestStatus,
      response: input.response,
    });
    return { id: updated.id };
  });
}
