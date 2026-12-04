"use client";

import { Alert, Button } from "antd";

export default function HomeworkError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <Alert
      type="error"
      showIcon
      message="تکالیف بارگذاری نشد"
      description={`ارتباط با سرور برقرار نشد. یک‌بار دیگر تلاش کنید. ${error.message}`}
      action={
        <Button size="small" onClick={reset}>
          تلاش دوباره
        </Button>
      }
    />
  );
}
