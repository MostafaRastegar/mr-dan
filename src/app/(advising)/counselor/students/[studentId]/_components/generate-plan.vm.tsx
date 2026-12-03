"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useActionMutation } from "@/utils/use-form-action";

import { generateStudentPlanAction } from "../study-plan.actions";
import { GeneratePlanView } from "./generate-plan.view";

/** One student, one click; the use case owns ownership and `plan:write`. */
export function GeneratePlan({ studentId }: { studentId: string }) {
  const { state, run, pending } = useActionMutation(generateStudentPlanAction);
  const router = useRouter();
  const summary = state?.ok ? state.data : null;

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  return (
    <GeneratePlanView
      pending={pending}
      entryCount={summary ? summary.entryCount : null}
      error={state && !state.ok ? state.error.message : null}
      onRun={() => run({ studentId })}
    />
  );
}
