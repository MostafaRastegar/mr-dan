import type { ReactNode } from "react";

import type { SupportTicketMessage } from "@/modules/advising/domain/models";
import { ROLE_LABEL } from "@/modules/advising/presentation/ticket-format";

import { TicketThreadView, type TicketThreadRow } from "./ticket-thread.view";

const DATE_FORMAT = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Tehran",
});

/** Maps the domain messages to view rows; the view renders markup only. */
export function TicketThread({
  messages,
}: {
  messages: readonly SupportTicketMessage[];
}): ReactNode {
  const rows: TicketThreadRow[] = messages.map((message) => ({
    id: message.id,
    authorName: message.authorName,
    roleLabel: ROLE_LABEL[message.authorRole],
    time: DATE_FORMAT.format(message.createdAt),
    content: message.content,
  }));
  return <TicketThreadView rows={rows} />;
}
