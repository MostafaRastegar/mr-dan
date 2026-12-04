import type { ReactNode } from "react";
import { Button, Card, Empty, InputNumber } from "antd";
import { IconListCheck } from "@tabler/icons-react";
import type { HomeworkItem } from "@/modules/advising/domain/models";
import { labelOf } from "@/modules/advising/domain/catalog";
import { formatDeadline, formatNumber } from "@/modules/advising/presentation/planning-format";

import { TEST_IDS } from "@/constants/test-ids";

interface HomeworkTodayViewProps {
  items: HomeworkItem[];
  homeworkMinutes: Map<string, number>;
  onSetHomeworkMinutes: (id: string, minutes: number | null) => void;
  onToggleHomework: (id: string) => void;
  labels: Record<string, string>;
}

function isValidMinutes(minutes: number | null | undefined): boolean {
  return typeof minutes === "number" && Number.isFinite(minutes) && minutes >= 1 && minutes <= 1440;
}

export function HomeworkTodayView(props: HomeworkTodayViewProps): ReactNode {
  const {
    items,
    homeworkMinutes,
    onSetHomeworkMinutes,
    onToggleHomework,
    labels,
  } = props;

  const pending = items.filter((item) => item.completedAt === null);
  const done = items.filter((item) => item.completedAt !== null);

  if (pending.length === 0 && done.length === 0) {
    return (
      <Card data-testid={TEST_IDS.DASHBOARD.CARD("homework")}>
        <h2 className="mb-3 text-lg font-semibold text-ink">تکالیف امروز و فردا</h2>
        <Empty description="هیچ تکلیفی در انتظار نیست" />
      </Card>
    );
  }

  return (
    <Card data-testid={TEST_IDS.DASHBOARD.CARD("homework")}>
      <div className="mb-4 flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700" aria-hidden="true">
          <IconListCheck size={18} stroke={1.8} />
        </span>
        <h2 className="text-lg font-semibold text-ink">تکالیف امروز و فردا</h2>
      </div>
      <ul className="flex flex-col gap-2">
        {pending.map((item) => {
          const minutes = homeworkMinutes.get(item.id);
          return (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline p-3"
            >
              <span className="text-sm">
                {item.title} {item.subject ? `— ${labelOf(labels, item.subject)}` : ""}
              </span>
              <span className="text-xs text-slate-500" dir="ltr">
                {formatDeadline(item.deadline)}
              </span>
              <div className="flex items-center gap-2">
                <InputNumber
                  min={1}
                  max={1440}
                  value={minutes ?? null}
                  onChange={(v) => onSetHomeworkMinutes(item.id, v ?? null)}
                  data-testid={TEST_IDS.DASHBOARD.HOMEWORK_MINUTES(item.id)}
                  aria-label="مدت مطالعه (دقیقه)"
                  className="w-24"
                />
                <Button
                  size="small"
                  disabled={!isValidMinutes(minutes)}
                  onClick={() => onToggleHomework(item.id)}
                  data-testid={TEST_IDS.DASHBOARD.HOMEWORK_TOGGLE(item.id)}
                >
                  انجام شد
                </Button>
              </div>
            </li>
          );
        })}
        {done.map((item) => {
          const minutes = item.spentMinutes ?? 0;
          return (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-100 bg-brand-50 p-3"
            >
              <span className="text-sm text-slate-600 line-through">{item.title}</span>
              <span className="text-xs font-medium text-brand-700">
                انجام شده — {formatNumber(minutes)} دقیقه
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
