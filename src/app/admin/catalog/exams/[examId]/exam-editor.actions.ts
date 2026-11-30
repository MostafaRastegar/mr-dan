"use server";

import { ValidationError } from "@/modules/advising/domain/errors";
import {
  examBudgetFormSchema,
  examOccurrenceUpdateSchema,
  examWeightsFormSchema,
  parseJsonRows,
} from "@/modules/advising/presentation/exam-schemas";
import { requireSessionUser } from "@/server/advising-guards";
import { getContainer } from "@/server/container";
import type { ActionState } from "@/utils/app-error";
import { formValues } from "@/utils/form-data";
import { runAction } from "@/utils/server-action";

function requireExamData() {
  const examData = getContainer().advising.examData;
  if (!examData) throw new ValidationError("internal_error");
  return examData;
}

export async function updateExamOccurrenceAction(
  _previous: ActionState<{ examId: string }> | null,
  formData: FormData,
): Promise<ActionState<{ examId: string }>> {
  const { user } = await requireSessionUser();

  return runAction(async () => {
    const input = examOccurrenceUpdateSchema.parse(formValues(formData));
    return getContainer().advising.examData.updateExamOccurrence.execute({
      actor: { id: user.id, role: user.role },
      ...input,
    });
  });
}

export async function saveExamBudgetAction(
  _previous: ActionState<{ examId: string }> | null,
  formData: FormData,
): Promise<ActionState<{ examId: string }>> {
  const { user } = await requireSessionUser();

  return runAction(async () => {
    const input = examBudgetFormSchema.parse({
      examId: String(formData.get("examId") ?? ""),
      rows: parseJsonRows(formData.get("rows")),
    });
    await requireExamData().saveExamBudget.execute({
      actor: { id: user.id, role: user.role },
      examId: input.examId,
      rows: input.rows,
    });
    return { examId: input.examId };
  });
}

export async function saveExamWeightsAction(
  _previous: ActionState<{ examId: string }> | null,
  formData: FormData,
): Promise<ActionState<{ examId: string }>> {
  const { user } = await requireSessionUser();

  return runAction(async () => {
    const input = examWeightsFormSchema.parse({
      examId: String(formData.get("examId") ?? ""),
      weights: parseJsonRows(formData.get("weights")),
    });
    await requireExamData().saveExamWeights.execute({
      actor: { id: user.id, role: user.role },
      examId: input.examId,
      weights: input.weights,
    });
    return { examId: input.examId };
  });
}
