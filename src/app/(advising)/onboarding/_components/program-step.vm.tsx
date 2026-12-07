"use client";

import { useEffect, useRef, useState } from "react";
import { Form } from "antd";

import {
  useActionMutation,
  type FormValues,
} from "@/utils/use-form-action";
import {
  addSchoolProgramEntryAction,
  deleteSchoolProgramEntryAction,
} from "@/app/(advising)/schedule/school-program.actions";
import { ProgramStepView } from "./program-step.view";

interface ProgramRow {
  id: string;
  dayOfWeek: number;
  subject: string;
  hours: number;
}

export function ProgramStep({
  rows,
  subjects,
  subjectLabels,
  onRowsChange,
  onDone,
}: {
  rows: ProgramRow[];
  subjects: unknown[];
  subjectLabels: Record<string, string>;
  onRowsChange: (rows: ProgramRow[]) => void;
  onDone: (values: Record<string, unknown>) => void;
}) {
  const [form] = Form.useForm();
  const add = useActionMutation(addSchoolProgramEntryAction);
  const remove = useActionMutation(deleteSchoolProgramEntryAction);

  const [dayOfWeek, setDayOfWeek] = useState<number>(0);
  const [subject, setSubject] = useState<string | undefined>(undefined);
  const [hours, setHours] = useState<number>(1);
  const [localError, setLocalError] = useState<string | null>(null);

  const pendingAdd = useRef<Omit<ProgramRow, "id"> | null>(null);
  const deletingId = useRef<string | null>(null);

  // Rows persist per add/delete through the existing student-only actions; the
  // local list mirrors the server result so the step reflects what was stored.
  useEffect(() => {
    if (!add.state?.ok) return;
    const pending = pendingAdd.current;
    if (!pending) return;
    pendingAdd.current = null;
    onRowsChange([...rows, { id: add.state.data.id, ...pending }]);
    // Reset the add-row form (explicitly, never resetFields beside refresh) so
    // the next row starts empty.
    setDayOfWeek(0);
    setSubject(undefined);
    setHours(1);
  }, [add.state, onRowsChange, rows]);

  useEffect(() => {
    if (!remove.state?.ok) return;
    const id = deletingId.current;
    if (!id) return;
    deletingId.current = null;
    onRowsChange(rows.filter((row) => row.id !== id));
  }, [remove.state, onRowsChange, rows]);

  const handleAdd = () => {
    if (subject === undefined) return;
    setLocalError(null);
    pendingAdd.current = { dayOfWeek, subject, hours };
    add.run({ dayOfWeek, subject, hours });
  };

  const handleDelete = (id: string) => {
    deletingId.current = id;
    remove.run({ id });
  };

  const handleContinue = (_values: FormValues) => {
    if (rows.length === 0) {
      setLocalError("حداقل یک ردیف برنامهٔ مدرسه اضافه کن");
      return;
    }
    onDone({ rows });
  };

  const failedMessage =
    (add.state && !add.state.ok ? add.state.error.message : null) ??
    (remove.state && !remove.state.ok ? remove.state.error.message : null);
  const formError = localError ?? failedMessage;

  return (
    <ProgramStepView
      form={form}
      state={add.state ?? remove.state}
      submit={handleContinue}
      pending={add.pending || remove.pending}
      formError={formError}
      rows={rows}
      subjects={subjects}
      subjectLabels={subjectLabels}
      dayOfWeek={dayOfWeek}
      subject={subject}
      hours={hours}
      onDayChange={setDayOfWeek}
      onSubjectChange={setSubject}
      onHoursChange={setHours}
      onAdd={handleAdd}
      onDelete={handleDelete}
    />
  );
}
