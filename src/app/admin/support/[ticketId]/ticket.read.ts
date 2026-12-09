import { getContainer } from "@/server/container";
import { NotFoundError } from "@/modules/advising/domain/errors";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { TicketDetailView } from "@/modules/advising/application/support-ticket";
import type { AdminCounselorOption } from "@/modules/advising/domain/models";

export type TicketDetailRead =
  | {
      status: "ok";
      data: TicketDetailView;
      counselors: AdminCounselorOption[];
    }
  | { status: "unavailable" }
  | { status: "not_found" }
  | { status: "error" };

/** Support-side detail read: the ticket + the assignable counselor list. */
export async function readTicketDetail(
  actor: Actor,
  id: string,
): Promise<TicketDetailRead> {
  const advising = getContainer().advising;
  const tickets = advising.tickets;
  if (!tickets) return { status: "unavailable" };
  try {
    const [data, counselors] = await Promise.all([
      tickets.get.execute({ actor, id }),
      advising.admin.listCounselors.execute(),
    ]);
    return { status: "ok", data, counselors };
  } catch (error) {
    if (error instanceof NotFoundError) return { status: "not_found" };
    return { status: "error" };
  }
}
