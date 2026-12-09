"use server";

import {
  createTicketSchema,
  replyTicketSchema,
} from "@/modules/advising/presentation/ticket-schemas";
import { getContainer } from "@/server/container";
import { requireSessionUser } from "@/server/advising-guards";
import type { ActionState } from "@/utils/app-error";
import { formValues } from "@/utils/form-data";
import { runAction } from "@/utils/server-action";

/** Author side: open a ticket and reply to one of the actor's own tickets. */
export async function createTicketAction(
  _previous: ActionState<{ id: string }> | null,
  formData: FormData,
): Promise<ActionState<{ id: string }>> {
  const { user } = await requireSessionUser();
  return runAction(async () => {
    const input = createTicketSchema.parse(formValues(formData));
    const tickets = getContainer().advising.tickets;
    if (!tickets) throw new Error("support tickets unavailable");
    const ticket = await tickets.create.execute({
      actor: { id: user.id, role: user.role },
      categoryId: input.categoryId,
      title: input.title,
      content: input.content,
    });
    return { id: ticket.id };
  });
}

export async function replyTicketAction(
  _previous: ActionState<{ id: string }> | null,
  formData: FormData,
): Promise<ActionState<{ id: string }>> {
  const { user } = await requireSessionUser();
  return runAction(async () => {
    const input = replyTicketSchema.parse(formValues(formData));
    const tickets = getContainer().advising.tickets;
    if (!tickets) throw new Error("support tickets unavailable");
    const ticket = await tickets.reply.execute({
      actor: { id: user.id, role: user.role },
      id: input.id,
      content: input.content,
    });
    return { id: ticket.id };
  });
}
