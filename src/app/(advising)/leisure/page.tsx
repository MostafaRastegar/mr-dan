import { getContainer } from "@/server/container";
import { requireCapability } from "@/server/advising-guards";

import { LeisureView } from "./leisure.view";

export const metadata = { title: "فراغت — mr-dan" };

export default async function LeisurePage() {
  const { user } = await requireCapability("leisure:read");
  const overview = await getContainer().advising.getLeisureSuggestion.execute({
    actor: { id: user.id, role: user.role },
    fieldOfStudy: user.fieldOfStudy,
  });

  return <LeisureView overview={overview} />;
}
