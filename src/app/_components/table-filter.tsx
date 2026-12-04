import type { ReactNode } from "react";

/** Presentational filter row: label above the parent-owned control. */
export interface TableFilterItem {
  key: string;
  label: string;
  control: ReactNode;
  id?: string;
}

export function TableFilter({
  items,
  extra,
  testId,
}: {
  items: TableFilterItem[];
  extra?: ReactNode;
  testId?: string;
}): ReactNode {
  if (items.length === 0) return null;

  return (
    <div className="mb-6 flex flex-wrap items-end gap-3" data-testid={testId}>
      {items.map((item) => (
        <div key={item.key} className="space-y-1.5 flex flex-col">
          <label htmlFor={item.id} className="text-sm font-medium">
            {item.label}
          </label>
          {item.control}
        </div>
      ))}
      {extra}
    </div>
  );
}
