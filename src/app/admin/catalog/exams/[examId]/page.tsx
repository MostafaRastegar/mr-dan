import { requireCapability } from "@/server/advising-guards";
import { getContainer } from "@/server/container";
import type { ExamEditor } from "@/modules/advising/domain/models";

import { ExamEditorWrapper } from "./exam-editor.vm";

export const metadata = { title: "ویرایش آزمون — mr-dan" };

export default async function AdminExamEditorPage(props: {
  params: Promise<{ examId: string }>;
}) {
  const { user } = await requireCapability("catalog:manage");
  const { examId } = await props.params;
  const examData = getContainer().advising.examData;

  let editor: ExamEditor | null = null;
  let readFailed = false;
  try {
    editor = await examData.getExamEditor.execute({
      actor: { id: user.id, role: user.role },
      examId,
    });
  } catch {
    readFailed = true;
  }

  return <ExamEditorWrapper editor={editor} readFailed={readFailed} />;
}
