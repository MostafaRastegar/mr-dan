import type { ReactNode } from "react";
import {
  Alert,
  Button,
  Empty,
  Form,
  Input,
  InputNumber,
  Radio,
  Select,
  type FormInstance,
} from "antd";
import Title from "antd/es/typography/Title";

const pageSubtitle = "کارنامهٔ آزمون‌های آزمایشی و درصد دروس.";
import Link from "next/link";

import { FormSheet } from "@/app/_components/form-sheet";
import { TableFilter } from "@/app/_components/table-filter";
import { TEST_IDS } from "@/constants/test-ids";
import { ExamResultsTable } from "./_components/exam-results-table";
import { labelOf } from "@/modules/advising/domain/catalog";
import type {
  ExamChapterOption,
  ExamEntryView,
  ExamResultSummary,
  ExamTimeStatus,
} from "@/modules/advising/domain/models";
import type { ActionState } from "@/utils/app-error";
import type { ExamEntryMode } from "./exam-entry.mode";

const VOLUME_GRADE: Record<number, string> = {
  1: "دهم",
  2: "یازدهم",
  3: "دوازدهم",
};

const TIME_OPTIONS: { value: ExamTimeStatus; label: string }[] = [
  { value: "low", label: "کم" },
  { value: "ok", label: "مناسب" },
  { value: "high", label: "زیاد" },
];

const ERROR_OPTIONS = [
  { value: "conceptual", label: "مفهومی" },
  { value: "calculation", label: "محاسباتی" },
  { value: "carelessness", label: "بی‌دقتی" },
];

type FormRow = {
  subject: string;
  volume: number | null;
};

function rowKey(row: FormRow): string {
  return `${row.subject}-${row.volume ?? "all"}`;
}

function chaptersFor(
  row: FormRow,
  examGrade: string | null,
  chapters: ExamChapterOption[],
): ExamChapterOption[] {
  const grade =
    row.volume === null ? examGrade : (VOLUME_GRADE[row.volume] ?? examGrade);
  return chapters.filter(
    (chapter) => chapter.subject === row.subject && chapter.grade === grade,
  );
}

function PageHeading(): ReactNode {
  return (
    <div className="mb-4">
      <Title level={3} className="!mb-1">
        آزمون‌ها و کارنامه
      </Title>
      <p className="m-0 text-sm text-slate-600">{pageSubtitle}</p>
    </div>
  );
}

function EmptyState(props: { description: string; testId: string }): ReactNode {
  return (
    <div data-testid={props.testId}>
      <PageHeading />
      <Empty description={props.description} />
    </div>
  );
}

