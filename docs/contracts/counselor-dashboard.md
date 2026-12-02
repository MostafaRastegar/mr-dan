# Contract: counselor-dashboard

Feature: read-only counselor dashboard at `/counselor`. Source plan:
`.opencode/plans/counselor-dashboard.md` (`review_level: full`).

## Signatures

```ts
GetCounselorDashboardUseCase.execute({ actor }) => CounselorDashboardView

CounselorDashboardView = {
  students: StudentAlertRow[];
  unassigned: null;
}
StudentAlertRow = {
  student: StudentSummary;   // id, username, fullName, grade | null, fieldOfStudy | null
  alerts: StudentAlert[];    // { signal: "S1".."S5"; count: number; label: string }
  blockFailed: boolean;      // one read failed; row still rendered honestly
}

// presentation/counselor-dashboard-table.ts (pure, no React)
type StatusFilter = "" | "any" | "none" | StudentAlertSignal;
type SortField = "" | "name" | "alerts" | StudentAlertSignal;
type SortOrder = "asc" | "desc";
type TableFilters = { q: string; status: StatusFilter; grade: string; sort: SortField; order: SortOrder };
parseStatus(raw?: string): StatusFilter
parseSort(raw?: string): SortField
parseSortOrder(raw?: string): SortOrder
readFilters({ q?, status?, grade?, sort?, order? }): TableFilters
matchesStatus(row, status): boolean
matchesGrade(row, grade): boolean
gradeOptions(rows): string[]                  // unique, fa-sorted, nulls dropped
sortRows(rows, field, order?): StudentAlertRow[]  // default name asc / alerts desc
buildFilterUrl(basePath, filters, page = 1): string
```

## Invariants

1. **Scope**: only students with `counselorId === actor.id`. Partition happens in the use case,
   never on the raw port result, so a repository regression cannot leak a foreign student.
2. **Rail**: an actor without `group:manage` gets zero rows and the honest empty state (admin
   read-only is capability-derived, not role-string-derived; a fresh admin owns no students, and
   no admin ever sees another counselor's rows — self-assignment in `groups.ts` is the only way an
   admin gets rows).
3. **Derivation**: every alert is computed from recorded data inside the use case; views import
   no threshold logic. `cellState` renders a known count even on a `blockFailed` row (alerts only
   come from blocks that read successfully); an empty failed cell is `unknown` («نامشخص»), not
   "no alert".
4. **URL is the filter state**: the route accepts `q`, `status`, `grade`, `sort`, `order`, `page`;
   unknown `status`/`sort`/`order` degrade to the defaults (all / alerts / desc);
   `buildFilterUrl` emits only non-empty params, omits the default sort (`alerts`/`desc`) and
   omits `page` when 1; apply, reset, a column-funnel change and a sorter change reset `page`
   (funnel/reset also bump a table epoch) so antd-local state cannot outlive the URL.
5. **Copy**: `S1`…`S5` are internal keys and URL values only. Every user-visible surface (status
   `Select`, signals card, column headers, aria-labels) renders `STUDENT_ALERT_LABELS[signal]`;
   no `Sx` code is rendered or put in an accessible name.
6. **Keyboard**: each signal column's filter is reachable by Tab and opens with Enter/Space.
   antd hardcodes `tabindex="-1"` on its trigger, so the view renders a native focusable
   `button` inside `filterIcon`; the menu keeps the page's RTL direction.

## Verification

```bash
pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts
pnpm vitest run src/modules/advising/presentation/counselor-dashboard-table.test.ts -t "filter"
grep -nE "shortfall|loggedBlocks|deadline" "src/app/(advising)/counselor/counselor-dashboard.view.tsx" || echo clean
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```
