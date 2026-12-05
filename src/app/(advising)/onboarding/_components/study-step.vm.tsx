"use client";

import { useEffect, useRef } from "react";
import { Form } from "antd";

import {
  useFormAction,
  useServerFormErrors,
  type FormValues,
} from "@/utils/use-form-action";
import { mockOnboardingStepAction } from "./mock-step-action";
import { StudyStepView } from "./study-step.view";

export function StudyStep({
  initialValues,
  onDone,
}: {
  initialValues: Record<string, unknown>;
  onDone: (values: Record<string, unknown>) => void;
}) {
  const [form] = Form.useForm();
  const { state, submit, pending } = useFormAction(mockOnboardingStepAction);
  const formError = useServerFormErrors(state, form);
  const lastValues = useRef<Record<string, unknown>>({});
  const fired = useRef(false);

  const handleSubmit = (values: FormValues) => {
    lastValues.current = values;
    submit(values);
  };

  useEffect(() => {
    if (state?.ok && !fired.current) {
      fired.current = true;
      onDone(lastValues.current);
    }
  }, [state, onDone]);

  return (
    <StudyStepView
      form={form}
      state={state}
      submit={handleSubmit}
      pending={pending}
      formError={formError}
      initialValues={initialValues}
    />
  );
}
