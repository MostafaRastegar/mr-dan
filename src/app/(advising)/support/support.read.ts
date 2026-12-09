import { getContainer } from "@/server/container";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { TicketQueueView } from "@/modules/advising/application/support-ticket";
import type { TicketCategory } from "@/modules/advising/domain/ports";
import type { TicketFilters } from "@/modules/advising/presentation/ticket-format";

export type TicketListRead =
  | { status: "ok"; data: TicketQueueView }
  | { status: "unavailable" }
  | { status: "error" };

/**
 * Container read for the author's own ticket list, kept beside (not inside) the
 * route so the component stays wiring-free. A failed read is never an empty
 * list: the caller renders the honest error state.
 */
export async function readTicketList(
  actor: Actor,
  filters: TicketFilters,
): Promise<TicketListRead> {
  const tickets = getContainer().advising.tickets;
  if (!tickets) return { status: "unavailable" };
  try {
    const data = await tickets.list.execute({
      actor,
      status: filters.status,
      q: filters.q || undefined,
      page: filters.page,
      assigned: actor.role === "counselor" ? filters.assigned : false,
    });
    return { status: "ok", data };
  } catch {
    return { status: "error" };
  }
}

/** The create-form option list; an empty list means the form cannot be used. */
export async function readActiveTicketCategories(): Promise<TicketCategory[]> {
  const categories = getContainer().advising.ticketCategories;
  if (!categories) return [];
  try {
    return await categories.listActive.execute();
  } catch {
    return [];
  }
}
