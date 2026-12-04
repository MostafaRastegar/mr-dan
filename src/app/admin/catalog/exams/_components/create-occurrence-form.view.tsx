import type { ReactNode } from "react";
import {
  Alert,
  Button,
  Form,
  Input,
  Select,
  type FormInstance,
} from "antd";
import Title from "antd/es/typography/Title";
import Link from "next/link";

import { TEST_IDS } from "@/constants/test-ids";
import type { ExamFormOptions } from "@/modules/advising/domain/models";
import type { ActionState } from "@/utils/app-error";

import type { OccurrenceFormValues } from "./create-occurrence-form.vm";

type SelectOption = { value: string; label: string };

function toOptions(values: readonly string[]): SelectOption[] {
  return values.map((value) => ({ value, label: value }));
}

/** Catalog-fed select; an empty catalog is a visible requirement, not a blank. */
function missingCatalogs(options: ExamFormOptions | null): ReactNode {
  if (!options) {
    return (
      <Alert
        type="error"
        showIcon
        role="alert"
        message="خواندن کاتالوگ‌های پایه، رشته و منتشرکننده ممکن نشد."
      />
    );
  }

  const missing: { label: string; href: string }[] = [];
  if (options.publishers.length === 0) {
    missing.push({ label: "منتشرکننده (کاتالوگ آزمون‌ها)", href: "/admin/catalog/exams" });
  }
  if (options.grades.length === 0) {
    missing.push({ label: "پایه", href: "/admin/catalog/grades" });
  }
  if (options.fields.length === 0) {
    missing.push({ label: "رشته", href: "/admin/catalog/fields" });
  }
  if (missing.length === 0) return null;

  return (
    <Alert
      type="warning"
      showIcon
      role="status"
      message="ابتدا این کاتالوگ‌ها را کامل کنید"
      description={
        <ul className="list-inside list-disc">
          {missing.map((row) => (
            <li key={row.href}>
              <Link className="text-brand-700 underline" href={row.href}>
                {row.label}
              </Link>
            </li>
          ))}
        </ul>
      }
    />
  );
}

export function CreateOccurrenceFormView(props: {
  form: FormInstance;
  options: ExamFormOptions | null;
  state: ActionState<{ examId: string }> | null;
  pending: boolean;
  formError: string | null;
  onSubmit: (values: OccurrenceFormValues) => void;
}): ReactNode {
  const empty = missingCatalogs(props.options);
  const ready = props.options !== null && empty === null;

  return (
    <section
      className="mb-6 space-y-3 rounded-2xl border border-hairline bg-white p-4 md:p-6"
      data-testid={TEST_IDS.EXAM_ADMIN.CREATE_FORM}
    >
      <header className="space-y-1">
        <Title level={4} className="!mb-0">
          ایجاد آزمون دارای بودجه
        </Title>
        <p className="m-0 text-xs text-slate-500">
          پس از ثبت، صفحهٔ ویرایش بودجه و ضریب همین آزمون باز می‌شود.
        </p>
      </header>

      {props.formError ? (
        <Alert
          className="mb-4"
          type="error"
          showIcon
          message={props.formError}
          role="alert"
        />
      ) : null}

      {empty ?? (
        <Form
          form={props.form}
          layout="vertical"
          onFinish={(values: OccurrenceFormValues) => props.onSubmit(values)}
          disabled={props.pending || !ready}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Form.Item
              name="publisher"
              label="منتشرکننده"
              rules={[{ required: true, message: "منتشرکننده را انتخاب کنید" }]}
            >
              <Select
                showSearch
                placeholder="انتخاب منتشرکننده"
                options={toOptions(props.options?.publishers ?? [])}
              />
            </Form.Item>
            <Form.Item
              name="label"
              label="عنوان آزمون"
              rules={[{ required: true, message: "عنوان آزمون را وارد کنید" }]}
            >
              <Input placeholder="قلمچی ۱۲ تجربی — ۳ مهر ۱۴۰۵" />
            </Form.Item>
            <Form.Item
              name="grade"
              label="پایه"
              rules={[{ required: true, message: "پایه را انتخاب کنید" }]}
            >
              <Select
                placeholder="انتخاب پایه"
                options={toOptions(props.options?.grades ?? [])}
              />
            </Form.Item>
            <Form.Item
              name="field"
              label="رشته"
              rules={[{ required: true, message: "رشته را انتخاب کنید" }]}
            >
              <Select
                placeholder="انتخاب رشته"
                options={toOptions(props.options?.fields ?? [])}
              />
            </Form.Item>
            <Form.Item
              name="examDate"
              label="تاریخ آزمون"
              rules={[{ required: true, message: "تاریخ آزمون را وارد کنید" }]}
            >
              <Input type="date" dir="ltr" />
            </Form.Item>
            <Form.Item name="volume" label="جلد (اختیاری)">
              <Select
                allowClear
                placeholder="بدون جلد"
                options={[
                  { value: 1, label: "۱" },
                  { value: 2, label: "۲" },
                  { value: 3, label: "۳" },
                ]}
              />
            </Form.Item>
          </div>

          <Button
            type="primary"
            htmlType="submit"
            loading={props.pending}
            disabled={!ready}
            data-testid={TEST_IDS.EXAM_ADMIN.CREATE_SUBMIT}
          >
            ثبت آزمون
          </Button>
        </Form>
      )}
    </section>
  );
}
