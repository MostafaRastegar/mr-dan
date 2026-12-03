import { getContainer } from "@/server/container";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { ScheduleReviewsData } from "./_components/my-review-requests.view";

/** Kept out of `page.tsx` so the schedule page stays inside the 40-line rail. */
export async function readScheduleReviews(
  actor: Actor,
): Promise<ScheduleReviewsData> {
  const review = getContainer().advising.reviewRequests;
  if (!review) return { requests: [], wired: false, readFailed: false };
  try {
    const page = await review.list.execute({ actor, pageSize: 5 });
    return { requests: page.page.items, wired: true, readFailed: false };
  } catch {
    return { requests: [], wired: true, readFailed: true };
  }
}
