import { ScheduleWeekWrapper } from "./schedule-week.vm";
import { getContainer } from "@/server/container";
import { requireCapability } from "@/server/advising-guards";
import { hasCapability } from "@/modules/advising/domain/capabilities";
import { currentWeekKey, resolveWeekKey } from "@/modules/advising/application/weekly-goal";
import { readScheduleReviews } from "./schedule.server";

export const metadata = { title: "برنامه هفتگی — mr-dan" };
function safeWeekKey(param?: string): string {
  try { return param ? resolveWeekKey(param) : currentWeekKey(); } catch { return currentWeekKey(); }
}
/** `0..6` only; anything else means "no day filter" (no error). */
const safeDay = (p?: string) => (p && /^[0-6]$/.test(p) ? Number(p) : undefined);
export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ week?: string; subject?: string; day?: string }> }) {
  const { user } = await requireCapability("schedule:read");
  const { week, subject, day } = await searchParams;
  const dayFilter = safeDay(day);
  const actor = { id: user.id, role: user.role };
  const c = getContainer();
  const [program, schoolProgram, catalog, chapters, reviews] = await Promise.all([
    c.advising.getStudentStudyPlan.execute({ actor, studentId: user.id, weekKey: safeWeekKey(week), subjectFilter: subject, dayFilter }),
    c.advising.listSchoolProgram.execute({ actor }),
    c.advising.catalogOptions.execute(),
    c.advising.listChapters(),
    readScheduleReviews(actor),
  ]);
  return (
    <ScheduleWeekWrapper program={program} subjectFilter={subject ?? ""} dayFilter={dayFilter === undefined ? "" : String(dayFilter)} chapters={chapters} currentWeekKey={currentWeekKey()} schoolProgram={schoolProgram} canWriteProgram={hasCapability(user.role, "program:write")} fieldOfStudy={user.fieldOfStudy} subjects={catalog.subjects} labels={catalog.subjectLabels} reviews={reviews} />
  );
}
