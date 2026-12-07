import type { ReactNode } from "react";
import {
  Alert,
  Button,
  Form,
  InputNumber,
  Select,
  Switch,
  type FormInstance,
} from "antd";

import { TEST_IDS } from "@/constants/test-ids";
import type { ActionState } from "@/utils/app-error";
import type { FormValues } from "@/utils/use-form-action";

interface StudyStepViewProps {
  form: FormInstance;
  state: ActionState<unknown> | null;
  submit: (values: FormValues) => void;
  pending: boolean;
  formError: string | null;
  initialValues: Record<string, unknown>;
  needOptions: { id: string; label: string }[];
  examOptions: { id: string; label: string }[];
}

export function StudyStepView(props: StudyStepViewProps): ReactNode {
  const { form, state, submit, pending, formError, initialValues, needOptions, examOptions } = props;

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      onFinish={submit}
      initialValues={initialValues}
      data-testid={TEST_IDS.ONBOARDING.STEP("study")}
    >
      <div className="grid gap-4 sm:grid-cols-2 mb-6">
        <Form.Item name="schoolMode" label="حالت مدرسه">
          <Select allowClear data-testid={TEST_IDS.PROFILE.SCHOOL_MODE}>
            <Select.Option value="in_person">حضوری</Select.Option>
            <Select.Option value="virtual">مجازی</Select.Option>
          </Select>
        </Form.Item>

        <Form.Item name="needId" label="نیاز">
          <Select allowClear data-testid={TEST_IDS.PROFILE.NEED}>
            {needOptions.map((n) => (
              <Select.Option key={n.id} value={n.id}>
                {n.label}
              </Select.Option>
            ))}
          </Select>
        </Form.Item>
      </div>

      <Form.Item
        name="takesMockExams"
        label="در آزمون آزمایشی شرکت می‌کنم"
        valuePropName="checked"
      >
        <Switch
          checkedChildren="بله"
          unCheckedChildren="خیر"
          data-testid={TEST_IDS.PROFILE.MOCK_EXAMS}
        />
      </Form.Item>

      <Form.Item
        noStyle
        shouldUpdate={(prev, next) =>
          prev.takesMockExams !== next.takesMockExams
        }
      >
        {({ getFieldValue }) =>
          getFieldValue("takesMockExams") ? (
            <div className="mb-6 grid gap-4 sm:grid-cols-2">
              <Form.Item name="examId" label="آزمون">
                <Select allowClear data-testid={TEST_IDS.PROFILE.EXAM}>
                  {examOptions.map((exam) => (
                    <Select.Option key={exam.id} value={exam.id}>
                      {exam.label}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item name="taraz" label="تراز">
                <InputNumber
                  min={0}
                  max={10000}
                  dir="ltr"
                  data-testid={TEST_IDS.PROFILE.TARAZ}
                  className="w-full"
                />
              </Form.Item>
            </div>
          ) : null
        }
      </Form.Item>

      <fieldset className="mb-6 flex flex-col gap-3 rounded-lg border border-hairline p-4">
        <legend className="px-1 text-sm text-slate-700">
          ساعتهای اشغال هفته (غیر-مدرسه)
        </legend>
        <p className="text-xs text-slate-500">ساعة روز، شنبه تا جمعه</p>
        <div className="grid gap-2 md:grid-cols-7">
          <div className="flex flex-col items-center gap-1">
            <label className="text-xs text-slate-500">شنبه</label>
            <Form.Item name="otherOccupied0" className="w-full">
              <InputNumber min={0} max={24} step={0.25} dir="ltr" className="w-[5rem]" placeholder="۰" data-testid={`${TEST_IDS.PROFILE.OCCUPIED_HOURS}-0`} />
            </Form.Item>
          </div>
          <div className="flex flex-col items-center gap-1">
            <label className="text-xs text-slate-500">یکشنبه</label>
            <Form.Item name="otherOccupied1" className="w-full">
              <InputNumber min={0} max={24} step={0.25} dir="ltr" className="w-[5rem]" placeholder="۰" data-testid={`${TEST_IDS.PROFILE.OCCUPIED_HOURS}-1`} />
            </Form.Item>
          </div>
          <div className="flex flex-col items-center gap-1">
            <label className="text-xs text-slate-500">دوشنبه</label>
            <Form.Item name="otherOccupied2" className="w-full">
              <InputNumber min={0} max={24} step={0.25} dir="ltr" className="w-[5rem]" placeholder="۰" data-testid={`${TEST_IDS.PROFILE.OCCUPIED_HOURS}-2`} />
            </Form.Item>
          </div>
          <div className="flex flex-col items-center gap-1">
            <label className="text-xs text-slate-500">سهشنبه</label>
            <Form.Item name="otherOccupied3" className="w-full">
              <InputNumber min={0} max={24} step={0.25} dir="ltr" className="w-[5rem]" placeholder="۰" data-testid={`${TEST_IDS.PROFILE.OCCUPIED_HOURS}-3`} />
            </Form.Item>
          </div>
          <div className="flex flex-col items-center gap-1">
            <label className="text-xs text-slate-500">چهارشنبه</label>
            <Form.Item name="otherOccupied4" className="w-full">
              <InputNumber min={0} max={24} step={0.25} dir="ltr" className="w-[5rem]" placeholder="۰" data-testid={`${TEST_IDS.PROFILE.OCCUPIED_HOURS}-4`} />
            </Form.Item>
          </div>
          <div className="flex flex-col items-center gap-1">
            <label className="text-xs text-slate-500">پنجشنبه</label>
            <Form.Item name="otherOccupied5" className="w-full">
              <InputNumber min={0} max={24} step={0.25} dir="ltr" className="w-[5rem]" placeholder="۰" data-testid={`${TEST_IDS.PROFILE.OCCUPIED_HOURS}-5`} />
            </Form.Item>
          </div>
          <div className="flex flex-col items-center gap-1">
            <label className="text-xs text-slate-500">جمعه</label>
            <Form.Item name="otherOccupied6" className="w-full">
              <InputNumber min={0} max={24} step={0.25} dir="ltr" className="w-[5rem]" placeholder="۰" data-testid={`${TEST_IDS.PROFILE.OCCUPIED_HOURS}-6`} />
            </Form.Item>
          </div>
        </div>
      </fieldset>

      <Form.Item
        name="homeworkAverageHours"
        label="میانگین روزانه تکلیف مدرسه (ساعت)"
      >
        <InputNumber
          min={0}
          max={24}
          step={0.25}
          dir="ltr"
          data-testid={TEST_IDS.PROFILE.HOMEWORK_AVG}
          className="w-[5rem]"
          placeholder="۰"
        />
      </Form.Item>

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
        data-testid={TEST_IDS.ONBOARDING.SUBMIT("study")}
      >
        ذخیره و ادامه
      </Button>
    </Form>
  );
}
