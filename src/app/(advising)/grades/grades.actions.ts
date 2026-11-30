"use server";

import { ValidationError } from "@/modules/advising/domain/errors";
import { schoolGradeFormSchema } from "@/modules/advising/presentation/exam-schemas";
import { requireSessionUser } from "@/server/advising-guards";
import { getContainer } from "@/server/container";
import type { ActionState } from "@/utils/app-error";
import { formValues } from "@/utils/form-data";
import { runAction } from "@/utils/server-action";

export async function saveSchoolGradeAction(
  _previous: ActionState<{ id: string }> | null,
  formData: FormData,
): Promise<ActionState<{ id: string }>> {
  const { user } = await requireSessionUser();

  return runAction(async () => {
    const examData = getContainer().advising.examData;
    if (!examData) throw new ValidationError("internal_error");

    const input = schoolGradeFormSchema.parse(formValues(formData));
    const row = await examData.saveSchoolGrade.execute({
      actor: { id: user.id, role: user.role },
      ...input,
    });
    return { id: row.id };
  });
}
