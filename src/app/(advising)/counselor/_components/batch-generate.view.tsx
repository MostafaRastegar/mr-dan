import { Button } from "antd";
import type { ReactNode } from "react";

import type { BatchGenerationSummary } from "@/modules/advising/application/ai-advisor";
import { TEST_IDS } from "@/constants/test-ids";

interface BatchGeneratePanelViewProps {
  remaining: number;
  pending: boolean;
  summary: BatchGenerationSummary | null;
  error: string | null;
  onRun: () => void;
}

export function BatchGeneratePanelView(
  props: BatchGeneratePanelViewProps,
): ReactNode {
  const { remaining, pending, summary, error, onRun } = props;
  return (
    <section
      aria-label="تولید خودکار برنامه"
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <h2 className="m-0 text-lg font-semibold">تولید برنامهٔ خودکار</h2>
      <p className="m-0 mt-1 text-sm text-slate-600">
        برای دانش‌آموزان واجد شرایط، برنامه ساخته و جایگزین می‌شود.
      </p>
      <p
        className="m-0 mt-3 text-sm font-medium tabular-nums"
        data-testid={TEST_IDS.COUNSELOR_DASHBOARD.BATCH_REMAINING}
      >
        {remaining.toLocaleString("fa-IR")} دانش‌آموز واجد شرایط باقی مانده
      </p>
      <Button
        type="primary"
        className="mt-3"
        loading={pending}
        disabled={remaining === 0 && !summary}
        onClick={onRun}
        data-testid={TEST_IDS.COUNSELOR_DASHBOARD.BATCH_BUTTON}
      >
        تولید برنامه برای همهٔ واجد شرایط‌ها
      </Button>
      {error ? (
        <p
          role="alert"
          data-testid={TEST_IDS.COUNSELOR_DASHBOARD.BATCH_ERROR}
          className="m-0 mt-3 text-sm text-red-600"
        >
          {error}
        </p>
      ) : null}
      {summary ? (
        <div
          data-testid={TEST_IDS.COUNSELOR_DASHBOARD.BATCH_RESULT}
          className="mt-3 rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm"
        >
          <p className="m-0">
            {summary.generated.toLocaleString("fa-IR")} برنامه تولید شد.
          </p>
          {summary.failed.length > 0 ? (
            <ul className="m-0 mt-2 list-disc pr-5">
              {summary.failed.map((failure) => (
                <li key={failure.studentId}>{failure.reason}</li>
              ))}
            </ul>
          ) : null}
          {summary.remaining > 0 ? (
            <p className="m-0 mt-2">
              {summary.remaining.toLocaleString("fa-IR")} دانش‌آموز دیگر باقی
              مانده؛ دوباره بزنید.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
