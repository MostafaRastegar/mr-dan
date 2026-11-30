import type { ReactNode } from "react";

import type { Actor } from "@/modules/advising/application/planning-access";
import type { ExamFormOptions } from "@/modules/advising/domain/models";
import { getContainer } from "@/server/container";

import { CreateOccurrenceForm } from "./create-occurrence-form.vm";

/** Reads the catalog options server-side; a failed read renders the form's alert. */
export async function CreateOccurrenceSection(props: {
  actor: Actor;
}): Promise<ReactNode> {
  let options: ExamFormOptions | null = null;
  try {
    options = await getContainer().advising.examData.listExamFormOptions.execute({
      actor: props.actor,
    });
  } catch {
    options = null;
  }
  return <CreateOccurrenceForm options={options} />;
}
