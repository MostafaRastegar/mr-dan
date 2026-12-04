import { requireCapability } from "@/server/advising-guards";
import { getContainer } from "@/server/container";

import { readAdminPage, type AdminSearchParams } from "@/app/admin/_read";
import { TERM_CONFIG } from "@/app/admin/_components/catalog-configs";
import { CatalogManagerWrapper } from "@/app/admin/_components/catalog-manager.vm";
import { createTermAction, reactivateTermAction, retireTermAction, updateTermAction } from "./terms.actions";
export default async function AdminTermsPage(props: {
  searchParams: AdminSearchParams;
}) {
  const { user } = await requireCapability("catalog:manage");
  const { page, pageSize, q, active } = await props.searchParams;
  const activeFilter = active === "active" ? true : active === "inactive" ? false : undefined;
  const { data, readFailed } = await readAdminPage(() =>
    getContainer().advising.admin.terms.list({
      actor: { id: user.id, role: user.role },
      page: Number(page),
      pageSize: Number(pageSize),
      q,
      active: activeFilter,
    }),
  );
  return (
    <CatalogManagerWrapper
      config={TERM_CONFIG}
      page={data}
      q={q ?? ""}
      activeFilter={active === "active" || active === "inactive" ? active : ""}
      basePath="/admin/catalog/terms"
      readFailed={readFailed}
      actions={{
        create: createTermAction,
        update: updateTermAction,
        retire: retireTermAction,
        reactivate: reactivateTermAction,
      }}
    />
  );
}
