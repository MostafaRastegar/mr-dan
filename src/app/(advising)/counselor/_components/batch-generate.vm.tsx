"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useActionMutation } from "@/utils/use-form-action";

import { generatePlansBatchAction } from "../counselor.actions";
import { BatchGeneratePanelView } from "./batch-generate.view";

/**
 * The explicit batch: one click, at most ten students, click again for the
 * rest. No scheduler exists; `remaining` is re-read on refresh.
 */
export function BatchGeneratePanel({ remaining }: { remaining: number }) {
  const { state, run, pending } = useActionMutation(generatePlansBatchAction);
  const router = useRouter();
  const summary = state?.ok ? state.data : null;

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  return (
    <BatchGeneratePanelView
      remaining={remaining}
      pending={pending}
      summary={summary}
      error={state && !state.ok ? state.error.message : null}
      onRun={() => run()}
    />
  );
}
