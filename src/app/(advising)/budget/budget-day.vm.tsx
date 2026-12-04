"use client";

import { DatePicker } from "antd";
import { useRouter } from "next/navigation";

import type { DayBudget } from "@/modules/advising/application/free-time";
import { dateToDayKey } from "@/modules/advising/presentation/time-value";
import { TEST_IDS } from "@/constants/test-ids";

import { PlanList } from "./_components/plan-list.vm";
import { FreeTimeForm } from "./_components/free-time-form.vm";
import { PlanForm } from "./_components/plan-form.vm";

import { BudgetDayView } from "./budget-day.view";

interface BudgetDayVMProps {
  day: DayBudget;
  canWrite: boolean;
}

export function BudgetDayWrapper({ day, canWrite }: BudgetDayVMProps) {
  const router = useRouter();

  // The picker cannot be seeded with a stored date (no `dayjs` import), so the
  // current day is rendered as text and a pick only navigates.
  const pickDate = (value: unknown) => {
    const dayKey = dateToDayKey(value);
    if (dayKey) router.push(`/budget?date=${dayKey}`);
  };

  return (
    <BudgetDayView
      day={day}
      datePicker={
        <div className="space-y-1.5">
          <label htmlFor="budget-day-picker" className="text-sm font-medium">
            روز
          </label>
          <DatePicker
            id="budget-day-picker"
            onChange={pickDate}
            allowClear={false}
            placeholder="انتخاب روز"
            aria-label="انتخاب روز"
            data-testid={TEST_IDS.BUDGET.DAY_PICKER}
          />
        </div>
      }
      freeTimeForm={
        <FreeTimeForm
          dayKey={day.dayKey}
          freeMinutes={day.freeMinutes}
          suggestedMinutes={day.suggestedMinutes}
        />
      }
      planForm={<PlanForm dayKey={day.dayKey} candidates={day.candidates} />}
      planList={<PlanList plans={day.plans} canWrite={canWrite} />}
    />
  );
}
