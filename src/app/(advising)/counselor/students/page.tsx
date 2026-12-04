import { getContainer } from "@/server/container";
import { requireCapability } from "@/server/advising-guards";

import { CounselorRosterWrapper } from "./counselor-roster.vm";

export const metadata = { title: "دانش‌آموزان من — mr-dan" };

export default async function CounselorStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ myPage?: string; unPage?: string; q?: string }>;
}) {
  const { user } = await requireCapability("group:manage");
  const { myPage, unPage, q } = await searchParams;
  const container = getContainer();
  const [roster, catalog] = await Promise.all([
    container.advising.counselorRoster.execute({
      actor: { id: user.id, role: user.role },
      myPage,
      unassignedPage: unPage,
      q,
    }),
    container.advising.catalogOptions.execute(),
  ]);

  return (
    <CounselorRosterWrapper
      groups={roster.groups}
      myStudents={roster.myStudents}
      unassigned={roster.unassigned}
      assignable={roster.assignable}
      query={q ?? ""}
      fieldOptions={catalog.fields.map((row) => row.label)}
      gradeOptions={catalog.grades.map((row) => row.label)}
    />
  );
}
