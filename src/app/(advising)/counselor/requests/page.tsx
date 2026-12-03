import { Suspense } from "react";

import { requireCapability } from "@/server/advising-guards";
import { readReviewQueueFilters } from "@/modules/advising/presentation/review-queue-query";

import { ReviewQueue } from "./requests.server";
import { ReviewQueueSkeleton } from "./requests.vm";

export const metadata = { title: "درخواست‌های بازبینی — mr-dan" };

export default async function ReviewRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const session = await requireCapability("group:manage");
  const filters = readReviewQueueFilters(await searchParams);
  return (
    <Suspense fallback={<ReviewQueueSkeleton />}>
      <ReviewQueue
        actor={{ id: session.user.id, role: session.user.role }}
        filters={filters}
      />
    </Suspense>
  );
}
