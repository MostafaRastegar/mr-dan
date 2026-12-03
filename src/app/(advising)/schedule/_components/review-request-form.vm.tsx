"use client";

import { useEffect } from "react";
import { Form } from "antd";
import { useRouter } from "next/navigation";

import { useFormAction, useServerFormErrors } from "@/utils/use-form-action";

import { createReviewRequestAction } from "../review-request.actions";
import { ReviewRequestFormView } from "./review-request-form.view";

interface ReviewFormValues {
  message: string;
}

/** One form: description is required; success clears it and refreshes the list. */
export function ReviewRequestForm() {
  const [form] = Form.useForm<ReviewFormValues>();
  const { state, submit, pending } = useFormAction(createReviewRequestAction);
  const error = useServerFormErrors(state, form);
  const router = useRouter();
  const success = state?.ok === true;

  useEffect(() => {
    if (!success) return;
    form.resetFields();
    router.refresh();
  }, [success, form, router]);

  return (
    <ReviewRequestFormView
      form={form}
      pending={pending}
      error={error}
      success={success}
      onSubmit={submit}
    />
  );
}
