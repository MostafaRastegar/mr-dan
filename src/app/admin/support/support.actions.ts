"use server";

import {
  assignTicketSchema,
  replyTicketSchema,
  ticketTransitionSchema,
} from "@/modules/advising/presentation/ticket-schemas";
import { getContainer } from "@/server/container";
import { requireSessionUser } from "@/server/advising-guards";
import type { ActionState } from "@/utils/app-error";
import { formValues } from "@/utils/form-data";
import { runAction } from "@/utils/server-action";

/** Support side: reply to any ticket and move its status. */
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

export async function setTicketStatusAction(
  _previous: ActionState<{ id: string }> | null,
  formData: FormData,
): Promise<ActionState<{ id: string }>> {
  const { user } = await requireSessionUser();
  return runAction(async () => {
    const input = ticketTransitionSchema.parse(formValues(formData));
    const tickets = getContainer().advising.tickets;
    if (!tickets) throw new Error("support tickets unavailable");
    const ticket = await tickets.status.execute({
      actor: { id: user.id, role: user.role },
      id: input.id,
      to: input.to,
    });
    return { id: ticket.id };
  });
}

/** Assign / re-assign / unassign a ticket (counselorId omitted = unassign). */
export async function assignTicketAction(
  _previous: ActionState<{ id: string }> | null,
  formData: FormData,
): Promise<ActionState<{ id: string }>> {
  const { user } = await requireSessionUser();
  return runAction(async () => {
    const input = assignTicketSchema.parse(formValues(formData));
    const tickets = getContainer().advising.tickets;
    if (!tickets) throw new Error("support tickets unavailable");
    const ticket = await tickets.assign.execute({
      actor: { id: user.id, role: user.role },
      id: input.id,
      counselorId: input.counselorId ?? null,
    });
    return { id: ticket.id };
  });
}
