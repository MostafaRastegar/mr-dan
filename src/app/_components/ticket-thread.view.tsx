import { Tag } from "antd";
import type { ReactNode } from "react";

import { TEST_IDS } from "@/constants/test-ids";

export interface TicketThreadRow {
  id: string;
  authorName: string;
  roleLabel: string;
  time: string;
  content: string;
}

/** Read-only message thread shared by the author and support detail routes. */
export function TicketThreadView({
  rows,
}: {
  rows: readonly TicketThreadRow[];
}): ReactNode {
  return (
    <ol
      className="flex flex-col gap-3"
      data-testid={TEST_IDS.SUPPORT_TICKET.THREAD}
    >
      {rows.map((row) => (
        <li
          key={row.id}
          className="rounded-2xl border border-hairline bg-white p-4"
        >
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-ink">
              {row.authorName}
            </span>
            <Tag className="m-0">{row.roleLabel}</Tag>
            <span className="text-xs text-slate-500">{row.time}</span>
          </div>
          <p className="m-0 whitespace-pre-wrap break-words text-sm text-slate-700">
            {row.content}
          </p>
        </li>
      ))}
    </ol>
  );
}
