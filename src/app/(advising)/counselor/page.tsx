import { Suspense } from "react";

import { hasCapability } from "@/modules/advising/domain/capabilities";
import { readFilters } from "@/modules/advising/presentation/counselor-dashboard-table";
import { requireSessionUser } from "@/server/advising-guards";

import { CounselorDashboard } from "./counselor-dashboard.server";
import { CounselorDashboardSkeleton } from "./counselor-dashboard.vm";

export const metadata = { title: "داشبورد مشاور — mr-dan" };

type SearchParams = {
  q?: string;
  status?: string;
  grade?: string;
  page?: string;
};

export default async function CounselorPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { user } = await requireSessionUser();
  const sp = await searchParams;
  return (
    <Suspense fallback={<CounselorDashboardSkeleton />}>
      <CounselorDashboard
        actor={{ id: user.id, role: user.role }}
        filters={readFilters(sp)}
        page={Math.max(1, Math.floor(Number(sp.page)) || 1)}
        canManageStudents={hasCapability(user.role, "group:manage")}
        canGenerate={user.role === "counselor"}
      />
    </Suspense>
  );
}
