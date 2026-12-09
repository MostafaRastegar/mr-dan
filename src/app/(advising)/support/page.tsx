import { requireCapability } from "@/server/advising-guards";
import { readTicketFilters } from "@/modules/advising/presentation/ticket-format";

import { readActiveTicketCategories, readTicketList } from "./support.read";
import {
  TicketListError,
  TicketListUnavailable,
  TicketListWrapper,
} from "./support.vm";

export const metadata = { title: "پشتیبانی — mr-dan" };

export default async function SupportPage(props: {
  searchParams: Promise<{
    status?: string;
    q?: string;
    page?: string;
    assigned?: string;
  }>;
}) {
  const { user } = await requireCapability("ticket:write");
  const filters = readTicketFilters(await props.searchParams);
  const [result, categories] = await Promise.all([
    readTicketList({ id: user.id, role: user.role }, filters),
    readActiveTicketCategories(),
  ]);
  if (result.status === "unavailable") return <TicketListUnavailable />;
  if (result.status === "error") return <TicketListError />;
  return (
    <TicketListWrapper
      data={result.data}
      filters={filters}
      categories={categories}
      showScopeTabs={user.role === "counselor"}
    />
  );
}
