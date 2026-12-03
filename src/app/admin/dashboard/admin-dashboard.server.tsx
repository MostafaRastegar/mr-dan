import type { SupervisionFilters } from "@/modules/advising/application/admin-dashboard";
import type { Actor } from "@/modules/advising/application/planning-access";
import { AppError } from "@/modules/advising/domain/errors";
import { getContainer } from "@/server/container";

import {
  AdminDashboardError,
  AdminDashboardWrapper,
} from "./admin-dashboard.vm";

/**
 * The one await of the route; kept out of `page.tsx` so the page stays thin.
 * The URL filters go to the use case, so filtering/paging is server-side.
 */
export async function AdminDashboard({
  filters,
  actor,
}: {
  filters: SupervisionFilters;
  actor: Actor;
}) {
  try {
    const dashboard =
      await getContainer().advising.admin.dashboard.execute(filters, actor);
    return <AdminDashboardWrapper dashboard={dashboard} filters={filters} />;
  } catch (error) {
    if (error instanceof AppError) return <AdminDashboardError />;
    throw error;
  }
}
