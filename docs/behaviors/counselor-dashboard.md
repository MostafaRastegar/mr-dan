---
last_verified: 2026-12-04
source_files: src/modules/advising/application/counselor-dashboard.ts, src/modules/advising/application/counselor-dashboard.test.ts, src/modules/advising/presentation/counselor-dashboard-table.ts, src/modules/advising/presentation/counselor-dashboard-table.test.ts, src/app/(advising)/counselor/page.tsx, src/app/(advising)/counselor/counselor-dashboard.server.tsx, src/app/(advising)/counselor/counselor-dashboard.vm.tsx, src/app/(advising)/counselor/counselor-dashboard.view.tsx, src/server/container.ts, test/fakes/counselor-dashboard.ts, src/constants/test-ids.ts, tests/e2e/access-control.spec.ts
---

# Counselor dashboard

## What users can do now

A counselor opens `/counselor` and sees one read-only row per student of record
(up to 50; at exactly 50 the scope line reads «۵۰ دانش‌آموز اول»):
the student's name, grade and field, one cell per behind-signal, and a link to
the student's detail page. The overview cards above the table summarise the
roster; each card is a link that filters the table through the URL. A filter bar
(search, status, grade) narrows the list, «ریست» clears it, and the page
refreshes itself every three minutes or on demand.

## How it behaves

- When the dashboard loads, the use case reads the first 50 students of
  `listStudentsPaged("mine", actor.id, 1, 50)` and re-checks
  `student.counselorId === actor.id` before rendering any row, so a repository
  regression cannot list a foreign student.
- When the actor lacks `group:manage` (student, operator) the page renders the
  honest empty state with no roster markup.
- When a fresh admin opens the page, `group:manage` passes but the ownership
  filter leaves zero students, so the admin sees the same honest empty state and
  no write control (the page has no mutation at all). An admin never sees
  another counselor's students; if an admin assigns students to themselves in
  `/counselor/students`, those students then appear here like any counselor's.
- When a homework row is incomplete and its Iran day is before today, S1 counts
  it («تکلیف سررسیدشده»); a deadline of today does not alert.
- When a plan row has `shortfallMinutes > 0`, S2 counts it («عقب‌ماندگی از
  پلن»).
- When a plan exists and any of the last 2 Iran weeks has `loggedBlocks == 0`,
  S3 counts that week («جلسات ثبت‌نشده»).
- When `testsTarget − testsDone > 0`, S4 shows the exact gap («تست
  عقب‌افتاده از هدف»).
- When `context.plan.plan === null`, S5 shows 1 («پلن مطالعه ندارد»).
- When a per-student read fails, the row stays with the honest copy «خواندن
  اطلاعات عقب‌ماندگی این دانش‌آموز ناموفق بود» and the other rows are
  unaffected; a failure is never rendered as «no alerts». A count derived from a
  block that read successfully still renders; only an empty cell on that row is
  «نامشخص» (`aria-label` «نامشخص — خواندن ناموفق») instead of «—» («ندارد»).
- When the dashboard renders, every user-visible signal surface (status
  `Select`, signals card, column headers, aria-labels) uses the Persian label;
  `S1`…`S5` remain URL values and internal keys only.
- When a stat card is clicked, the table filters through the URL:
  «دانش‌آموزان» → `/counselor`, «دارای هشدار» → `?status=any`, «بدون پلن
  مطالعه» → `?status=S5`, and each signal row → `?status=Sx`. Even when the
  href equals the current URL, the click clears an active column funnel, so the
  card always produces the same filtered table.
- When the filter bar is used, `q` (name, trimmed), `status` («همه»، «دارای
  هشدار»، «بدون هشدار» or one signal) and `grade` (options derived from the
  loaded rows, Persian-sorted, null grades skipped) combine with AND, and
  «اعمال» writes them to the URL while resetting `page` to 1. A column-funnel
  change also lands on page 1 instead of keeping a `?page=2` that the shorter
  filtered list cannot fill.
- When a column header sorter is clicked, the order is URL state (`sort=name|alerts|Sx`,
  `order=asc|desc`) and the page resets to 1; the default is `alerts`/`desc` and is
  omitted from the URL. With 50+ rows the sort still applies to the loaded list.
- When a keyboard user reaches a signal column's filter, the funnel is a native `button`
  labelled «فیلتر <عنوان ستون>»; Enter or Space opens the menu in RTL. antd's own trigger is
  `tabindex="-1"`, so the view supplies the focusable icon.
- When «ریست» is clicked, the URL becomes the bare `/counselor`, the three
  fields empty, and any antd column filter is dropped (the table remounts on an
  epoch key).
- When the URL carries an unknown `status`, it degrades to «همه» instead of
  erroring.
- When no row matches the filters, the table shows «دانش‌آموزی با این فیلتر
  پیدا نشد» and the counter states «x از y دانش‌آموز».
