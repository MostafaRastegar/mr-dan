import type { ReactNode } from "react";
import {
  Alert,
  Button,
  Form,
  InputNumber,
  Select,
  type FormInstance,
} from "antd";
import { IconTrash } from "@tabler/icons-react";

import { DAYS_OF_WEEK, type SubjectRow } from "@/modules/advising/domain/models";
import { labelOf, subjectOptions } from "@/modules/advising/domain/catalog";
import { TEST_IDS } from "@/constants/test-ids";
import type { ActionState } from "@/utils/app-error";
import type { FormValues } from "@/utils/use-form-action";

interface ProgramRow {
  id: string;
  dayOfWeek: number;
  subject: string;
  hours: number;
}

interface ProgramStepViewProps {
  form: FormInstance;
  state: ActionState<unknown> | null;
  submit: (values: FormValues) => void;
  pending: boolean;
  formError: string | null;
  rows: ProgramRow[];
  subjects: unknown[];
  subjectLabels: Record<string, string>;
  dayOfWeek: number;
  subject: string | undefined;
  hours: number;
  onDayChange: (value: number) => void;
  onSubjectChange: (value: string | undefined) => void;
  onHoursChange: (value: number) => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
}

function dayLabel(dayOfWeek: number): string {
  const day = DAYS_OF_WEEK.find((d) => d.day === dayOfWeek);
  return day ? day.label : String(dayOfWeek);
}

export function ProgramStepView(props: ProgramStepViewProps): ReactNode {
  const {
    form,
    state,
    submit,
    pending,
    formError,
    rows,
    subjects,
    subjectLabels,
    dayOfWeek,
    subject,
    hours,
    onDayChange,
    onSubjectChange,
    onHoursChange,
    onAdd,
    onDelete,
  } = props;

  const subjectRows = subjects as SubjectRow[];
  const opts = subjectOptions(subjectRows, { field: null, grade: null });

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      onFinish={submit}
      data-testid={TEST_IDS.ONBOARDING.STEP("program")}
    >
      <p className="mb-4 mt-0 text-sm text-slate-600">
        برنامهٔ هفتگی مدرسه را وارد کن (روز + درس + ساعت).
      </p>

      <div className="mb-4 space-y-2">
        {rows.length === 0 ? (
          <p className="text-sm text-slate-500">هنوز ردیفی ثبت نشده است.</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {rows.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-2 py-2"
              >
                <span className="text-sm">
                  {dayLabel(row.dayOfWeek)} — {labelOf(subjectLabels, row.subject)} — {row.hours} ساعت
                </span>
                <Button
                  size="small"
                  danger
                  icon={<IconTrash size={14} stroke={2} aria-hidden="true" />}
                  onClick={() => onDelete(row.id)}
                  data-testid={`onboarding-program-delete-${row.id}`}
                >
                  حذف
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3 mb-4">
        <Select
          value={dayOfWeek}
          onChange={onDayChange}
          options={DAYS_OF_WEEK.map((d) => ({ value: d.day, label: d.label }))}
          data-testid={TEST_IDS.SCHOOL_PROGRAM.DAY_SELECT}
        />
        <Select
          value={subject}
          onChange={onSubjectChange}
          allowClear
          placeholder="انتخاب درس"
          options={opts.map((s) => ({ value: s.slug, label: s.label }))}
          data-testid={TEST_IDS.SCHOOL_PROGRAM.SUBJECT_SELECT}
        />
        <InputNumber
          value={hours}
          onChange={(v) => onHoursChange(v ?? 1)}
          min={0.25}
          max={12}
          step={0.25}
          dir="ltr"
          data-testid={TEST_IDS.SCHOOL_PROGRAM.HOURS_INPUT}
          className="w-full"
        />
      </div>
      <div className="mb-4">
        <Button
          onClick={onAdd}
          className="min-h-[44px]"
          data-testid={TEST_IDS.SCHOOL_PROGRAM.ADD_ROW}
        >
          افزودن ردیف
        </Button>
      </div>

      {state?.ok ? (
        <p className="mb-4 text-sm text-brand-700" role="status">
          این بخش ذخیره شد.
        </p>
      ) : null}
      {formError ? (
        <Alert type="error" showIcon className="mb-4" message={formError} />
      ) : null}

      <Button
        type="primary"
        htmlType="submit"
        loading={pending}
        className="min-h-[44px]"
        data-testid={TEST_IDS.ONBOARDING.SUBMIT("program")}
      >
        ذخیره و ادامه
      </Button>
    </Form>
  );
}
