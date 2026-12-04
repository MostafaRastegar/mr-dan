import { requireCapability } from "@/server/advising-guards";
import { getContainer } from "@/server/container";

import { readAdminPage, type AdminSearchParams } from "@/app/admin/_read";
import { GRADE_CONFIG } from "@/app/admin/_components/catalog-configs";
import { CatalogManagerWrapper } from "@/app/admin/_components/catalog-manager.vm";
import {
  createGradeAction,
  reactivateGradeAction,
  retireGradeAction,
  updateGradeAction,
} from "./grades.actions";

export default async function AdminGradesPage(props: {
  searchParams: AdminSearchParams;
}) {
  await requireCapability("catalog:manage");
  const { page, pageSize, q, active } = await props.searchParams;
  const activeFilter = active === "active" ? true : active === "inactive" ? false : undefined;
  const { data, readFailed } = await readAdminPage(() =>
    getContainer().advising.admin.grades.list({ page: Number(page), pageSize: Number(pageSize), q, active: activeFilter }),
  );
  return (
    <CatalogManagerWrapper
      config={GRADE_CONFIG}
      page={data}
      q={q ?? ""}
      activeFilter={active === "active" || active === "inactive" ? active : ""}
      basePath="/admin/catalog/grades"
      readFailed={readFailed}
      actions={{
        create: createGradeAction,
        update: updateGradeAction,
        retire: retireGradeAction,
        reactivate: reactivateGradeAction,
      }}
    />
  );
}
