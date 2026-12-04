import { Card, Skeleton } from "antd";

export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-4 md:gap-6" aria-busy="true">
      <span className="sr-only">در حال بارگذاری داشبورد…</span>
      <Card className="bg-brand-50">
        <Skeleton active title={{ width: "40%" }} paragraph={{ rows: 1 }} />
      </Card>
      <Card>
        <Skeleton active title={{ width: "30%" }} paragraph={{ rows: 3 }} />
      </Card>
      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        <Card>
          <Skeleton active title={{ width: "35%" }} paragraph={{ rows: 3 }} />
        </Card>
        <Card>
          <Skeleton active title={{ width: "35%" }} paragraph={{ rows: 2 }} />
        </Card>
      </div>
    </div>
  );
}
