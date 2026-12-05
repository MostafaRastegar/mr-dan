"use client";

import { Alert, Button } from "antd";

import { TEST_IDS } from "@/constants/test-ids";

export default function OnboardingError({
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
      message="ویزارد پروفایل بارگذاری نشد"
      description="ارتباط با سرور برقرار نشد. یک‌بار دیگر تلاش کنید."
      data-testid={TEST_IDS.ONBOARDING.ERROR}
      data-digest={error.digest}
      action={
        <Button size="small" onClick={reset}>
          تلاش دوباره
        </Button>
      }
    />
  );
}
