import { AppError } from "@/modules/advising/domain/errors";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { TableFilters } from "@/modules/advising/presentation/counselor-dashboard-table";
import { getContainer } from "@/server/container";
import {
  CounselorDashboardError,
  CounselorDashboardWrapper,
} from "./counselor-dashboard.vm";

/** The one await of the route; kept out of `page.tsx` so the page stays thin. */
export async function CounselorDashboard({
  actor,
  filters,
  page,
  canManageStudents,
  canGenerate,
}: {
  actor: Actor;
  filters: TableFilters;
  page: number;
  canManageStudents: boolean;
  canGenerate: boolean;
}) {
  try {
    const dashboard = await getContainer().advising.counselorDashboard.execute({
      actor,
    });
    return (
      <CounselorDashboardWrapper
        dashboard={dashboard}
        filters={filters}
        page={page}
        canManageStudents={canManageStudents}
        canGenerate={canGenerate}
      />
    );
  } catch (error) {
    if (error instanceof AppError) return <CounselorDashboardError />;
    throw error;
  }
}
