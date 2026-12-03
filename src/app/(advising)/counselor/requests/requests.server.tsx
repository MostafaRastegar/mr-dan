import type { Actor } from "@/modules/advising/application/planning-access";
import type { ReviewQueueFilters } from "@/modules/advising/presentation/review-queue-query";

import { readReviewQueue } from "../review-queue.read";
import {
  ReviewQueueError,
  ReviewQueueUnavailable,
  ReviewQueueWrapper,
} from "./requests.vm";

/** The one await of the route; owned by the read helper, never the view. */
export async function ReviewQueue({
  actor,
  filters,
}: {
  actor: Actor;
  filters: ReviewQueueFilters;
}) {
  const result = await readReviewQueue(actor, filters);
  if (result.status === "unavailable") return <ReviewQueueUnavailable />;
  if (result.status === "error") return <ReviewQueueError />;
  return <ReviewQueueWrapper data={result.data} filters={filters} />;
}
