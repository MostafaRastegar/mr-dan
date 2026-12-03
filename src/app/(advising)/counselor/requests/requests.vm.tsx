"use client";

import { useEffect, useState } from "react";
import { Form } from "antd";
import { useRouter } from "next/navigation";

import type { PlanReviewRequest } from "@/modules/advising/domain/models";
import type { ReviewQueueView } from "@/modules/advising/application/review-request";
import {
  reviewQueueHref,
  type ReviewQueueFilters,
} from "@/modules/advising/presentation/review-queue-query";
import {
  useActionMutation,
  useFormAction,
  useServerFormErrors,
} from "@/utils/use-form-action";

import { transitionReviewRequestAction } from "./requests.actions";
import { ReviewQueueView as View } from "./requests.view";

export {
  ReviewQueueError,
  ReviewQueueSkeleton,
  ReviewQueueUnavailable,
} from "./requests.view";

export function ReviewQueueWrapper({
  data,
  filters,
}: {
  data: ReviewQueueView;
  filters: ReviewQueueFilters;
}) {
  const router = useRouter();
  const [resolving, setResolving] = useState<PlanReviewRequest | null>(null);
  const [form] = Form.useForm<{ response: string }>();
  const start = useActionMutation(transitionReviewRequestAction);
  const resolve = useFormAction(transitionReviewRequestAction);
  const resolveError = useServerFormErrors(resolve.state, form);
  const resolved = resolve.state?.ok === true;

  // A landed mutation re-reads the server page; the modal closes only on the
  // resolved transition, so a failed one keeps the note for correction.
  useEffect(() => {
    if (!start.state?.ok && !resolved) return;
    if (resolved) {
      setResolving(null);
      form.resetFields();
    }
    router.refresh();
  }, [start.state, resolved, form, router]);

  return (
    <View
      data={data}
      filters={filters}
      pending={start.pending || resolve.pending}
      error={start.state && !start.state.ok ? start.state.error.message : null}
      resolveRequest={resolving}
      resolveForm={form}
      resolveError={resolveError}
      onStatusChange={(status) =>
        router.push(reviewQueueHref({ status, page: 1 }))
      }
      onPageChange={(page) => router.push(reviewQueueHref({ ...filters, page }))}
      onStart={(id) => start.run({ id, to: "in_review" })}
      onResolve={setResolving}
      onSubmitResolve={(values) => {
        if (!resolving) return;
        resolve.submit({
          id: resolving.id,
          to: "resolved",
          response: values.response,
        });
      }}
    />
  );
}
