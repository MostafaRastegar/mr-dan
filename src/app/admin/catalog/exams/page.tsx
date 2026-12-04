import { requireCapability } from "@/server/advising-guards";
import { getContainer } from "@/server/container";
import { readAdminPage, type AdminSearchParams } from "@/app/admin/_read";
import { EXAM_CONFIG } from "@/app/admin/_components/catalog-configs";
import { CatalogManagerWrapper } from "@/app/admin/_components/catalog-manager.vm";
import { createExamAction, reactivateExamAction, retireExamAction, updateExamAction } from "./exams.actions";
import { ExamOccurrencesSection } from "./exam-occurrences.view";
import { CreateOccurrenceSection } from "./_components/create-occurrence-section";
export default async function AdminExamsPage(props: {
  searchParams: AdminSearchParams;
}) {
  const { user } = await requireCapability("catalog:manage");
  const { page, pageSize, q, active } = await props.searchParams;
  const activeFilter = active === "active" ? true : active === "inactive" ? false : undefined;
  const { data, readFailed } = await readAdminPage(() =>
    getContainer().advising.admin.exams.list({ page: Number(page), pageSize: Number(pageSize), q, active: activeFilter }),
  );
  const actor = { id: user.id, role: user.role };
  return (
    <>
      <ExamOccurrencesSection actor={actor} />
      <CreateOccurrenceSection actor={actor} />
      <CatalogManagerWrapper
        config={EXAM_CONFIG}
        page={data}
        q={q ?? ""}
        activeFilter={active === "active" || active === "inactive" ? active : ""}
        basePath="/admin/catalog/exams"
        readFailed={readFailed}
        actions={{
          create: createExamAction,
          update: updateExamAction,
          retire: retireExamAction,
          reactivate: reactivateExamAction,
        }}
      />
    </>
  );
}
