import type { ReactNode } from "react";
import { Alert, Button, Card, Empty } from "antd";
import Text from "antd/es/typography/Text";

import type { EnergyEstimate } from "@/modules/advising/application/nutrition";
import type { MealPlanRecord } from "@/modules/advising/domain/models";
import {
  formatCalories,
  formatMealSlot,
} from "@/modules/advising/presentation/nutrition-format";
import type { ActionState } from "@/utils/app-error";

import { TEST_IDS } from "@/constants/test-ids";

interface MealPlanViewProps {
  energy: EnergyEstimate | null;
  plan: MealPlanRecord | null;
  canWrite: boolean;
  saveState: ActionState<{ dayKey: string }> | null;
  pending: boolean;
  onSave: () => void;
}

export function MealPlanView(props: MealPlanViewProps): ReactNode {
  const { energy, plan, canWrite, saveState, pending, onSave } = props;

  if (!energy) {
    return (
      <div data-testid={TEST_IDS.NUTRITION.INCOMPLETE}>
        <Alert
          type="warning"
          showIcon
          className="rounded-2xl"
          message="برای محاسبهٔ کالری، ابتدا اطلاعات فیزیکی خود را کامل کنید."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="rounded-2xl">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-hairline bg-cream/60 p-3">
            <dt className="text-sm text-slate-500">سوخت‌وساز پایه (BMR)</dt>
            <dd
              className="text-xl font-bold text-ink"
              data-testid={TEST_IDS.NUTRITION.BMR}
            >
              {formatCalories(energy.bmr)}
            </dd>
          </div>
          <div className="rounded-xl border border-hairline bg-cream/60 p-3">
            <dt className="text-sm text-slate-500">کالری روزانه (TDEE)</dt>
            <dd
              className="text-xl font-bold text-ink"
              data-testid={TEST_IDS.NUTRITION.TDEE}
            >
              {formatCalories(energy.tdee)}
            </dd>
          </div>
          <div className="rounded-xl border border-hairline bg-cream/60 p-3">
            <dt className="text-sm text-slate-500">هدف کالری</dt>
            <dd
              className="text-xl font-bold text-ink"
              data-testid={TEST_IDS.NUTRITION.TARGET}
            >
              {formatCalories(energy.targetCalories)}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-slate-500">
          این اعداد تخمینی است و جایگزین نظر پزشک نیست.
        </p>

        {canWrite ? (
          <Button
            type="primary"
            className="mt-4"
            onClick={onSave}
            loading={pending}
            data-testid={TEST_IDS.NUTRITION.SAVE_PLAN}
          >
            ثبت برنامهٔ امروز
          </Button>
        ) : null}

        {saveState && !saveState.ok ? (
          <Alert
            type="error"
            showIcon
            className="mt-3"
            message={saveState.error.message}
          />
        ) : null}

        {saveState?.ok ? (
          <p className="mt-3 text-sm text-brand-700" role="status">
            برنامهٔ امروز ذخیره شد.
          </p>
        ) : null}
      </Card>

      {plan ? (
        <div data-testid={TEST_IDS.NUTRITION.PLAN}>
          <Card
            className="rounded-2xl"
            title={<Text strong>وعده‌های امروز</Text>}
          >
            <ul className="flex flex-col gap-2">
              {plan.meals.map((meal) => (
                <li
                  key={meal.slot}
                  className="flex items-center justify-between text-sm"
                >
                  <span>{formatMealSlot(meal.slot)}</span>
                  <span dir="ltr" className="text-ink">
                    {formatCalories(meal.calories)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      ) : (
        <Card className="rounded-2xl">
          <Empty description="برنامهٔ امروز هنوز ثبت نشده است." />
        </Card>
      )}
    </div>
  );
}
