import { Card, Skeleton } from "antd";

export default function ApiDocsLoading() {
  return (
    <div
      dir="ltr"
      className="min-h-dvh bg-cream px-4 py-6 text-left md:px-6 md:py-8"
      aria-busy="true"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-4 md:gap-6">
        <span className="sr-only">Loading API reference…</span>
        <Skeleton active title={{ width: "25%" }} paragraph={{ rows: 1 }} />
        <Card className="rounded-2xl">
          <Skeleton active title={false} paragraph={{ rows: 10 }} />
        </Card>
      </div>
    </div>
  );
}
