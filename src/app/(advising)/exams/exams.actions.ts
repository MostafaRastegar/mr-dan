"use server";

import { ValidationError } from "@/modules/advising/domain/errors";
import {
  examResultFormSchema,
  parseJsonRows,
} from "@/modules/advising/presentation/exam-schemas";
import { requireSessionUser } from "@/server/advising-guards";
import { getContainer } from "@/server/container";
import type { ActionState } from "@/utils/app-error";
import { runAction } from "@/utils/server-action";

export async function saveExamResultAction(
  _previous: ActionState<{ resultId: string }> | null,
  formData: FormData,
): Promise<ActionState<{ resultId: string }>> {
  const { user } = await requireSessionUser();

  return runAction(async () => {
    const examData = getContainer().advising.examData;
    if (!examData) throw new ValidationError("internal_error");

    const note = formData.get("note");
    const input = examResultFormSchema.parse({
      examId: String(formData.get("examId") ?? ""),
      taraz: Number(formData.get("taraz")),
      note: typeof note === "string" && note.trim() ? note.trim() : null,
      rows: parseJsonRows(formData.get("rows")),
    });

    return examData.saveExamEntry.execute({
      actor: { id: user.id, role: user.role },
      ...input,
    });
  });
}
