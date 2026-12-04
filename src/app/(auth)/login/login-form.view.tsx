import type { ReactNode } from "react";
import { Alert, Button, Form, Input, type FormInstance } from "antd";
import Title from "antd/es/typography/Title";
import Link from "next/link";

import { TEST_IDS } from "@/constants/test-ids";

interface LoginFormViewProps {
  form: FormInstance;
  submit: (values: Record<string, unknown>) => void;
  pending: boolean;
  formError: string | null;
}

export function LoginFormView(props: LoginFormViewProps): ReactNode {
  const { form, submit, pending, formError } = props;

  return (
    <>
      <Title level={3} className="!mb-1">
        ورود به mr-dan
      </Title>
      <p className="mb-6 text-sm text-slate-600">
        حساب خودت را وارد کن و برنامهٔ امروزت را ببین.
      </p>

      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={submit}
        data-testid={TEST_IDS.AUTH.LOGIN_FORM}
      >
        <Form.Item
          name="username"
          label="نام کاربری"
          rules={[{ required: true, message: "نام کاربری را وارد کنید" }]}
        >
          <Input
            autoComplete="username"
            dir="ltr"
            spellCheck={false}
            data-testid={TEST_IDS.FORM.INPUT("username")}
          />
        </Form.Item>

        <Form.Item
          name="password"
          label="رمز عبور"
          rules={[{ required: true, message: "رمز عبور را وارد کنید" }]}
        >
          <Input.Password
            autoComplete="current-password"
            dir="ltr"
            data-testid={TEST_IDS.FORM.INPUT("password")}
          />
        </Form.Item>

        {formError ? (
          <Alert
            type="error"
            showIcon
            role="alert"
            title={formError}
            className="mb-4"
          />
        ) : null}

        <Form.Item className="mb-2">
          <Button
            type="primary"
            htmlType="submit"
            loading={pending}
            block
            data-testid={TEST_IDS.FORM.SUBMIT("login")}
          >
            ورود
          </Button>
        </Form.Item>

        <p className="text-center text-sm text-slate-600">
          حساب ندارید؟{" "}
          <Link
            href="/register"
            className="font-medium text-brand-700 underline decoration-brand-200 underline-offset-4 hover:text-brand-800"
            data-testid={TEST_IDS.AUTH.REGISTER_LINK}
          >
            ثبت‌نام
          </Link>
        </p>
      </Form>

      <Link
        href="/"
        className="mt-4 block text-center text-sm text-slate-600 underline-offset-4 hover:text-brand-700 hover:underline"
      >
        بازگشت به صفحهٔ اصلی
      </Link>
    </>
  );
}
