import { getContainer } from "@/server/container";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { TicketCategory } from "@/modules/advising/domain/ports";
import type { Page } from "@/modules/advising/domain/models";

/** The manager's active-filter control value; anything else is "all". */
export function ticketCategoryActiveFilter(raw: string | undefined): string {
  return raw === "active" || raw === "inactive" ? raw : "";
}

/** Admin category list read; the URL filters are already awaited by the page. */
export async function readTicketCategories(
  actor: Actor,
  search: { page?: string; pageSize?: string; q?: string; active?: string },
): Promise<Page<TicketCategory>> {
  const categories = getContainer().advising.ticketCategories;
  if (!categories) throw new Error("ticket categories unavailable");
  const active =
    search.active === "active"
      ? true
      : search.active === "inactive"
        ? false
        : undefined;
  return categories.manage.list(actor, {
    page: Number(search.page),
    pageSize: Number(search.pageSize),
    q: search.q,
    active,
  });
}
