"use server";

import { hasCapability } from "@/modules/advising/domain/capabilities";
import { ForbiddenError } from "@/modules/advising/domain/errors";
import type { Actor } from "@/modules/advising/application/planning-access";
import { adminIdSchema } from "@/modules/advising/presentation/admin-schemas";
import {
  ticketCategorySchema,
  ticketCategoryUpdateSchema,
} from "@/modules/advising/presentation/ticket-schemas";
import { requireSessionUser } from "@/server/advising-guards";
import { getContainer } from "@/server/container";
import type { ActionState } from "@/utils/app-error";
import { formValues } from "@/utils/form-data";
import { runAction } from "@/utils/server-action";

type CategoryActionResult = ActionState<{ id: string }>;

/** Session + `user:support`, then the use case; every path goes through runAction. */
async function withSupport(
  run: (
    actor: Actor,
    manage: NonNullable<
      ReturnType<typeof getContainer>["advising"]["ticketCategories"]
    >["manage"],
  ) => Promise<{ id: string }>,
): Promise<CategoryActionResult> {
  const { user } = await requireSessionUser();
  return runAction(async () => {
    if (!hasCapability(user.role, "user:support")) throw new ForbiddenError();
    const categories = getContainer().advising.ticketCategories;
    if (!categories) throw new Error("ticket categories unavailable");
    return run({ id: user.id, role: user.role }, categories.manage);
  });
}

export async function createTicketCategoryAction(
  _previous: CategoryActionResult | null,
  formData: FormData,
): Promise<CategoryActionResult> {
  return withSupport((actor, manage) => {
    const input = ticketCategorySchema.parse(formValues(formData));
    return manage.create(actor, input);
  });
}

export async function updateTicketCategoryAction(
  _previous: CategoryActionResult | null,
  formData: FormData,
): Promise<CategoryActionResult> {
  return withSupport((actor, manage) => {
    const input = ticketCategoryUpdateSchema.parse(formValues(formData));
    return manage.update(actor, input);
  });
}

export async function retireTicketCategoryAction(
  _previous: CategoryActionResult | null,
  formData: FormData,
): Promise<CategoryActionResult> {
  return withSupport(async (actor, manage) => {
    const { id } = adminIdSchema.parse(formValues(formData));
    await manage.retire(actor, id);
    return { id };
  });
}

export async function reactivateTicketCategoryAction(
  _previous: CategoryActionResult | null,
  formData: FormData,
): Promise<CategoryActionResult> {
  return withSupport(async (actor, manage) => {
    const { id } = adminIdSchema.parse(formValues(formData));
    await manage.reactivate(actor, id);
    return { id };
  });
}
