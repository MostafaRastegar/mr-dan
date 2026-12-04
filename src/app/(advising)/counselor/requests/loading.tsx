import { Card, Skeleton } from "antd";

export default function ReviewRequestsLoading() {
  return (
    <div className="flex flex-col gap-4 md:gap-6" aria-busy="true">
      <span className="sr-only">در حال بارگذاری درخواست‌های بازبینی…</span>
      <Skeleton active title={{ width: "35%" }} paragraph={{ rows: 1 }} />
      <Card className="rounded-2xl">
        <Skeleton active title={{ width: "30%" }} paragraph={{ rows: 5 }} />
      </Card>
    </div>
  );
}
