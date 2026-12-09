"use client";

import { Alert, Button } from "antd";

export default function AdminSupportError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <Alert
      type="error"
      showIcon
      message="تیکت‌های پشتیبانی بارگذاری نشد"
      description="ارتباط با سرور برقرار نشد. یک‌بار دیگر تلاش کنید."
      action={
        <Button size="small" onClick={reset}>
          تلاش دوباره
        </Button>
      }
    />
  );
}
