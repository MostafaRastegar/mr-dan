import { requireCapability } from "@/server/advising-guards";
import { getContainer } from "@/server/container";

import { readAdminPage, type AdminSearchParams } from "@/app/admin/_read";
import { bookConfig } from "@/app/admin/_components/catalog-configs";
import { CatalogManagerWrapper } from "@/app/admin/_components/catalog-manager.vm";
import {
  createBookAction,
  reactivateBookAction,
  retireBookAction,
  updateBookAction,
} from "./books.actions";

export default async function AdminBooksPage(props: {
  searchParams: AdminSearchParams;
}) {
  await requireCapability("catalog:manage");
  const { page, pageSize, q, active } = await props.searchParams;
  const activeFilter = active === "active" ? true : active === "inactive" ? false : undefined;
  const { data, readFailed } = await readAdminPage(() =>
    getContainer().advising.admin.books.list({ page: Number(page), pageSize: Number(pageSize), q, active: activeFilter }),
  );
  return (
    <CatalogManagerWrapper
      config={await bookConfig()}
      page={data}
      q={q ?? ""}
      activeFilter={active === "active" || active === "inactive" ? active : ""}
      basePath="/admin/catalog/books"
      readFailed={readFailed}
      actions={{
        create: createBookAction,
        update: updateBookAction,
        retire: retireBookAction,
        reactivate: reactivateBookAction,
      }}
    />
  );
}
