import { Skeleton } from "antd";

export default function AuthLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <span className="sr-only">در حال بارگذاری…</span>
      <Skeleton active title={{ width: "55%" }} paragraph={{ rows: 1 }} />
      <Skeleton active title={false} paragraph={{ rows: 3 }} />
    </div>
  );
}
