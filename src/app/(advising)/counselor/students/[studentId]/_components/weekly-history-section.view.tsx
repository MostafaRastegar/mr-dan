import type { ReactNode } from "react";
import { Empty } from "antd";

import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TEST_IDS } from "@/constants/test-ids";
import type {
  SnapshotBlock,
  SnapshotWeekRow,
} from "@/modules/advising/application/student-snapshot";

interface Props {
  weeks: SnapshotBlock<SnapshotWeekRow[]>;
}

export function WeeklyHistorySectionView(props: Props): ReactNode {
  const { weeks } = props;
  if (weeks.status === "failed") {
    return (
      <div data-testid={TEST_IDS.SNAPSHOT.WEEKLY_READ_FAILED}>
        <Empty description="خواندن سابقهٔ هفتگی ممکن نشد. دوباره تلاش کنید." />
      </div>
    );
  }
  if (weeks.data.length === 0) {
    return (
      <div data-testid={TEST_IDS.SNAPSHOT.WEEKLY_EMPTY}>
        <Empty description="هنوز سابقهٔ هفتگی مطالعه ثبت نشده است." />
      </div>
    );
  }

  return (
    <div data-testid={TEST_IDS.SNAPSHOT.WEEKLY}>
      <ResponsiveTable<SnapshotWeekRow>
        testId={TEST_IDS.SNAPSHOT.WEEKLY_TABLE}
        rowKey="weekKey"
        dataSource={weeks.data}
        emptyText="هنوز سابقهٔ هفتگی مطالعه ثبت نشده است."
        pagination={false}
        columns={[
          {
            title: "هفته",
            dataIndex: "weekKey",
            key: "weekKey",
            render: (weekKey: string) => <span dir="ltr">{weekKey}</span>,
          },
          {
            title: "تست انجام‌شده",
            dataIndex: "testsDone",
            key: "testsDone",
            render: (value: number) => <span dir="ltr">{value}</span>,
          },
          {
            title: "بلوک ثبت‌شده",
            dataIndex: "loggedBlocks",
            key: "loggedBlocks",
            render: (value: number) => <span dir="ltr">{value}</span>,
          },
        ]}
      />
    </div>
  );
}
