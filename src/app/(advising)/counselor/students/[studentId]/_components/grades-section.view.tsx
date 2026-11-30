import type { ReactNode } from "react";
import { Empty } from "antd";

import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TEST_IDS } from "@/constants/test-ids";
import { labelOf } from "@/modules/advising/domain/catalog";
import { gradesEnabled, type SchoolGradeRow } from "@/modules/advising/domain/models";
import type {
  SnapshotBlock,
  SnapshotTermGrades,
} from "@/modules/advising/application/student-snapshot";

interface Props {
  grades: SnapshotBlock<SnapshotTermGrades[]>;
  goalType: string | null;
  labels: Record<string, string>;
}

export function GradesSectionView(props: Props): ReactNode {
  const { grades, goalType, labels } = props;
  if (grades.status === "failed") {
    return (
      <div data-testid={TEST_IDS.SNAPSHOT.GRADES_READ_FAILED}>
        <Empty description="خواندن نمرات ترمیم ممکن نشد. دوباره تلاش کنید." />
      </div>
    );
  }
  if (grades.data.length === 0) {
    return gradesEnabled(goalType) ? (
      <div data-testid={TEST_IDS.SNAPSHOT.GRADES_EMPTY}>
        <Empty description="هنوز نمرهٔ ترمیمی ثبت نشده است." />
      </div>
    ) : (
      <div data-testid={TEST_IDS.SNAPSHOT.GRADES_NOT_ENABLED}>
        <Empty description="این دانش‌آموز هدف ترمیم ندارد؛ نمرهٔ ترمیمی ثبت نشده است." />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4" data-testid={TEST_IDS.SNAPSHOT.GRADES}>
      {grades.data.map((term) => (
        <div key={term.term} data-testid={TEST_IDS.SNAPSHOT.GRADES_TERM(term.term)}>
          <h3 className="mb-2 text-sm font-semibold text-slate-700">{term.term}</h3>
          <ResponsiveTable<SchoolGradeRow>
            rowKey="id"
            dataSource={term.rows}
            emptyText="برای این نوبت نمره‌ای ثبت نشده است."
            pagination={false}
            columns={[
              {
                title: "درس",
                dataIndex: "subject",
                key: "subject",
                render: (subject: string) => labelOf(labels, subject),
              },
              {
                title: "نمره",
                key: "score",
                render: (_: unknown, row: SchoolGradeRow) => (
                  <span dir="ltr">
                    {row.score} / {row.maxScore}
                  </span>
                ),
              },
            ]}
          />
        </div>
      ))}
    </div>
  );
}
