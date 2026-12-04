import type { ReactNode } from "react";
import { Card } from "antd";
import Title from "antd/es/typography/Title";
import Text from "antd/es/typography/Text";

import type { DayBudget } from "@/modules/advising/application/free-time";
import { durationMessage } from "@/modules/advising/domain/free-time";
import { formatClock } from "@/modules/advising/presentation/planning-format";
import { TEST_IDS } from "@/constants/test-ids";

interface BudgetDayViewProps {
  day: DayBudget;
  datePicker: ReactNode;
  freeTimeForm: ReactNode;
  planForm: ReactNode;
  planList: ReactNode;
}

export function BudgetDayView(props: BudgetDayViewProps): ReactNode {
  const { day, datePicker, freeTimeForm, planForm, planList } = props;
  const capacity = day.freeMinutes ?? 0;
  // Fixed timeZone keeps server/client render identical; calendar matches
  // formatDeadline and the DatePicker (gregory).
  const dayTitle = new Intl.DateTimeFormat("fa-IR", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    calendar: "gregory",
    timeZone: "Asia/Tehran",
  }).format(new Date(`${day.dayKey}T00:00:00`));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Title level={3} className="!mb-1">
            وقت آزاد
          </Title>
          <p className="text-sm text-slate-600">
            ظرفیت روزانه و برنامه‌ریزی زمان تکالیف.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {datePicker}
          <span className="text-sm text-slate-600">{dayTitle}</span>
        </div>
      </div>

      <div data-testid={TEST_IDS.BUDGET.DAY}>
        <Card className="rounded-2xl">
          <Title level={5} className="!mb-3">
            ظرفیت این روز
          </Title>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-hairline bg-cream/60 p-3">
              <p className="text-sm text-slate-500">وقت آزاد</p>
              <p className="text-lg font-bold text-ink">
                {day.freeMinutes === null
                  ? "ثبت نشده"
                  : formatClock(day.freeMinutes)}
              </p>
            </div>
            <div className="rounded-xl border border-hairline bg-cream/60 p-3">
              <p className="text-sm text-slate-500">مصرف‌شده</p>
              <p
                className="text-lg font-bold text-ink"
                data-testid={TEST_IDS.BUDGET.USED}
              >
                {durationMessage(day.usedMinutes, capacity)}
              </p>
            </div>
            <div className="rounded-xl border border-hairline bg-cream/60 p-3">
              <p className="text-sm text-slate-500">باقی‌مانده</p>
              <p className="text-lg font-bold text-ink">
                {formatClock(day.remainingMinutes)}
              </p>
            </div>
          </div>

          {day.freeMinutes === null ? (
            <p className="mt-3 text-sm text-slate-600">
              پیشنهاد این روز: {formatClock(day.suggestedMinutes)}
            </p>
          ) : null}
        </Card>
      </div>

      {freeTimeForm}

      <div className="grid gap-4 lg:grid-cols-2">
        {planForm}
        <Card
          className="rounded-2xl"
          title={<Text strong>برنامهٔ این روز</Text>}
        >
          {planList}
        </Card>
      </div>
    </div>
  );
}
