import { getContainer } from "@/server/container";
import { NotFoundError } from "@/modules/advising/domain/errors";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { TicketDetailView } from "@/modules/advising/application/support-ticket";

export type TicketDetailRead =
  | { status: "ok"; data: TicketDetailView }
  | { status: "unavailable" }
  | { status: "not_found" }
  | { status: "error" };

/**
 * Author-side detail read. A foreign ticket is a `NotFoundError` from the use
 * case, surfaced here as its own state so existence never leaks.
 */
export async function readTicketDetail(
  actor: Actor,
  id: string,
): Promise<TicketDetailRead> {
  const tickets = getContainer().advising.tickets;
  if (!tickets) return { status: "unavailable" };
  try {
    const data = await tickets.get.execute({ actor, id });
    return { status: "ok", data };
  } catch (error) {
    if (error instanceof NotFoundError) return { status: "not_found" };
    return { status: "error" };
  }
}
