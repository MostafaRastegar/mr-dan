import { AppError } from "@/modules/advising/domain/errors";
import { getContainer } from "@/server/container";

import {
  AdminDashboardError,
  AdminDashboardWrapper,
} from "./admin-dashboard.vm";

/** The one await of the route; kept out of `page.tsx` so the page stays thin. */
export async function AdminDashboard() {
  try {
    const dashboard = await getContainer().advising.admin.dashboard.execute();
    return <AdminDashboardWrapper dashboard={dashboard} />;
  } catch (error) {
    if (error instanceof AppError) return <AdminDashboardError />;
    throw error;
  }
}
