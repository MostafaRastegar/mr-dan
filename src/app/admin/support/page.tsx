import { requireCapability } from "@/server/advising-guards";
import { readTicketFilters } from "@/modules/advising/presentation/ticket-format";

import { readSupportQueue } from "./support.read";
import {
  SupportQueueError,
  SupportQueueUnavailable,
  SupportQueueWrapper,
} from "./support.vm";

export const metadata = { title: "تیکت‌های پشتیبانی — mr-dan" };

export default async function AdminSupportPage(props: {
  searchParams: Promise<{
    status?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const { user } = await requireCapability("user:support");
  const filters = readTicketFilters(await props.searchParams);
  const result = await readSupportQueue(
    { id: user.id, role: user.role },
    filters,
  );
  if (result.status === "unavailable") return <SupportQueueUnavailable />;
  if (result.status === "error") return <SupportQueueError />;
  return (
    <SupportQueueWrapper
      queue={result.data.queue}
      stats={result.data.stats}
      filters={filters}
    />
  );
}
