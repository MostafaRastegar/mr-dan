import type { ReactNode } from "react";
import { Card } from "antd";
import { IconClockHour4 } from "@tabler/icons-react";

import { TEST_IDS } from "@/constants/test-ids";

interface FreeTimeCardViewProps {
  freeMinutes: number;
  breakdown: {
    wakingMinutes: number;
    schoolMinutes: number;
    otherOccupiedMinutes: number;
    homeworkAverageMinutes: number;
  };
}

const persianDigits = new Intl.NumberFormat("fa-IR", { useGrouping: false });

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0 && rest === 0) return "۰ دقیقه";
  if (rest === 0) return `${persianDigits.format(hours)} ساعت`;
  if (hours === 0) return `${persianDigits.format(rest)} دقیقه`;
  return `${persianDigits.format(hours)} ساعت و ${persianDigits.format(rest)} دقیقه`;
}

export function FreeTimeCardView(props: FreeTimeCardViewProps): ReactNode {
  const { freeMinutes, breakdown } = props;

  return (
    <Card data-testid={TEST_IDS.DASHBOARD.CARD("free-time")}>
      <div className="mb-4 flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-lg bg-accent-500/15 text-accent-500" aria-hidden="true">
          <IconClockHour4 size={18} stroke={1.8} />
        </span>
        <h2 className="text-lg font-semibold text-ink">وقت آزاد امروز</h2>
      </div>
      <span
        className="block text-2xl font-bold text-ink"
        data-testid={TEST_IDS.DASHBOARD.FREE_MINUTES}
      >
        {formatDuration(freeMinutes)}
      </span>
      <p className="mt-2 text-xs text-slate-500">
        بیداری {formatDuration(breakdown.wakingMinutes)} −
        مدرسه {formatDuration(breakdown.schoolMinutes)} (از برنامهٔ مدرسه) −
        اشغال {formatDuration(breakdown.otherOccupiedMinutes)} −
        تکلیف {formatDuration(breakdown.homeworkAverageMinutes)}
      </p>
    </Card>
  );
}
