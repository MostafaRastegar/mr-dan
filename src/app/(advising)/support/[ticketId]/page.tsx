import { requireCapability } from "@/server/advising-guards";

import { readTicketDetail } from "./ticket.read";
import {
  TicketDetailError,
  TicketDetailNotFound,
  TicketDetailUnavailable,
  TicketDetailWrapper,
} from "./ticket.vm";

export default async function SupportTicketPage(props: {
  params: Promise<{ ticketId: string }>;
}) {
  const { user } = await requireCapability("ticket:write");
  const { ticketId } = await props.params;
  const result = await readTicketDetail({ id: user.id, role: user.role }, ticketId);
  if (result.status === "unavailable") return <TicketDetailUnavailable />;
  if (result.status === "not_found") return <TicketDetailNotFound />;
  if (result.status === "error") return <TicketDetailError />;
  return <TicketDetailWrapper data={result.data} />;
}
