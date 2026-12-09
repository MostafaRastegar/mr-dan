"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { TicketQueueView } from "@/modules/advising/application/support-ticket";
import type { TicketStats } from "@/modules/advising/domain/models";
import {
  SUPPORT_TICKETS_PATH,
  ticketListHref,
  type TicketFilters,
  type TicketStatusFilter,
} from "@/modules/advising/presentation/ticket-format";

import { SupportQueueView } from "./support.view";

export { SupportQueueError, SupportQueueUnavailable } from "./support.view";

/** URL-carried filters (`status`, `q`, `page`); no client row filtering. */
export function SupportQueueWrapper({
  queue,
  stats,
  filters,
}: {
  queue: TicketQueueView;
  stats: TicketStats;
  filters: TicketFilters;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<TicketStatusFilter>(filters.status);
  const [q, setQ] = useState(filters.q);
  const [navigating, startNavigation] = useTransition();

  const navigate = (patch: Partial<TicketFilters>) =>
    startNavigation(() =>
      router.push(
        ticketListHref(SUPPORT_TICKETS_PATH, { ...filters, status, q, ...patch }),
      ),
    );

  const reset = () => {
    setStatus("all");
    setQ("");
    startNavigation(() => router.push(SUPPORT_TICKETS_PATH));
  };

  return (
    <SupportQueueView
      queue={queue}
      stats={stats}
      status={status}
      q={q}
      loading={navigating}
      onStatusChange={setStatus}
      onQueryChange={setQ}
      onApply={() => navigate({ page: 1 })}
      onReset={reset}
      onPageChange={(page) => navigate({ page })}
    />
  );
}
