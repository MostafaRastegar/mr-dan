import { readSupervisionFilters } from "@/modules/advising/presentation/admin-dashboard-table";
import { requireCapability } from "@/server/advising-guards";

import { AdminDashboard } from "./admin-dashboard.server";

export const metadata = { title: "داشبورد نظارتی — mr-dan" };

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    counselorQ?: string;
    counselorStatus?: string;
    counselorPage?: string;
  }>;
}) {
  const session = await requireCapability("user:read");
  const filters = readSupervisionFilters(await searchParams);
  return (
    <AdminDashboard
      filters={filters}
      actor={{ id: session.user.id, role: session.user.role }}
    />
  );
}
