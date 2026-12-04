import { requireCapability } from "@/server/advising-guards";

import { KnowledgePageWrapper } from "./knowledge-page.vm";

export default async function AdminKnowledgePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; q?: string }>;
}): Promise<React.ReactNode> {
  await requireCapability("rag:manage");
  const { type, q } = await searchParams;
  return (
    <KnowledgePageWrapper fileType={type ?? ""} q={q ?? ""} />
  );
}
