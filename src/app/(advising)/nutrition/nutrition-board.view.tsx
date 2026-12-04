import type { ReactNode } from "react";
import Title from "antd/es/typography/Title";

import type { NutritionOverview } from "@/modules/advising/application/nutrition";
import type { ActionState } from "@/utils/app-error";

import { PhysicalForm } from "./_components/physical-form.vm";
import { MealPlanView } from "./_components/meal-plan.view";

interface NutritionBoardViewProps {
  overview: NutritionOverview;
  canWrite: boolean;
  saveState: ActionState<{ dayKey: string }> | null;
  pending: boolean;
  onSavePlan: () => void;
}

export function NutritionBoardView(props: NutritionBoardViewProps): ReactNode {
  const { overview, canWrite, saveState, pending, onSavePlan } = props;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Title level={3} className="!mb-1">
          تغذیه و کالری
        </Title>
        <p className="text-sm text-slate-600">
          برنامهٔ غذا و کالری روزانه بر پایهٔ اطلاعات فیزیکی شما.
        </p>
      </div>

      {canWrite ? <PhysicalForm profile={overview.profile} /> : null}

      <MealPlanView
        energy={overview.energy}
        plan={overview.todayPlan}
        canWrite={canWrite}
        saveState={saveState}
        pending={pending}
        onSave={onSavePlan}
      />
    </div>
  );
}
