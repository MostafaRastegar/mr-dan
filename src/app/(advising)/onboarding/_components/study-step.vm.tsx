"use client";

import { useEffect, useRef } from "react";
import { Form } from "antd";

import {
  useFormAction,
  useServerFormErrors,
  type FormValues,
} from "@/utils/use-form-action";
import { updateStudyProfileAction } from "@/app/(advising)/profile/study-profile.actions";
import { StudyStepView } from "./study-step.view";

export function StudyStep({
  initialValues,
  needOptions,
  examOptions,
  onDone,
}: {
  initialValues: Record<string, unknown>;
  needOptions: { id: string; label: string }[];
  examOptions: { id: string; label: string }[];
  onDone: (values: Record<string, unknown>) => void;
}) {
  const [form] = Form.useForm();
  const { state, submit, pending } = useFormAction(updateStudyProfileAction);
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
      needOptions={needOptions}
      examOptions={examOptions}
    />
  );
}
