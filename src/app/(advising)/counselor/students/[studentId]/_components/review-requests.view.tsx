import { Alert, Card, Empty, Tag } from "antd";
import type { ReactNode } from "react";

import {
  REVIEW_REQUEST_STATUS_LABELS,
  type PlanReviewRequest,
  type ReviewRequestStatus,
} from "@/modules/advising/domain/models";
import { TEST_IDS } from "@/constants/test-ids";

/** `null` = the port is not wired (non-mock dev); a failed read stays visible. */
export interface StudentReviewRequests {
  requests: PlanReviewRequest[];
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

/** Read-only history on the student page; triage lives on the queue route. */
export function StudentReviewRequestsView({
  data,
}: {
  data: StudentReviewRequests | null;
}): ReactNode {
  if (!data) return null;

  return (
    <div data-testid={TEST_IDS.SUPERVISION.REVIEW_REQUESTS}>
    <Card className="rounded-2xl">
      <h2 className="m-0 mb-3 text-lg font-semibold text-ink">
        درخواست‌های بازبینی دانش‌آموز
      </h2>
      {data.readFailed ? (
        <div data-testid={TEST_IDS.SUPERVISION.REVIEW_READ_FAILED}>
          <Alert type="error" showIcon message="خواندن درخواست‌ها ناموفق بود." />
        </div>
      ) : data.requests.length === 0 ? (
        <div data-testid={TEST_IDS.SUPERVISION.REVIEW_EMPTY}>
          <Empty description="درخواست بازبینی ندارد" />
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {data.requests.map((request) => (
            <li
              key={request.id}
              className="rounded-lg border border-hairline bg-cream p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Tag color={STATUS_COLOR[request.status]} className="m-0">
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
    </Card>
    </div>
  );
}
