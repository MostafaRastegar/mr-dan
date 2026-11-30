"use client";

import type { ExamEditor } from "@/modules/advising/domain/models";

import { ExamEditorView } from "./exam-editor.view";

export function ExamEditorWrapper(props: {
  editor: ExamEditor | null;
  readFailed: boolean;
}) {
  return <ExamEditorView editor={props.editor} readFailed={props.readFailed} />;
}
