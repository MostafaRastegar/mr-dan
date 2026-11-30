"use server";

import { hasCapability } from "@/modules/advising/domain/capabilities";
import { ForbiddenError } from "@/modules/advising/domain/errors";
import {
  adminIdSchema,
  adminLabelCreateSchema,
  adminLabelUpdateSchema,
} from "@/modules/advising/presentation/admin-schemas";
import { examOccurrenceCreateSchema } from "@/modules/advising/presentation/exam-schemas";
import { requireSessionUser } from "@/server/advising-guards";
import { getContainer } from "@/server/container";
import type { ActionState } from "@/utils/app-error";
import { formValues } from "@/utils/form-data";
import { runAction } from "@/utils/server-action";

import { runCatalogAction, type CatalogActionResult } from "../_action-kit";

export async function createExamOccurrenceAction(
  _previous: ActionState<{ examId: string }> | null,
  formData: FormData,
): Promise<ActionState<{ examId: string }>> {
  const { user } = await requireSessionUser();

  return runAction(async () => {
    if (!hasCapability(user.role, "catalog:manage")) throw new ForbiddenError();
    const input = examOccurrenceCreateSchema.parse(formValues(formData));
    return getContainer().advising.examData.createExamOccurrence.execute({
      actor: { id: user.id, role: user.role },
      ...input,
    });
  });
}

export async function createExamAction(
  _previous: CatalogActionResult | null,
  formData: FormData,
): Promise<CatalogActionResult> {
  return runCatalogAction(
    formData,
    (data) => adminLabelCreateSchema.parse(formValues(data)),
    (input) => getContainer().advising.admin.exams.create(input),
  );
}

export async function updateExamAction(
  _previous: CatalogActionResult | null,
  formData: FormData,
): Promise<CatalogActionResult> {
  return runCatalogAction(
    formData,
    (data) => adminLabelUpdateSchema.parse(formValues(data)),
    (input) => getContainer().advising.admin.exams.update(input),
  );
}

export async function retireExamAction(
  _previous: CatalogActionResult | null,
  formData: FormData,
): Promise<CatalogActionResult> {
  return runCatalogAction(
    formData,
    (data) => adminIdSchema.parse(formValues(data)),
    async ({ id }) => {
      await getContainer().advising.admin.exams.retire(id);
      return { id };
    },
  );
}

export async function reactivateExamAction(
  _previous: CatalogActionResult | null,
  formData: FormData,
): Promise<CatalogActionResult> {
  return runCatalogAction(
    formData,
    (data) => adminIdSchema.parse(formValues(data)),
    async ({ id }) => {
      await getContainer().advising.admin.exams.reactivate(id);
      return { id };
    },
  );
}
