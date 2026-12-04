import { IconCheck, IconClock } from "@tabler/icons-react";

type DayRow = {
  label: string;
  meta: string;
  done: boolean;
  sun?: boolean;
};

const dayRows: DayRow[] = [
  { label: "تکلیف ریاضی", meta: "۴۵ دقیقه", done: true },
  { label: "مطالعهٔ فیزیک", meta: "۰۸:۳۰ تا ۰۹:۳۰", done: false },
  { label: "وقت آزاد", meta: "۲ ساعت", done: false, sun: true },
];

export function SampleDayCard() {
  return (
    <div
      className="flex h-full flex-col rounded-2xl border border-hairline bg-white p-4 md:p-5"
      aria-label="نمونهٔ یک روز در mr-dan"
    >
      <p className="flex items-center gap-2 text-xs font-medium text-brand-700">
        <span className="size-1.5 rounded-full bg-accent-500" aria-hidden="true" />
        نمونه — یک روز در mr-dan
      </p>
      <ul className="mt-3 flex flex-1 flex-col justify-center gap-2">
        {dayRows.map((row) => (
          <li
            key={row.label}
            className={`flex items-center gap-3 rounded-xl border p-3 ${
              row.done
                ? "border-brand-100 bg-brand-50"
                : row.sun
                  ? "border-accent-400/40 bg-accent-400/10"
                  : "border-hairline bg-white"
            }`}
          >
            <span
              className={`flex size-6 shrink-0 items-center justify-center rounded-full ${
                row.done
                  ? "bg-brand-600 text-white"
                  : "border border-hairline bg-white"
              }`}
              aria-hidden="true"
            >
              {row.done && <IconCheck size={14} stroke={2.4} />}
            </span>
            <span
              className={`flex-1 text-sm ${
                row.done ? "text-slate-500 line-through" : "font-medium text-ink"
              }`}
            >
              {row.label}
            </span>
            <span
              className="flex items-center gap-1 text-xs text-slate-500"
              dir="ltr"
            >
              {row.sun && (
                <IconClock size={13} stroke={1.8} className="text-accent-500" />
              )}
              {row.meta}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
