import type { ActionState } from "@/utils/app-error";

/**
 * UI-gate stand-in for the step Server Actions: same `(previous, formData)`
 * signature, resolves ok after a short delay so pending and success are
 * visible. No persistence, no Server Action module in this stage.
 */
export async function mockOnboardingStepAction(
  _previous: ActionState<{ saved: true }> | null,
  _formData: FormData,
): Promise<ActionState<{ saved: true }>> {
  await new Promise((resolve) => setTimeout(resolve, 400));
  return { ok: true, data: { saved: true } };
}
