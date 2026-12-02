import { requireCapability } from "@/server/advising-guards";

import { AdminDashboard } from "./admin-dashboard.server";

export const metadata = { title: "داشبورد نظارتی — mr-dan" };

export default async function AdminDashboardPage() {
  await requireCapability("user:read");
  return <AdminDashboard />;
}
