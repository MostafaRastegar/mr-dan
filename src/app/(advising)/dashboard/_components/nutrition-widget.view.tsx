import type { ReactNode } from "react";
import { Button, Card } from "antd";
import { IconApple } from "@tabler/icons-react";
import Link from "next/link";
import type { MealPlanRecord } from "@/modules/advising/domain/models";
import { mealDistribution, type MealSlot } from "@/modules/advising/domain/energy";
import { formatNumber } from "@/modules/advising/presentation/planning-format";
import { TEST_IDS } from "@/constants/test-ids";

interface NutritionWidgetViewProps {
  plan: MealPlanRecord | null;
  eatenSlots: Set<string>;
  targetCalories: number | null;
  hasPhysicalProfile: boolean;
  onToggleMeal: (slot: string) => void;
}

function mealEaten(slot: MealSlot, eatenSlots: Set<string>): boolean {
  return eatenSlots.has(slot);
}

export function NutritionWidgetView(props: NutritionWidgetViewProps): ReactNode {
  const { eatenSlots, targetCalories, hasPhysicalProfile, onToggleMeal } = props;

  if (!hasPhysicalProfile || !targetCalories) {
    return (
      <Card data-testid={TEST_IDS.DASHBOARD.CARD("calorie")}>
        <div className="mb-4 flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700" aria-hidden="true">
            <IconApple size={18} stroke={1.8} />
          </span>
          <h2 className="text-lg font-semibold text-ink">کالوری امروز</h2>
        </div>
        <p className="mb-3 text-sm text-slate-500">
          اطلاعات فیزیکی را در تنظیمات تغذیه کامل کنید
        </p>
        <Link
          href="/nutrition"
          className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
          data-testid={TEST_IDS.DASHBOARD.CALORIE_SETTINGS_LINK}
        >
          تکمیل پروفایل تغذیه
        </Link>
      </Card>
    );
  }

  const eatenCalories = mealDistribution(targetCalories).reduce(
    (sum, item) => (mealEaten(item.slot, eatenSlots) ? sum + item.calories : sum),
    0,
  );
  const percent = Math.min(100, Math.round((eatenCalories / targetCalories) * 100));

  return (
    <Card data-testid={TEST_IDS.DASHBOARD.CARD("calorie")}>
      <div className="mb-4 flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700" aria-hidden="true">
          <IconApple size={18} stroke={1.8} />
        </span>
        <h2 className="text-lg font-semibold text-ink">کالوری امروز</h2>
      </div>
      <div className="mb-3 flex items-baseline gap-1">
        <span className="text-lg font-bold text-ink">
          {formatNumber(eatenCalories)}
        </span>
        <span className="text-xs text-slate-500">
          /{formatNumber(targetCalories)} کالوری
        </span>
      </div>
      <ul className="mb-4 flex flex-col gap-2">
        {mealDistribution(targetCalories).map((item) => {
          const eaten = mealEaten(item.slot, eatenSlots);
          return (
            <li
              key={item.slot}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline p-2"
            >
              <span className="text-sm">
                {item.label} — {formatNumber(item.calories)} کالوری
              </span>
              <Button
                size="small"
                type={eaten ? "primary" : "default"}
                onClick={() => onToggleMeal(item.slot)}
                data-testid={TEST_IDS.DASHBOARD.MEAL_TOGGLE(item.slot)}
              >
                {eaten ? "بسته شد" : "بخورم"}
              </Button>
              <span
                className={`text-xs font-medium ${eaten ? "text-brand-700" : "text-slate-400"}`}
                data-testid={TEST_IDS.DASHBOARD.MEAL_EATEN(item.slot)}
              >
                {eaten ? "خورده" : " "}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="text-xs text-slate-500">
        مصرف شده: {formatNumber(percent)}٪
      </div>
    </Card>
  );
}
