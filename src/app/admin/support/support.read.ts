import { getContainer } from "@/server/container";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { TicketQueueView } from "@/modules/advising/application/support-ticket";
import type { TicketStats } from "@/modules/advising/domain/models";
import type { TicketFilters } from "@/modules/advising/presentation/ticket-format";

export type SupportQueueRead =
  | { status: "ok"; data: { queue: TicketQueueView; stats: TicketStats } }
  | { status: "unavailable" }
  | { status: "error" };

/** Support dashboard read: the filtered queue plus the full status counts. */
export async function readSupportQueue(
  actor: Actor,
  filters: TicketFilters,
): Promise<SupportQueueRead> {
  const tickets = getContainer().advising.tickets;
  if (!tickets) return { status: "unavailable" };
  try {
    const [queue, stats] = await Promise.all([
      tickets.list.execute({
        actor,
        status: filters.status,
        q: filters.q || undefined,
        page: filters.page,
      }),
      tickets.stats.execute({ actor }),
    ]);
    return { status: "ok", data: { queue, stats } };
  } catch {
    return { status: "error" };
  }
}
