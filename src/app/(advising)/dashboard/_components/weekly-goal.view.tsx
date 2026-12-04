import { useState, type ReactNode } from "react";
import { Button, Card, Empty, InputNumber, Progress } from "antd";
import { IconTargetArrow } from "@tabler/icons-react";
import type { DashboardGoal } from "@/modules/advising/application/dashboard";
import { labelOf } from "@/modules/advising/domain/catalog";
import { formatNumber } from "@/modules/advising/presentation/planning-format";
import { TEST_IDS } from "@/constants/test-ids";

interface WeeklyGoalViewProps {
  goal: DashboardGoal | null;
  testsDone: number;
  studiedMinutes: number;
  needLabel: string;
  labels: Record<string, string>;
  onSaveTests: (subject: string, count: number) => void;
}

function percentOf(value: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(100, Math.round((value / target) * 100));
}

function SubjectTestsRow({
  subject,
  count,
  target,
  label,
  onSave,
}: {
  subject: string;
  count: number;
  target: number;
  label: string;
  onSave: (subject: string, count: number) => void;
}): ReactNode {
  const [value, setValue] = useState<number | null>(count);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline p-2">
      <span className="min-w-0 text-sm">
        {label}
        <span className="mr-1 text-xs text-slate-500">
          ({formatNumber(count)} / {formatNumber(target)})
        </span>
      </span>
      <span className="flex items-center gap-1">
        <InputNumber
          size="small"
          min={0}
          max={2000}
          value={value}
          onChange={setValue}
          className="w-16"
          aria-label={`تعداد تست ${label}`}
          data-testid={TEST_IDS.DASHBOARD.GOAL_TESTS_INPUT(subject)}
        />
        <Button
          size="small"
          onClick={() => onSave(subject, value ?? 0)}
          data-testid={TEST_IDS.DASHBOARD.GOAL_SAVE_TESTS(subject)}
        >
          ثبت
        </Button>
      </span>
    </li>
  );
}

export function WeeklyGoalView(props: WeeklyGoalViewProps): ReactNode {
  const { goal, testsDone, studiedMinutes, needLabel, labels, onSaveTests } =
    props;

  const studyPercent = goal ? percentOf(studiedMinutes, goal.studyMinutesTarget) : 0;
  const testsPercent = goal ? percentOf(testsDone, goal.testsTarget) : 0;

  return (
    <Card data-testid={TEST_IDS.DASHBOARD.CARD("goal")}>
      <div className="mb-4 flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700" aria-hidden="true">
          <IconTargetArrow size={18} stroke={1.8} />
        </span>
        <h2 className="text-lg font-semibold text-ink">هدف هفته</h2>
      </div>

      {!goal ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={needLabel} />
      ) : (
        <>
          <div className="mb-4">
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-slate-500">ساعت مطالعه</span>
              <span className="text-ink">
                {formatNumber(studiedMinutes)} / {formatNumber(goal.studyMinutesTarget)} دقیقه
              </span>
            </div>
            <Progress
              percent={studyPercent}
              data-testid={TEST_IDS.DASHBOARD.GOAL_STUDY_BAR}
            />
          </div>

          <div className="mb-4">
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-slate-500">تست‌ها</span>
              <span className="text-ink">
                {formatNumber(testsDone)} / {formatNumber(goal.testsTarget)}
              </span>
            </div>
            <Progress
              percent={testsPercent}
              data-testid={TEST_IDS.DASHBOARD.GOAL_TESTS_BAR}
            />
          </div>

          <p className="mb-2 text-xs text-slate-500">
            {needLabel} — فقط درس‌های برنامهٔ مشاور.
          </p>

          <ul className="flex flex-col gap-2">
            {goal.subjects.map((subject) => (
              <SubjectTestsRow
                key={`${subject}-${goal.testsBySubject[subject] ?? 0}`}
                subject={subject}
                count={goal.testsBySubject[subject] ?? 0}
                target={goal.testsTargetBySubject[subject] ?? 0}
                label={labelOf(labels, subject)}
                onSave={onSaveTests}
              />
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
