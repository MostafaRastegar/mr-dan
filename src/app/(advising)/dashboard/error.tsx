"use client";

import { Alert, Button } from "antd";
import { TEST_IDS } from "@/constants/test-ids";

export default function DashboardError({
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
      message="داشبورد بارگذاری نشد"
      description="ارتباط با سرور برقرار نشد. یک‌بار دیگر تلاش کنید."
      data-testid={TEST_IDS.DASHBOARD.DEMO_ERROR}
      data-digest={error.digest}
      action={
        <Button size="small" onClick={reset}>
          تلاش دوباره
        </Button>
      }
    />
  );
}
