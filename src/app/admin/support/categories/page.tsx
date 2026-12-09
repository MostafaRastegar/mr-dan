import { requireCapability } from "@/server/advising-guards";

import { readAdminPage, type AdminSearchParams } from "@/app/admin/_read";
import { TICKET_CATEGORY_CONFIG } from "@/app/admin/_components/catalog-configs";
import { CatalogManagerWrapper } from "@/app/admin/_components/catalog-manager.vm";
import {
  createTicketCategoryAction,
  reactivateTicketCategoryAction,
  retireTicketCategoryAction,
  updateTicketCategoryAction,
} from "./categories.actions";
import {
  readTicketCategories,
  ticketCategoryActiveFilter,
} from "./categories.read";

export default async function TicketCategoriesPage(props: {
  searchParams: AdminSearchParams;
}) {
  const { user } = await requireCapability("user:support");
  const search = await props.searchParams;
  const { data, readFailed } = await readAdminPage(() =>
    readTicketCategories({ id: user.id, role: user.role }, search),
  );
  return (
    <CatalogManagerWrapper
      config={TICKET_CATEGORY_CONFIG}
      page={data}
      q={search.q ?? ""}
      activeFilter={ticketCategoryActiveFilter(search.active)}
      basePath="/admin/support/categories"
      readFailed={readFailed}
      actions={{ create: createTicketCategoryAction, update: updateTicketCategoryAction, retire: retireTicketCategoryAction, reactivate: reactivateTicketCategoryAction }}
    />
  );
}
