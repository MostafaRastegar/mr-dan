import { Card, Skeleton } from "antd";

export default function Loading() {
  return (
    <div className="flex flex-col gap-4 md:gap-6" aria-busy="true">
      <span className="sr-only">در حال بارگذاری…</span>
      <Skeleton active title={{ width: "30%" }} paragraph={{ rows: 1 }} />
      <Card className="rounded-2xl">
        <Skeleton active title={{ width: "25%" }} paragraph={{ rows: 1 }} />
      </Card>
      <Card className="rounded-2xl">
        <Skeleton active title={{ width: "25%" }} paragraph={{ rows: 3 }} />
      </Card>
    </div>
  );
}
