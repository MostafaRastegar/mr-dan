/**
 * URL state for the counselor review-request queue.
 *
 * The URL is the only filter state: `?status=&page=`. Both values are
 * untrusted, so unknown statuses degrade to «همه» and a bad page clamps to a
 * real page; the pure helpers here keep that out of the page and the view.
 */

import {
  REVIEW_REQUEST_STATUSES,
  REVIEW_REQUEST_STATUS_LABELS,
  type ReviewRequestStatus,
} from "@/modules/advising/domain/models";

export const REVIEW_QUEUE_BASE_PATH = "/counselor/requests";

export type ReviewStatusFilter = ReviewRequestStatus | "all";

export const REVIEW_STATUS_OPTIONS: ReadonlyArray<{
  value: ReviewStatusFilter;
  label: string;
}> = [
  { value: "all", label: "همه" },
  ...REVIEW_REQUEST_STATUSES.map((status) => ({
    value: status,
    label: REVIEW_REQUEST_STATUS_LABELS[status],
  })),
];

export interface ReviewQueueFilters {
  status: ReviewStatusFilter;
  page: number;
}

/** Unknown or missing status → «همه», never an empty page. */
export function parseReviewStatus(raw: string | undefined): ReviewStatusFilter {
  return raw === "open" || raw === "in_review" || raw === "resolved"
    ? raw
    : "all";
}

/** Bad, negative or fractional pages collapse to a positive integer. */
export function parseReviewPage(
  raw: string | undefined,
  totalPages?: number,
): number {
  const parsed = raw === undefined ? Number.NaN : Number(raw);
  const page = Number.isFinite(parsed) ? Math.max(1, Math.floor(parsed)) : 1;
  return totalPages === undefined ? page : Math.min(page, Math.max(1, totalPages));
}

export function readReviewQueueFilters(params: {
  status?: string;
  page?: string;
}): ReviewQueueFilters {
  return {
    status: parseReviewStatus(params.status),
    page: parseReviewPage(params.page),
  };
}

/** Defaults are omitted so the clean queue keeps the bare path. */
export function reviewQueueHref(filters: ReviewQueueFilters): string {
  const params = new URLSearchParams();
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `${REVIEW_QUEUE_BASE_PATH}?${query}` : REVIEW_QUEUE_BASE_PATH;
}
