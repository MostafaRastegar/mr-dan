import { getContainer } from "@/server/container";
import type { Actor } from "@/modules/advising/application/planning-access";
import type { ReviewQueueView } from "@/modules/advising/application/review-request";
import type { ReviewQueueFilters } from "@/modules/advising/presentation/review-queue-query";

export type ReviewQueueRead =
  | { status: "ok"; data: ReviewQueueView }
  | { status: "unavailable" }
  | { status: "error" };

/**
 * Container read for the review queue, kept beside (not inside) the route so
 * the component stays wiring-free. A failed read never becomes an empty queue:
 * the caller renders the honest error state.
 */
export async function readReviewQueue(
  actor: Actor,
  filters: ReviewQueueFilters,
): Promise<ReviewQueueRead> {
  const review = getContainer().advising.reviewRequests;
  if (!review) return { status: "unavailable" };
  try {
    const data = await review.list.execute({
      actor,
      status: filters.status,
      page: filters.page,
    });
    return { status: "ok", data };
  } catch {
    return { status: "error" };
  }
}
