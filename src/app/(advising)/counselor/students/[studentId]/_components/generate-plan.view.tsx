import { Button } from "antd";
import type { ReactNode } from "react";

import { TEST_IDS } from "@/constants/test-ids";

interface GeneratePlanViewProps {
  pending: boolean;
  entryCount: number | null;
  error: string | null;
  onRun: () => void;
}

export function GeneratePlanView(props: GeneratePlanViewProps): ReactNode {
  const { pending, entryCount, error, onRun } = props;
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
      <p className="m-0 text-sm text-slate-600">
        برنامهٔ هفتگی این دانش‌آموز را با هوش مصنوعی بساز و جایگزین کن.
      </p>
      <Button
        type="primary"
        className="mt-3"
        loading={pending}
        onClick={onRun}
        data-testid={TEST_IDS.COUNSELOR_PLAN.GENERATE_BUTTON}
      >
        تولید برنامه با هوش مصنوعی
      </Button>
      {error ? (
        <p
          role="alert"
          data-testid={TEST_IDS.COUNSELOR_PLAN.GENERATE_ERROR}
          className="m-0 mt-3 text-sm text-red-600"
        >
          {error}
        </p>
      ) : null}
      {entryCount !== null ? (
        <p
          data-testid={TEST_IDS.COUNSELOR_PLAN.GENERATE_RESULT}
          className="m-0 mt-3 text-sm font-medium text-emerald-700"
        >
          {entryCount.toLocaleString("fa-IR")} جلسه ساخته و جایگزین شد.
        </p>
      ) : null}
    </div>
  );
}
