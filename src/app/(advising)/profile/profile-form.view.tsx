import type { ReactNode } from "react";
import { Alert, Button, Card, Form, Input, Select, type FormInstance } from "antd";
import Title from "antd/es/typography/Title";
import type { ActionState } from "@/utils/app-error";
import type { FormValues } from "@/utils/use-form-action";
import {
  GOAL_LABELS,
  GOAL_TYPES,
  type ProfileView,
} from "@/modules/advising/domain/models";

import { TEST_IDS } from "@/constants/test-ids";
import type { StudyProfileView } from "@/modules/advising/application/study-profile";
import { StudyProfileForm } from "./_components/study-profile-form.vm";
import { OnboardingNag } from "@/components/advising/onboarding-nag.view";

interface ProfileFormViewProps {
  form: FormInstance;
  state: ActionState<unknown> | null;
  submit: (values: FormValues) => void;
  pending: boolean;
  formError: string | null;
  isStudent: boolean;
  initialValues: {
    fullName: string;
    email?: string;
    grade?: string;
    fieldOfStudy?: string;
    goalType?: string;
    schoolName?: string;
    sleepTime?: string;
    wakeTime?: string;
  };
  profile: ProfileView;
  studyProfile: StudyProfileView;
  fieldOptions: string[];
  gradeOptions: string[];
  onboarding: { doneCount: number } | null;
}

export function ProfileFormView(props: ProfileFormViewProps): ReactNode {
  const {
    form,
    state,
    submit,
    pending,
    formError,
    isStudent,
    initialValues,
    profile,
    studyProfile,
    fieldOptions,
    gradeOptions,
  } = props;

  return (
    <div className="flex flex-col gap-6">
      {props.onboarding ? (
        <OnboardingNag doneCount={props.onboarding.doneCount} />
      ) : null}
      <div>
        <Title level={3} className="!mb-1">
          پروفایل
        </Title>
        <p className="text-sm text-slate-600">مشخصات حساب، تحصیلی و کلاس‌های تکمیلی.</p>
        <p className="text-sm text-slate-500" dir="ltr">
          {profile.username}
        </p>
      </div>

      {profile.role === "student" ? (
        <Card className="rounded-2xl">
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">گروه</dt>
              <dd className="text-ink">{profile.groupName ?? "بدون گروه"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">مشاور</dt>
              <dd className="text-ink">{profile.counselorName ?? "تعیین نشده"}</dd>
            </div>
          </dl>
        </Card>
      ) : (
        <p className="text-sm text-slate-600">نقش شما: مشاور</p>
      )}

      <Card className="rounded-2xl">
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={submit}
          data-testid={TEST_IDS.PROFILE.FORM}
          initialValues={initialValues as Record<string, unknown>}
        >
          <Form.Item
            name="fullName"
            label="نام و نام خانوادگی"
            rules={[{ required: true, message: "نام و نام خانوادگی را وارد کنید" }]}
          >
            <Input
              autoComplete="name"
              data-testid={TEST_IDS.FORM.INPUT("fullName")}
            />
          </Form.Item>

          <Form.Item name="email" label="ایمیل (اختیاری)">
            <Input
              type="email"
              dir="ltr"
              autoComplete="email"
              data-testid={TEST_IDS.FORM.INPUT("email")}
            />
          </Form.Item>

          {/* Kept mounted for counselors so the action never receives undefined. */}
          <div hidden={!isStudent}>
            <>
              <Form.Item name="grade" label="پایهٔ تحصیلی">
                <Select
                  allowClear
                  placeholder="انتخاب نشده"
                  options={gradeOptions.map((grade) => ({ value: grade, label: grade }))}
                  data-testid={TEST_IDS.FORM.SELECT("grade")}
                />
              </Form.Item>

              <Form.Item name="fieldOfStudy" label="رشتهٔ تحصیلی">
                <Select
                  allowClear
                  placeholder="انتخاب نشده"
                  options={fieldOptions.map((field) => ({ value: field, label: field }))}
                  data-testid={TEST_IDS.FORM.SELECT("fieldOfStudy")}
                />
              </Form.Item>

              <Form.Item
                name="goalType"
                label="هدف تحصیلی"
                extra="برای ثبت نمرات ترمیم، «ترمیم» یا «کنکور و ترمیم» را انتخاب کنید."
              >
                <Select
                  allowClear
                  placeholder="انتخاب نشده"
                  options={GOAL_TYPES.map((value) => ({
                    value,
                    label: GOAL_LABELS[value],
                  }))}
                  data-testid={TEST_IDS.FORM.SELECT("goalType")}
                />
              </Form.Item>

              <Form.Item name="schoolName" label="نام مدرسه">
                <Input data-testid={TEST_IDS.FORM.INPUT("schoolName")} />
              </Form.Item>

              <Form.Item
                name="sleepTime"
                label="ساعت خواب"
                extra="فرمت HH:mm"
              >
                <Input
                  type="time"
                  dir="ltr"
                  data-testid={TEST_IDS.FORM.INPUT("sleepTime")}
                />
              </Form.Item>

              <Form.Item
                name="wakeTime"
                label="ساعت بیداری"
                extra="فرمت HH:mm"
              >
                <Input
                  type="time"
                  dir="ltr"
                  data-testid={TEST_IDS.FORM.INPUT("wakeTime")}
                />
              </Form.Item>
            </>
          </div>

          <fieldset className="mb-4 flex flex-col gap-3 rounded-xl border border-hairline p-4">
            <legend className="px-1 text-sm text-slate-700">
              تغییر رمز عبور (اختیاری)
            </legend>

            <Form.Item name="currentPassword" label="رمز عبور فعلی" className="mb-0">
              <Input.Password
                autoComplete="current-password"
                dir="ltr"
                data-testid={TEST_IDS.FORM.INPUT("currentPassword")}
              />
            </Form.Item>

            <Form.Item name="newPassword" label="رمز عبور جدید" className="mb-0">
              <Input.Password
                autoComplete="new-password"
                dir="ltr"
                data-testid={TEST_IDS.FORM.INPUT("newPassword")}
              />
            </Form.Item>
          </fieldset>

          {(state?.ok) ? (
            <p className="mb-4 text-sm text-brand-700" role="status" data-testid={TEST_IDS.PROFILE.SAVED}>
              ذخیره شد.
            </p>
          ) : null}

          {formError ? (
            <Alert type="error" showIcon className="mb-4" message={formError} />
          ) : null}

          <Form.Item className="mb-0">
            <Button
              type="primary"
              htmlType="submit"
              loading={pending}
              data-testid={TEST_IDS.FORM.SUBMIT("profile")}
            >
              ذخیرهٔ پروفایل
            </Button>
          </Form.Item>
        </Form>
      </Card>

      {isStudent ? <StudyProfileForm data={studyProfile} /> : null}
    </div>
  );
}
