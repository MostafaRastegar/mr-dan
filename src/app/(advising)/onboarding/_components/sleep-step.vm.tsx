"use client";

import { useEffect, useRef } from "react";
import { Form } from "antd";

import {
  useFormAction,
  useServerFormErrors,
  type FormValues,
} from "@/utils/use-form-action";
import { updateProfileAction } from "@/app/(advising)/advising.actions";
import { SleepStepView } from "./sleep-step.view";

export function SleepStep({
  initialValues,
  onDone,
}: {
  initialValues: Record<string, unknown>;
  onDone: (values: Record<string, unknown>) => void;
}) {
  const [form] = Form.useForm();
  const { state, submit, pending } = useFormAction(updateProfileAction);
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
    <SleepStepView
      form={form}
      state={state}
      submit={handleSubmit}
      pending={pending}
      formError={formError}
      initialValues={initialValues}
    />
  );
}
