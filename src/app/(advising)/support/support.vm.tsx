"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { TicketQueueView } from "@/modules/advising/application/support-ticket";
import type { TicketCategory } from "@/modules/advising/domain/ports";
import {
  AUTHOR_TICKETS_PATH,
  ticketListHref,
  type TicketFilters,
  type TicketStatusFilter,
} from "@/modules/advising/presentation/ticket-format";

import { NewTicketSheetWrapper } from "./_components/new-ticket-sheet.vm";
import { TicketListView } from "./support.view";

export { TicketListError, TicketListUnavailable } from "./support.view";

/** Filter state lives in the URL; the vm only owns the draft control value. */
export function TicketListWrapper({
  data,
  filters,
  categories,
  showScopeTabs,
}: {
  data: TicketQueueView;
  filters: TicketFilters;
  categories: TicketCategory[];
  showScopeTabs: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<TicketStatusFilter>(filters.status);
  const [open, setOpen] = useState(false);
  const [navigating, startNavigation] = useTransition();

  const navigate = (patch: Partial<TicketFilters>) =>
    startNavigation(() =>
      router.push(ticketListHref(AUTHOR_TICKETS_PATH, { ...filters, status, ...patch })),
    );

  const reset = () => {
    setStatus("all");
    startNavigation(() => router.push(AUTHOR_TICKETS_PATH));
  };

  return (
    <>
      <TicketListView
        data={data}
        status={status}
        assigned={filters.assigned}
        showScopeTabs={showScopeTabs}
        loading={navigating}
        onStatusChange={setStatus}
        onApply={() => navigate({ page: 1 })}
        onReset={reset}
        onPageChange={(page) => navigate({ page })}
        onScopeChange={(assigned) => navigate({ assigned, page: 1 })}
        onOpenNew={() => setOpen(true)}
      />
      <NewTicketSheetWrapper
        open={open}
        onClose={() => setOpen(false)}
        categories={categories}
      />
    </>
  );
}
