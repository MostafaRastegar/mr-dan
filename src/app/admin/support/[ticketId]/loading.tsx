import { Card, Skeleton } from "antd";

export default function AdminTicketLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <span className="sr-only">در حال بارگذاری تیکت…</span>
      <Card className="rounded-2xl">
        <Skeleton active title={{ width: "40%" }} paragraph={{ rows: 6 }} />
      </Card>
    </div>
  );
}
