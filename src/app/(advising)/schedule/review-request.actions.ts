"use server";

import { z } from "zod";

import { REVIEW_REQUEST_MESSAGE_MAX } from "@/modules/advising/domain/models";
import { getContainer } from "@/server/container";
import { requireSessionUser } from "@/server/advising-guards";
import type { ActionState } from "@/utils/app-error";
import { formValues } from "@/utils/form-data";
import { runAction } from "@/utils/server-action";

const schema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "توضیح درخواست بازبینی الزامی است")
    .max(
      REVIEW_REQUEST_MESSAGE_MAX,
      `توضیح نباید بیشتر از ${REVIEW_REQUEST_MESSAGE_MAX} نویسه باشد`,
    ),
});

/** Student self only: the use case rejects every other role. */
export async function createReviewRequestAction(
  _previous: ActionState<{ id: string }> | null,
  formData: FormData,
): Promise<ActionState<{ id: string }>> {
  const { user } = await requireSessionUser();

  return runAction(async () => {
    const input = schema.parse(formValues(formData));
    const review = getContainer().advising.reviewRequests;
    if (!review) throw new Error("review requests unavailable");
    const created = await review.create.execute({
      actor: { id: user.id, role: user.role },
      message: input.message,
    });
    return { id: created.id };
  });
}