- When the page stays open, one timer calls `router.refresh()` every 180 s;
  «آخرین بروزرسانی: HH:MM» (in `aria-live="polite"`) advances on mount and on
  every landing refresh, and the «بروزرسانی» button runs the same refresh
  through `useTransition` (disabled while pending).
- When the viewport is under `md`, rows become stacked cards through the shared
  `ResponsiveTable`, the mobile pager follows the same URL `page`, filters move
  into a «فیلتر» button that opens the shared `FormSheet`, and there is no
  horizontal scroll.
- When the roster is empty, the page shows «هنوز دانش‌آموزی به گروه شما اضافه
  نشده است» and, for a `group:manage` holder, a link to `/counselor/students`.
- Edge: a loading route shows skeleton cards; a domain failure renders the
  page-level honest error («خواندن داشبورد مشاور ناموفق بود»).
- Edge: the dashboard is read-only. No `*.actions.ts` exists under
  `src/app/(advising)/counselor` and no control writes.

## What it does NOT do

- No charts, sparklines or trends; numbers and tables only.
- No supervision of another counselor's students: an admin sees the empty state
  unless they assigned students to themselves (per-student supervision stays on
  the student detail page).
- No unassigned-student strip; assignment stays on `/counselor/students`.
- No server paging: the use case returns up to 50 rows, and the server component
  narrows and sorts them from the URL before the table pages them. The stat
  cards, grade options and signal counters stay on the full list.
- No push, email or Telegram reminder; freshness is pull-only.
- No mutation, no export, no bulk action.

## Files touched

- `src/modules/advising/application/counselor-dashboard.ts` — use case,
  `deriveStudentAlerts`, `STUDENT_ALERT_LABELS`.
- `src/modules/advising/application/counselor-dashboard.test.ts` — per-signal
  derivation, thresholds, scope, failed block.
- `src/modules/advising/presentation/counselor-dashboard-table.ts` — pure
  view-state helpers (`filterRows`, `applyAlertFilters`, `sortRows`,
  `summarize`, `parseStatus`, `readFilters`, `matchesStatus`, `matchesGrade`,
  `gradeOptions`, `applyFilters`, `buildFilterUrl`).
- `src/modules/advising/presentation/counselor-dashboard-table.test.ts` — the
  helper tests, including reset-to-bare-path and search×status×grade.
- `src/app/(advising)/counselor/page.tsx` — awaited `searchParams`, session
  guard, Suspense.
- `src/app/(advising)/counselor/counselor-dashboard.server.tsx` — the route's one
  use-case call and `AppError` boundary.
- `src/app/(advising)/counselor/counselor-dashboard.vm.tsx` — URL-synced filter
  state, transitions, table epoch, 3-minute timer, last-updated, refresh.
- `src/app/(advising)/counselor/counselor-dashboard.view.tsx` — refresh row,
  linked stat cards, filter bar and mobile sheet, keyed `ResponsiveTable`.
- `src/app/_components/responsive-table.vm.tsx` — mobile pager accepts a
  caller-controlled `current` when there is no server total.
- `src/server/container.ts` — real `GetCounselorDashboardUseCase` wiring; the
  `UI_MOCK` branch keeps the fake for the UI gate.
- `test/fakes/counselor-dashboard.ts` — demo fake store (3 grades).
- `src/constants/test-ids.ts` — `COUNSELOR_DASHBOARD` block.
- `tests/e2e/access-control.spec.ts` — `"counselor dashboard"` group.
- `src/modules/advising/application/student-snapshot.ts` — deleted; the five
  view files import the same types from `student-context.ts`.

## Verification

- `pnpm typecheck` exit 0; `pnpm lint` exit 0; `pnpm build` exit 0.
- `pnpm test` exit 0: 79 files, 552 tests passed.
- `pnpm exec vitest run src/modules/advising/presentation/counselor-dashboard-table.test.ts`
  exit 0: 13 tests passed (including the `cellState` and sort/URL cases).
- `E2E_ENABLED=true pnpm test:e2e --workers=1` exit 0: 35 passed, 3 skipped
  (pre-existing `test.fixme` entries), 0 failed; the group
  `"counselor dashboard"` (own students, foreign counselor empty, admin empty,
  `?status=S5` narrowing) ran green against real Postgres. After the review fixes
  the group was rerun: 4 passed, including `?page=2` being dropped when a column
  funnel changes. The group also asserts that the name sorter writes
  `sort=name&order=asc` / `order=desc` and flips the first row.
- Manual copy check against `pnpm dev` + seeded counselor (Playwright): visible
  text and every `aria-label` contain zero `S1`–`S5` tokens; the signals card
  and status `Select` show the five Persian labels.
- `grep -rn "application/student-snapshot" src` → 0 matches;
  `test ! -f src/modules/advising/application/student-snapshot.ts` → exit 0.

## README

`README.md` has the `/counselor` page line, a «داشبورد مشاور» section and the
updated role table (`/dashboard` counselor redirect → `/counselor`).
