import { Card, Skeleton } from "antd";

export default function OnboardingLoading() {
  return (
    <Card className="rounded-2xl" aria-busy="true">
      <span className="sr-only">در حال بارگذاری ویزارد پروفایل…</span>
      <Skeleton active title={{ width: "40%" }} paragraph={{ rows: 5 }} />
    </Card>
  );
}
