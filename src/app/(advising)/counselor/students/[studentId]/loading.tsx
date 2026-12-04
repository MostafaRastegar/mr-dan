import { Card, Skeleton } from "antd";

export default function CounselorStudentLoading() {
  return (
    <div className="flex flex-col gap-4 md:gap-6" aria-busy="true">
      <span className="sr-only">در حال بارگذاری برنامهٔ دانش‌آموز…</span>
      <Skeleton active title={{ width: "40%" }} paragraph={{ rows: 1 }} />
      {[0, 1, 2, 3].map((key) => (
        <Card key={key} className="rounded-2xl">
          <Skeleton active title={{ width: "30%" }} paragraph={{ rows: 3 }} />
        </Card>
      ))}
    </div>
  );
}
