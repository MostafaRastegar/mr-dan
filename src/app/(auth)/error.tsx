"use client";

import { Alert, Button } from "antd";

export default function AuthError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Alert
      type="error"
      showIcon
      title="صفحه بارگذاری نشد"
      description="ارتباط با سرور برقرار نشد. یک‌بار دیگر تلاش کنید."
      data-digest={error.digest}
      action={
        <Button size="small" onClick={reset}>
          تلاش دوباره
        </Button>
      }
    />
  );
}