export function ExamEntryView(props: {
  view: ExamEntryView | null;
  results: readonly ExamResultSummary[];
  filterQuery: string;
  filterStatus: string;
  onFilterQueryChange: (value: string) => void;
  onFilterStatusChange: (value: string) => void;
  mode: ExamEntryMode;
  mobile: boolean;
  saved: boolean;
  readFailed: boolean;
  selectedExamId: string;
  form: FormInstance;
  state: ActionState<{ resultId: string }> | null;
  pending: boolean;
  formError: string | null;
  initialValues: {
    taraz?: number;
    note?: string;
    rows: FormRow[];
  } | null;
  onAdd: () => void;
  onClose: () => void;
  onSelectExam: (examId: string) => void;
  onSubmit: (values: {
    taraz: number;
    note?: string;
    rows?: Record<string, unknown>[];
  }) => void;
}): ReactNode {
  const { view, readFailed } = props;
  const resultsFilter = (
    <TableFilter
      items={[
        {
          key: "status",
          label: "وضعیت",
          id: "exams-filter-status",
          control: (
            <Select<string>
              id="exams-filter-status"
              allowClear
              placeholder="همه"
              value={props.filterStatus || undefined}
              options={[
                { value: "withSubjects", label: "دارای دروس" },
                { value: "totalsOnly", label: "فقط تراز" },
              ]}
              onChange={(value) => props.onFilterStatusChange(value ?? "")}
              className="min-w-40"
              data-testid={TEST_IDS.TABLE_FILTER("exams", "status")}
            />
          ),
        },
        {
          key: "title",
          label: "عنوان آزمون",
          id: "exams-filter-title",
          control: (
            <Input
              id="exams-filter-title"
              allowClear
              placeholder="جستجوی عنوان"
              value={props.filterQuery}
              onChange={(event) => props.onFilterQueryChange(event.target.value)}
              className="min-w-56"
              data-testid={TEST_IDS.TABLE_FILTER("exams", "title")}
            />
          ),
        },
      ]}
    />
  );
  if (readFailed || !view) {
    return (
      <EmptyState
        description="خواندن اطلاعات آزمون ممکن نشد. دوباره تلاش کنید."
        testId={TEST_IDS.EXAMS.READ_FAILED}
      />
    );
  }

  if (view.profileIncomplete) {
    return (
      <div data-testid={TEST_IDS.EXAMS.PROFILE_INCOMPLETE}>
        <PageHeading />
        <Empty description="برای دیدن آزمون‌ها ابتدا پایه و رشتهٔ تحصیلی خود را در پروفایل کامل کنید.">
          <Link href="/profile" className="text-sm text-brand-700 underline">
            رفتن به پروفایل
          </Link>
        </Empty>
      </div>
    );
  }

  if (view.exams.length === 0) {
    return (
      <div data-testid={TEST_IDS.EXAMS.EMPTY}>
        <PageHeading />
        <Empty description="هنوز آزمونی برای پایه و رشتهٔ شما ثبت نشده است. اگر پایه یا رشته‌ات در پروفایل درست نیست، از آنجا اصلاحش کن.">
          <Link href="/profile" className="text-sm text-brand-700 underline">
            رفتن به پروفایل
          </Link>
        </Empty>
        <ExamResultsTable
          results={props.results}
          filter={resultsFilter}
        />
      </div>
    );
  }

  const selected = view.selected;
  const rows = props.initialValues?.rows ?? [];
  const editing = props.mode === "edit";

  const formBody = (
    <>
      <Form
          key={props.selectedExamId || "new"}
          layout="vertical"
          preserve={false}
          onValuesChange={(changed: { exam?: string }) => {
            if ("exam" in changed) props.onSelectExam(changed.exam ?? "");
          }}
        >
          <Form.Item
            name="exam"
            label="آزمون"
            className="mb-0"
            initialValue={(selected?.exam.id ?? props.selectedExamId) || undefined}
          >
            <Select
              allowClear
              placeholder="انتخاب آزمون"
              options={view.exams.map((exam) => ({
                value: exam.id,
                label: exam.label,
              }))}
              data-testid={TEST_IDS.EXAMS.SELECT}
            />
          </Form.Item>
        </Form>

        {!selected ? (
          <Empty description="یک آزمون را انتخاب کنید تا کارنامه ثبت شود." />
        ) : (
          <Form
            key={`${props.mode}-${selected.exam.id}`}
            form={props.form}
            layout="vertical"
            requiredMark={false}
            preserve={false}
            onFinish={props.onSubmit}
            data-testid={TEST_IDS.EXAMS.FORM}
            initialValues={props.initialValues ?? {}}
          >
            <div className="mb-4 max-w-xs">
              <Form.Item
                name="taraz"
                label="تراز"
                rules={[{ required: true, message: "تراز را وارد کنید" }]}
              >
                <InputNumber
                  min={0}
                  max={10000}
                  dir="ltr"
                  className="w-full"
                  data-testid={TEST_IDS.EXAMS.TARAZ}
                />
              </Form.Item>
            </div>

            {rows.length === 0 ? (
              <div data-testid={TEST_IDS.EXAMS.ROW_EMPTY}>
                <Empty description="برای این آزمون ردیف بودجه‌ای ثبت نشده است؛ فقط تراز ذخیره می‌شود." />
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {rows.map((row, index) => {
                  const key = rowKey(row);
                  const chapters = chaptersFor(
                    row,
                    selected.exam.grade,
                    selected.chapters,
                  );
                  return (
                    <fieldset
                      key={key}
                      className="rounded-2xl border border-hairline bg-white p-4"
                    >
                      <legend className="px-1 text-sm font-medium">
                        {labelOf(view.subjectLabels, row.subject)}
                        {row.volume
                          ? ` · جلد ${VOLUME_GRADE[row.volume] ?? row.volume}`
                          : ""}
                      </legend>

                      <div className="grid gap-3 sm:grid-cols-4">
                        <Form.Item
                          name={["rows", index, "percent"]}
                          label="درصد"
                          rules={[{ required: true, message: "درصد را وارد کنید" }]}
                        >
                          <InputNumber
                            min={0}
                            max={100}
                            dir="ltr"
                            className="w-full"
                            data-testid={TEST_IDS.EXAMS.PERCENT(key)}
                          />
                        </Form.Item>
                        <Form.Item name={["rows", index, "wrongCount"]} label="غلط">
                          <InputNumber
                            min={0}
                            dir="ltr"
                            className="w-full"
                            data-testid={TEST_IDS.EXAMS.WRONG(key)}
                          />
                        </Form.Item>
                        <Form.Item name={["rows", index, "totalCount"]} label="کل">
                          <InputNumber
                            min={0}
                            dir="ltr"
                            className="w-full"
                            data-testid={TEST_IDS.EXAMS.TOTAL(key)}
                          />
                        </Form.Item>
                        <Form.Item name={["rows", index, "blankCount"]} label="نزده">
                          <InputNumber
                            min={0}
                            dir="ltr"
                            className="w-full"
                            data-testid={TEST_IDS.EXAMS.BLANK(key)}
                          />
                        </Form.Item>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <Form.Item name={["rows", index, "timeStatus"]} label="زمان">
                          <Radio.Group
                            optionType="button"
                            options={TIME_OPTIONS}
                            data-testid={TEST_IDS.EXAMS.TIME(key)}
                          />
                        </Form.Item>
                        <Form.Item name={["rows", index, "errorType"]} label="نوع خطا">
                          <Select
                            allowClear
                            placeholder="اختیاری"
                            options={ERROR_OPTIONS}
                            data-testid={TEST_IDS.EXAMS.ERROR_TYPE(key)}
                          />
                        </Form.Item>
                      </div>

                      <Form.Item
                        name={["rows", index, "weakChapterIds"]}
                        label="فصل‌های ضعیف (حداکثر ۳)"
                        className="mb-0"
                      >
                        <Select
                          mode="multiple"
                          maxCount={3}
                          disabled={chapters.length === 0}
                          placeholder={
                            chapters.length === 0
                              ? "فصلی برای این درس ثبت نشده است"
                              : "انتخاب فصل"
                          }
                          options={chapters.map((chapter) => ({
                            value: chapter.id,
                            label: `${chapter.title} — ${chapter.grade}`,
                          }))}
                          data-testid={TEST_IDS.EXAMS.WEAK(key)}
                        />
                      </Form.Item>
                    </fieldset>
                  );
                })}
              </div>
            )}

            <div className="mt-4">
              <Form.Item name="note" label="یادداشت یک‌خطی">
                <Input.TextArea
                  rows={2}
                  maxLength={200}
                  placeholder="اختیاری"
                  data-testid={TEST_IDS.EXAMS.NOTE}
                />
              </Form.Item>
            </div>

            {props.formError ? (
              <Alert className="mb-4" type="error" showIcon message={props.formError} />
            ) : null}

            <Button
              type="primary"
              htmlType="submit"
              loading={props.pending}
              data-testid={TEST_IDS.EXAMS.SAVE}
            >
              ذخیرهٔ کارنامه
            </Button>
          </Form>
        )}
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Title level={3} className="!mb-1">
            آزمون‌ها و کارنامه
          </Title>
          <p className="m-0 text-sm text-slate-600">{pageSubtitle}</p>
        </div>
        {props.mode === "closed" ? (
          <Button onClick={props.onAdd} data-testid={TEST_IDS.EXAMS.ADD}>
            افزودن کارنامه
          </Button>
        ) : props.mobile ? null : (
          <Button
            onClick={props.onClose}
            data-testid={editing ? TEST_IDS.EXAMS.CANCEL_EDIT : TEST_IDS.EXAMS.CLOSE}
          >
            {editing ? "لغو ویرایش" : "بستن"}
          </Button>
        )}
      </div>

      {props.saved ? (
        <p
          className="text-sm text-brand-700"
          role="status"
          data-testid={TEST_IDS.EXAMS.SAVED}
        >
          کارنامه ذخیره شد.
        </p>
      ) : null}

      <ExamResultsTable
        results={props.results}
        filter={resultsFilter}
      />

      {props.mode === "closed" ? null : props.mobile ? (
        <FormSheet
          open
          onClose={props.onClose}
          title={editing ? "ویرایش کارنامه" : "ثبت کارنامه"}
          testId={TEST_IDS.EXAMS.SHEET}
        >
          {formBody}
          <div className="mt-4">
            <Button
              onClick={props.onClose}
              data-testid={editing ? TEST_IDS.EXAMS.CANCEL_EDIT : TEST_IDS.EXAMS.CLOSE}
            >
              {editing ? "لغو ویرایش" : "بستن"}
            </Button>
          </div>
        </FormSheet>
      ) : (
        formBody
      )}
    </div>
  );
}
