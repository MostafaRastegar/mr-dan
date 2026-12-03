import { Empty, Tag } from "antd";
import type { ReactNode } from "react";

import {
  REVIEW_REQUEST_STATUS_LABELS,
  type PlanReviewRequest,
  type ReviewRequestStatus,
} from "@/modules/advising/domain/models";
import { TEST_IDS } from "@/constants/test-ids";

/** Read shape assembled by `schedule.server.tsx`; `wired=false` hides the block. */
export interface ScheduleReviewsData {
  requests: PlanReviewRequest[];
  wired: boolean;
  readFailed: boolean;
}

const STATUS_COLOR: Record<ReviewRequestStatus, string> = {
  open: "gold",
  in_review: "blue",
  resolved: "green",
};

const DATE_FORMAT = new Intl.DateTimeFormat("fa-IR", {
  dateStyle: "short",
  timeZone: "Asia/Tehran",
});

/** The student's own requests, newest first; server data, no state. */
export function MyReviewRequestsView({
  data,
}: {
  data: ScheduleReviewsData;
}): ReactNode {
  if (!data.wired) return null;

  return (
    <section
      aria-label="درخواست‌های بازبینی من"
      data-testid={TEST_IDS.REVIEW_REQUESTS.SECTION}
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <h2 className="m-0 mb-3 text-lg font-semibold">درخواست‌های بازبینی من</h2>
      {data.readFailed ? (
        <p
          role="alert"
          data-testid={TEST_IDS.REVIEW_REQUESTS.ERROR}
          className="m-0 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900"
        >
          خواندن درخواست‌ها ناموفق بود. صفحه را دوباره باز کنید.
        </p>
      ) : data.requests.length === 0 ? (
        <div data-testid={TEST_IDS.REVIEW_REQUESTS.EMPTY}>
          <Empty description="هنوز درخواست بازبینی نفرستاده‌اید" />
        </div>
      ) : (
        <ul
          data-testid={TEST_IDS.REVIEW_REQUESTS.LIST}
          className="m-0 flex list-none flex-col gap-3 p-0"
        >
          {data.requests.map((request) => (
            <li
              key={request.id}
              data-testid={TEST_IDS.REVIEW_REQUESTS.ROW(request.id)}
              className="rounded-lg border border-slate-100 bg-slate-50 p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Tag
                  color={STATUS_COLOR[request.status]}
                  data-testid={TEST_IDS.REVIEW_REQUESTS.STATUS(request.id)}
                  className="m-0"
                >
                  {REVIEW_REQUEST_STATUS_LABELS[request.status]}
                </Tag>
                <span className="text-xs text-slate-500">
                  {DATE_FORMAT.format(request.createdAt)}
                </span>
              </div>
              <p className="m-0 mt-2 whitespace-pre-wrap break-words text-sm">
                {request.message}
              </p>
              {request.response ? (
                <p className="m-0 mt-2 rounded-md bg-white p-2 text-sm text-slate-700">
                  <span className="font-semibold">پاسخ مشاور: </span>
                  {request.response}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
