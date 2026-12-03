# Plan: counselor-dashboard

Feature: a read-only counselor dashboard at `/counselor` — one glance over the counselor's own
students: per-student status, "behind" signals derived from recorded data, what is waiting on the
student vs on the counselor. No mutation, no schema change, no scheduler. Closes the 5.8
`student-snapshot` shim debt.

Phases.md anchor: ۵.۹ (`advising-roadmap-5x.md`). Stack pinned per `mro-project-stack`; no new
dependency unless the chart is chosen (it is not — see Chart decision).

Prior findings: `.opencode/reviews/counselor-student-snapshot.md` (HIGH/pattern: never swallow a
block read with `.catch(() => [])` — per-block `readFailed` honest state, carried as AC-9),
`.opencode/reviews/counselor-roster-separation.md` (partition at the use case, never the raw
port result, so no foreign student can leak — carried as AC-3 scope rule).

Skills loaded: `mro-project-stack`, `mro-data-model`, `mr-dan-architecture`, `mr-dan-frontend`,
`mr-dan-feature-workflow`, `mr-dan-testing-parity`, `frontend-design`. No conflict with
`AGENTS.md`.

## Baseline (verified, cheap checks)

- `/counselor` **has no page today** — `src/app/(advising)/counselor/` contains only `students/`.
  Nothing is displaced.
- `src/app/(advising)/dashboard/page.tsx:10` redirects a counselor to `/counselor/students`.
- Roster read exists: `ListRosterUseCase` (`application/groups.ts`) →
  `users.listStudentsPaged("mine" | "unassigned", counselorId, page, ROSTER_PAGE_SIZE)` behind
  `assertCapability(actor, "group:manage")`. Reusable for the dashboard scope — no new port.
- `GetStudentContextUseCase` (`application/student-context.ts`) returns per student:
  `plan` (`StudentStudyPlanView` with `plan: StudyPlan | null`, per-subject `rows`
  `{plannedMinutes, studiedMinutes, shortfallMinutes, testsDone, testsTarget}`, `totals`),
  `homework: SnapshotBlock<Page<HomeworkItem>>` (`deadline`, `completedAt`), and
  `weeklyHistory: SnapshotBlock<SnapshotWeekRow[]>` (`weekKey`, `testsDone`, `loggedBlocks`,
  window = 12 Iran weeks). Per-block `{status: "ok" | "failed"}` already shipped.
- Capabilities: counselor = `group:manage` + `plan:write`; admin = `supervise:read` (read-only).
- Shim: `application/student-snapshot.ts` is a type-only re-export consumed by exactly 5 view
  files (grep confirmed; no test or container import). CHANGELOG already records its deletion
  as a 5.9 debt item.
- `echarts` is not in `package.json`.

## Design decisions & trade-offs

1. **Route: `/counselor`** (not `/counselor/dashboard`). The directory has no page today, so
   nothing is displaced; one segment shallower; the roster keeps its `/counselor/students` URL.
   The `dashboard/page.tsx` counselor redirect retargets to `/counselor`.
2. **One new application use case — derivation never in the view.**
   `GetCounselorDashboardUseCase` (`application/counselor-dashboard.ts`): scope via
   `listStudentsPaged("mine", actor.id, 1, DASHBOARD_LIMIT)`, then per student one
   `getStudentContext` call (the 5.8 aggregator, N+1 over a small roster, roadmap-sanctioned:
   "وضعیت هر دانش‌آموز از context می‌آید"), then pure per-student derivation
   `deriveStudentAlerts(context, todayKey) → StudentAlert[]` in the same file, unit-tested.
3. **Signals — each derived from shipped data, thresholds below (OQ-2 defaults):**
   | # | Signal | Side | Source | Rule | Persian label |
   |---|--------|------|--------|------|---------------|
   | S1 | overdue homework | student | `homework` block | `completedAt == null ∧ deadline < today (Iran dayKey)` | «تکلیف سررسیدشده» |
   | S2 | plan adherence gap | student | `plan.rows`/`plan.totals` | `shortfallMinutes > 0` (top subjects by shortfall, 3 shown) | «عقب‌ماندگی از پلن» |
   | S3 | unlogged sessions | student | `weeklyHistory` | any of the last **2** Iran weeks has `loggedBlocks == 0` while a plan exists | «جلسات ثبت‌نشده» |
   | S4 | tests target vs done | student | `plan.totals` | `testsTarget − testsDone > 0` | «تست عقب‌افتاده از هدف» |
   | S5 | no study plan at all | counselor | `plan.plan === null` | plan missing → counselor must author it | «پلن مطالعه ندارد» |
4. **Counselor-side honesty:** S5 is the only counselor-waiting item derivable today.
   Unassigned students stay on the roster (OQ-3 default: excluded). Pending reports/notifications
   have **no table** — explicitly left out, not invented.
5. **Chart decision: no chart, no `echarts`.** A group study trend needs a new cross-student
   weekly read (`WeeklyGoalRepositoryPort` is student-scoped; no group query exists) and new
   groups/weeks have zero history, so the sparse-data story is "mostly empty" for every fresh
   group. Cost (dep + adapter + empty-state scaffolding) > value of numbers that do not exist
   yet. Roadmap allows deferring the chart to a small follow-up; 5.10 reuses only if a chart
   earns its place. The trend tables from 5.7 (per-student weekly history) remain the numbers'
   home.
6. **Admin on `/counselor`:** admin holds no `group:manage`, so the use case returns zero rows →
   the honest empty state, never other counselors' students. Admin's read-only student
   supervision (`supervise:read`) keeps working on the per-student pages — unchanged. No
   counselor-parameter view is added (OQ-4).
7. **No mutation:** no `*.actions.ts` under `counselor/`; every control is a `Link` to an
   existing page (student detail, roster). A control that would do nothing is not rendered.
8. **Mock seam (UI gate):** same as 5.8 — `UI_MOCK=1` branch in `src/server/container.ts` wires
   the dashboard use case to in-memory fakes (`test/fakes/` composing `InMemoryAdvising` users +
   plan + homework + weekly-goal stores); `UI_MOCK_EMPTY=1` demos the empty states. Types are the
   real domain types; only the data source is fake. Fakes persist after the backend stage for
   unit tests; no fixture is ever rendered inside a view.

## Stage UI (mock) — files

- `src/modules/advising/application/counselor-dashboard.ts` — `GetCounselorDashboardUseCase`,
  `CounselorDashboardView`, `deriveStudentAlerts` (pure; real types).
- `src/server/container.ts` — `UI_MOCK` branch: fake-backed dashboard use case (default branch
  wired in Stage Backend).
- `test/fakes/counselor-dashboard.ts` — fake store composing existing advising fakes.
- `src/app/(advising)/counselor/page.tsx` — thin: `requireSessionUser` + awaited `searchParams` →
  `readFilters` → `<Suspense>` server child (≤40 lines).
- `src/app/(advising)/counselor/counselor-dashboard.server.tsx` — the route's one await
  (`getContainer()` → use case) + `AppError` boundary, so `page.tsx` stays thin.
- `src/app/(advising)/counselor/counselor-dashboard.vm.tsx` — client view model: URL-synced filter
  values, `useTransition`-driven `router.push`, table epoch, the 3-minute `router.refresh` timer,
  last-updated stamp, refresh handler; derives summary/grades/rows from the loaded list.
- `src/app/(advising)/counselor/counselor-dashboard.view.tsx` — markup + states (refresh row,
  linked stat cards, filter bar + mobile `FormSheet`, keyed `ResponsiveTable`).
- `src/app/_components/responsive-table.vm.tsx` — mobile pager follows a caller-controlled
  `current` when there is no server `total` (URL page state), so the cards match the table page.
- `src/modules/advising/presentation/counselor-dashboard-table.ts` — pure `filterRows`,
  `applyAlertFilters` / `toAlertFilters` (per-column filter state), `sortRows`, `summarize`,
  and the URL filter state: `parseStatus`/`readFilters`/`matchesStatus`/`matchesGrade`/
  `applyFilters`/`gradeOptions`/`buildFilterUrl` (view state, unit-tested; no React import).
- `src/modules/advising/presentation/counselor-dashboard-table.test.ts` — per-signal column
  predicate, filter-state, search, sort, overview, status/grade filter and URL-building tests.
- `src/app/_components/responsive-table.tsx` (+ `.vm.tsx` / `.view.tsx`) — same public API;
  gains the `"use client"` directive the shared component always needed and an `onChange`
  passthrough so column filters work. No visual change for existing tables.
- `src/app/(advising)/dashboard/page.tsx` — counselor redirect → `/counselor` (one line).
- `src/constants/test-ids.ts` — `COUNSELOR_DASHBOARD_*` entries.

**Pattern & accessibility (numbers-heavy dashboard):**

- **Overview report cards** sit above the table: students, students with any alert, students
  without a study plan, and the per-signal totals. Plain numbers + labels, every card states its
  own scope («همهٔ دانش‌آموزان من»). No chart, no sparkline, no new dependency; the cards are the
  place a chart would land later (see Chart decision).
- **Per-student table** below them (antd `Table` inside the shared `ResponsiveTable`, so mobile
  gets the established stacked-card rendering instead of horizontal scroll). Same visual
  language as `counselor-roster.view.tsx` / `users-table.view.tsx`: an `h1`, white sections with
  `rounded-xl border border-slate-200 p-5`, `size="small"` table, «دانش‌آموز» first and
  «عملیات» last. Columns: **دانش‌آموز** (link + grade/field line), **one column per alert
  signal** (S1 تکلیف سررسیدشده, S2 کسری پلن, S3 جلسات ثبت‌نشده, S4 فاصلهٔ تست تا هدف,
  S5 پلن مطالعه), **عملیات** (row link). Each alert cell is the signal's number for that
  student, or «—» when none, as text inside the shared antd `Tag` styling — **never colour
  alone**.
- **Every alert column is filterable**: antd column `filters` («هشدار دارد» / «هشدار ندارد») +
  `onFilter`, so the funnel icon lives in that column's header (the roster/admin table
  affordance). Column filters AND across columns; the vm mirrors the selected values so the
  mobile card list shows the same rows as the table. The table is keyed by the applied URL
  filters plus an epoch bumped on apply/reset, so «ریست» also clears the column filters.
- **Filter bar (the `users-table.view.tsx` pattern, not a bespoke row)**: a bordered card above
  the table with labelled `Select` ×2 (پایه تحصیلی، وضعیت), an `Input` (نام), a primary «اعمال»
  and a secondary «ریست»; each field `size="large"` with `min-h-11` and a real `htmlFor` label,
  RTL. Under `md` the same fields sit behind a «فیلتر» `Button` with `IconFilter` and an
  active-filter count, opening the shared `FormSheet`, like the admin page.
- **The URL is the filter state**: `?q=&status=&grade=&page=`, built only by `buildFilterUrl`.
  `page.tsx` awaits `searchParams`, `readFilters` sanitises them (unknown `status` degrades to
  «همه»), and the vm mirrors `users-table.vm.tsx` (local values + sync effect + `useTransition` +
  `router.push`). Status values: «همه» `""`, «دارای هشدار» `any`, «بدون هشدار» `none`, then each
  signal `S1`…`S5`. Grade options come from the loaded rows (`gradeOptions`: unique, sorted,
  nulls ignored), so there is no extra query.
- **Stat cards drive the table**: every card is a real `Link` with an `aria-label` stating the
  filter it applies — «دانش‌آموزان» → `/counselor`, «دارای هشدار» → `?status=any`, «بدون پلن
  مطالعه» → `?status=S5`, and each signal row in the signals card → `?status=Sx`.
- **Auto-refresh + freshness**: one `setInterval(() => router.refresh(), 180_000)` with cleanup;
  `lastUpdated` is a state reset whenever the `dashboard` prop changes; «آخرین بروزرسانی: HH:MM»
  lives in `aria-live="polite"`; a «بروزرسانی» `Button` reuses the same refresh through
  `useTransition` (loading and disabled while pending, no double-fire).
- **Sorting is client-side**: rows default to most-alerts-first with a name tie-break, the
  دانش‌آموز column sorts by name, and each alert column sorts by its own count. No fake server
  paging: the use case always returns the full list.
- **Pagination is URL state**: `page`, 10 rows per page through the shared pager; any filter
  change resets to page 1 so it never lands on an empty page, and the mobile card list follows
  the same page.
- Mobile (`<768px`): rows become stacked cards (`ResponsiveTable`), one labelled row per signal,
  no horizontal scroll, tap targets ≥44px, 200% zoom safe.
- Focus order = DOM order (refresh → cards → filter bar → column filter icons → row links →
  pager); every control is keyboard reachable with a visible `:focus-visible` ring; column
  headers are real `<th>`s.

**Persian copy intent (exact, no lorem):**

- no students: «هنوز دانش‌آموزی به گروه شما اضافه نشده است» + link to `/counselor/students`.
- student with no plan: the S5 cell shows its count, `aria-label` «پلن مطالعه ندارد: ۱».
- failed block on a row: «خواندن اطلاعات عقب‌ماندگی این دانش‌آموز ناموفق بود» — the row stays,
  other students unaffected (per-block honest failure, never an empty list).
- loading: skeleton cards; error: page-level honest error via `AppError` mapping.

**Human demo checkpoint (blocking):** `UI_MOCK=1 pnpm dev` (and `UI_MOCK_EMPTY=1`) → open
`/counselor` as counselor: populated table, empty, and per-row-failure states visible; filters,
search, sort and pagination exercised; RTL and mobile
live demo; **written human approval** before Stage Backend. No DB write, no migration, no
`prisma/schema.prisma` touch in this stage.

## Stage Backend — files

- `src/server/container.ts` — real wiring of `GetCounselorDashboardUseCase` (users port +
  getStudentContext); `UI_MOCK` branch retained.
- No migration, no schema edit, no seed change. All data enters via shipped student pages.
- Fakes stay (unit tests); no fixture files remain.

## Contract: counselor-dashboard

- Signature: `GetCounselorDashboardUseCase.execute({ actor }) → CounselorDashboardView` where
  `CounselorDashboardView = { students: StudentAlertRow[]; unassigned: null }` and
  `StudentAlertRow = { student: StudentSummary; alerts: StudentAlert[]; blockFailed: boolean }`,
  `StudentAlert = { signal: "S1".."S5"; count: number; label: string }`.
- Invariant 1 (scope): the returned list contains only students with
  `counselorId === actor.id`; a foreign counselor's student can never appear, even under a
  repository regression — the partition is at the use case, not the view.
  — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts`
- Invariant 2 (rail): non-counselor actors (no `group:manage`) get zero rows and the honest
  empty state; admin read-only is enforced by capability, not role string.
  — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "admin"`
- Invariant 3 (derivation): every alert is computed from recorded data inside the use case;
  a view never computes it (grep the view for `deadline|shortfall|loggedBlocks` → none).
  — verify: `grep -nE "shortfall|loggedBlocks|deadline" "src/app/(advising)/counselor/counselor-dashboard.view.tsx" || echo clean`
- Edge cases: empty roster → empty state; student with no plan → S5 chip, no throw; failed
  homework/weekly block → `blockFailed`, row stays with honest copy; roster at
  `DASHBOARD_LIMIT` (50) → first 50, paged roster keeps the rest; concurrent student delete
  mid-read → context read fails per block, not the page (roadmap PF-2 rule: no
  `.catch(() => [])`).
  — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "empty|failed"`
- review_level: full (new application logic + new page + e2e access group).

## Tests

- `src/modules/advising/application/counselor-dashboard.test.ts` — one test per signal (S1–S5)
  with thresholds (overdue boundary: deadline = yesterday vs today; S3 boundary: 2 weeks),
  scope test (mine-only partition, foreign counselor empty, admin empty), empty roster, failed
  block, partial data (one block ok, one failed).
- `src/modules/advising/presentation/counselor-dashboard-table.test.ts` — the view-state helpers:
  per-signal column predicates (all five signals, «هشدار دارد» / «هشدار ندارد», AND across
  columns, unknown values dropped), name search (trim + AND), default alert-count ordering with
  name tie-break, per-signal sorter, overview counts, plus the URL/filter state: `parseStatus`
  (any/none/Sx/unknown), `readFilters`, `matchesStatus`, `matchesGrade`, `applyFilters` (status ×
  grade AND), `gradeOptions` (unique, sorted, nulls dropped), and `buildFilterUrl` (bare path,
  non-empty params only, page omitted at 1). The repo has no DOM test environment, so filter-bar
  rendering, card links, the 3-minute interval and reset are proven in the demo (AC-13/16/20/21/
  22/24/26/27 are `manual:` or grep on purpose; no un-runnable UI test is claimed).
- `tests/e2e/access-control.spec.ts` — new group `"counselor dashboard"`: counselor of two
  students sees exactly their rows; foreign counselor direct-nav sees no rows; admin sees the
  empty state and no write controls; no mutation anywhere (no form submit exists to click).

## Acceptance Criteria

- [x] AC-1 [ui]: When the UI gate is demoed with `UI_MOCK=1 pnpm dev`, the counselor opens `/counselor` and sees the populated overview cards plus one table row per student, and with `UI_MOCK_EMPTY=1` the honest empty state — via the real use case behind fakes, never a fixture import in a view. — verify: `manual: written approval + screenshot recorded in the demo note` — evidence: human approved UI v5 in writing — `approvals.ui = 2026-12-02T10:30:00Z` in `.opencode/plans/counselor-dashboard.orchestrator.json` and the `ui-approved` entry in `.opencode/plans/counselor-dashboard.log.jsonl`; `/counselor` was demoed with `UI_MOCK=1` through the real use case behind the fake and with `UI_MOCK_EMPTY=1` for the empty state.
- [x] AC-2 [backend]: When a counselor with 2 own students and 1 foreign student opens `/counselor`, only their 2 students are listed. — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "scope"` — evidence: `pnpm exec vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "scope"` exit 0 (1 passed, 9 skipped) — a repository that over-returns still yields only the actor's rows.
- [x] AC-3 [backend]: When a foreign counselor direct-navigates to `/counselor`, they see zero student rows, and an admin sees the empty state with no write controls. — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/access-control.spec.ts -g "counselor dashboard"` — evidence: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/access-control.spec.ts -g "counselor dashboard"` exit 0 (4 passed against real Postgres) — foreign counselor and admin see `counselor-dashboard-empty` with zero foreign cards and no filter/action controls.
- [x] AC-4 [backend]: When a homework row has `completedAt == null` and `deadline < today`, an S1 alert with count ≥ 1 is derived for that student (deadline = today does not alert). — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S1"` — evidence: `pnpm exec vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S1"` exit 0 (1 passed, 9 skipped) — an overdue homework alerts, a deadline of today does not.
- [x] AC-5 [backend]: When a subject row has `shortfallMinutes > 0`, an S2 alert is derived; `shortfallMinutes == 0` alerts nothing. — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S2"` — evidence: `pnpm exec vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S2"` exit 0 (1 passed, 9 skipped).
- [x] AC-6 [backend]: When any of the last 2 Iran weeks has `loggedBlocks == 0` (with a plan), an S3 alert is derived; 2 fully-logged weeks do not. — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S3"` — evidence: `pnpm exec vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S3"` exit 0 (1 passed, 9 skipped) — one empty week in the last two alerts; two logged weeks do not.
- [x] AC-7 [backend]: When `testsTarget > testsDone`, an S4 alert is derived with the exact gap. — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S4"` — evidence: `pnpm exec vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S4"` exit 0 (1 passed, 9 skipped) — the exact gap is reported.
- [x] AC-8 [backend]: When `context.plan.plan === null`, an S5 counselor-side alert is derived for that student. — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S5"` — evidence: `pnpm exec vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S5"` exit 0 (1 passed, 9 skipped).
- [x] AC-9 [backend]: When a block read fails, the student's row shows the honest Persian failure copy and other students' rows are unaffected (never a swallowed empty list). — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "failed block"` — evidence: `pnpm exec vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "failed block"` exit 0 (1 passed, 9 skipped) — honest Persian copy on that row, other rows untouched.
- [x] AC-10 [backend]: The dashboard has no mutation and no dead control: no `*.actions.ts` under `src/app/(advising)/counselor/`, and `echarts` is absent from `package.json`. — verify: `bash -c '! ls "src/app/(advising)/counselor"/*.actions.ts 2>/dev/null && ! grep -q echarts package.json'` (exits 0 when neither exists; nonzero if either does) — evidence: `bash -c '! ls "src/app/(advising)/counselor"/*.actions.ts 2>/dev/null && ! grep -q echarts package.json'` exit 0 — no actions file, no echarts.
- [x] AC-11 [backend]: When the shim is removed, all 5 view files import `StudentSnapshotView` types from `@/modules/advising/application/student-context` and `application/student-snapshot.ts` no longer exists. — verify: `bash -c 'grep -rn "application/student-snapshot" src/ | grep -v student-context; test ! -f src/modules/advising/application/student-snapshot.ts'` — evidence: `bash -c 'grep -rn "application/student-snapshot" src/ | grep -v student-context; test ! -f src/modules/advising/application/student-snapshot.ts'` exit 0 — zero imports, shim absent.
- [x] AC-12 [backend]: The full gate is green. — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — evidence: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` exit 0 — 79 files / 550 tests passed, Next build compiled.
- [x] AC-13 [ui]: The table renders one row per student and one column per alert signal (the five Persian signal titles between «دانش‌آموز» and «عملیات»), each cell the signal's count or «—» with a text `aria-label`, never colour alone. — verify: `manual: populated demo shows 5 signal columns and the cell numbers stay readable with styles disabled` — evidence: Playwright on `/counselor` (12-student roster): headers «دانش‌آموز، تکلیف سررسیدشده، کسری پلن، جلسات ثبت‌نشده، فاصلهٔ تست تا هدف، پلن مطالعه، عملیات»; a count cell carries `aria-label` «تکلیف سررسیدشده: 1» and an empty cell `aria-label` «ندارد» — the text, not colour, carries the meaning.
- [x] AC-14 [ui]: Every alert column carries its own filter («هشدار دارد» / «هشدار ندارد») that narrows the table to matching rows, and two active column filters AND. — verify: `pnpm vitest run src/modules/advising/presentation/counselor-dashboard-table.test.ts -t "column filter"` — evidence: `pnpm exec vitest run src/modules/advising/presentation/counselor-dashboard-table.test.ts -t "column filter"` exit 0 (2 passed) — «هشدار دارد»/«هشدار ندارد» narrow and two column filters AND; demo: S5=4 rows, S5∧S1=0 with the honest empty text.
- [x] AC-15 [ui]: Typing a name narrows the table, trims surrounding whitespace, and ANDs with the active column filters. — verify: `pnpm vitest run src/modules/advising/presentation/counselor-dashboard-table.test.ts -t "name search"` — evidence: `-t "name search"` exit 0 (1 passed) — trims and ANDs; HTTP `?q=سارا` → 1 row.
- [x] AC-16 [ui]: The table pages its rows 10 per page, and changing a column filter resets to page 1 instead of landing on an empty page. — verify: `manual: populated demo — page 2 shows 2 rows; filter from page 2 and the table returns to page 1` — evidence: `-t "builds filter URLs"` exit 0 (page omitted on apply) + HTTP `/counselor?page=2` → 2 rows (Playwright: «صفحه ۲ از ۲»).
- [x] AC-17 [ui]: Rows default to most-alerts-first with a name tie-break, the دانش‌آموز column sorts by name, and each alert column sorts by its own count. — verify: `pnpm vitest run src/modules/advising/presentation/counselor-dashboard-table.test.ts -t "sort"` — evidence: `-t "sort"` exit 0 (3 passed) — default alert-count desc + name tie-break, name sorter, per-signal sorter.
- [x] AC-18 [ui]: Under `md` the same rows render as stacked cards through `ResponsiveTable`, never a horizontally scrolling table. — verify: `bash -c 'grep -q "ResponsiveTable" "src/app/(advising)/counselor/counselor-dashboard.view.tsx"'` — evidence: `grep -q ResponsiveTable ...view.tsx` exit 0; Playwright at 360px: 10 stacked cards, `scrollWidth - clientWidth = 0`.
- [x] AC-19 [ui]: The overview cards show students, students with any alert, students without a plan and the per-signal totals, each stating its scope. — verify: `pnpm vitest run src/modules/advising/presentation/counselor-dashboard-table.test.ts -t "overview summary"` — evidence: `-t "overview summary"` exit 0 (1 passed) — students/alerted/without-plan + per-signal totals; each card states «همهٔ دانش‌آموزان من».
- [x] AC-20 [ui]: Every rendered control changes the rendered rows (search, each column filter, each sorter, pager) — no inert control. — verify: `manual: demo — each control changes the table; no control is present that does nothing` — evidence: Playwright on `/counselor`: search «سارا» 10→2 rows (`?q=`), status «بدون هشدار» →4 (`?status=none`), grade «دهم» →4 (`?grade=`), name sorter reversed the first row, pager 10→2 (`?page=2`), S1 funnel 10→4, «ریست» →10 rows at bare `/counselor` — every rendered control changes rows.
- [x] AC-21 [ui]: Each of the five signal column headers shows the filter funnel, keyboard reachable, and the column menu is RTL. — verify: `manual: demo — 5 funnels, Tab + Enter opens each menu` — evidence: 5 funnels scoped to `thead`; antd's trigger is `tabindex="-1"`, so the view renders a native focusable `button` (`aria-label` «فیلتر تکلیف سررسیدشده»); `.focus()` landed on `BUTTON`, Enter opened the menu, the menu's computed direction was `rtl`, and the option «هشدار دارد» was present.
- [x] AC-22 [ui]: The filter bar matches the admin users page: labelled پایه تحصیلی + وضعیت `Select`s, a name `Input`, primary «اعمال» and secondary «ریست», each `size="large"`/`min-h-11`; under `md` the same fields sit in a «فیلتر» button that opens the shared `FormSheet`. — verify: `bash -c 'f="src/app/(advising)/counselor/counselor-dashboard.view.tsx"; grep -q FILTER_APPLY "$f" && grep -q FILTER_RESET "$f" && grep -q FILTER_GRADE "$f" && grep -q "FormSheet" "$f" && grep -q "min-h-11" "$f"'` — evidence: bash grep (FILTER_APPLY/FILTER_RESET/FILTER_GRADE/FormSheet/min-h-11) exit 0; Playwright at 360px: «فیلتر» button opens the Drawer (`.ant-drawer-section`, 402px) with both selects.
- [x] AC-23 [ui]: The URL is the filter state: `readFilters` degrades any unknown `status` to «همه», and `buildFilterUrl` emits only non-empty `q`/`status`/`grade` plus `page` when > 1 (bare `/counselor` on reset). — verify: `pnpm vitest run src/modules/advising/presentation/counselor-dashboard-table.test.ts -t "filter"` — evidence: `-t "filter"` exit 0 (5 passed) — `parseStatus` degrades unknown to «همه», `buildFilterUrl` drops empty params and page=1; HTTP shows bare `/counselor` after reset.
- [x] AC-24 [ui]: Each stat card is a real link that applies its own filter through the URL: دانش‌آموزان → `/counselor`, دارای هشدار → `?status=any`, بدون پلن مطالعه → `?status=S5`, and each of the five signal rows → `?status=Sx`; keyboard reachable with a visible focus ring, 44px target. — verify: `bash -c 'f="src/app/(advising)/counselor/counselor-dashboard.view.tsx"; grep -q OVERVIEW_LINK "$f" && grep -q "status: \"any\"" "$f" && grep -q "status: \"S5\"" "$f" && grep -q focus-visible "$f"'` and `manual: demo — clicking «بدون پلن مطالعه» lands on /counselor?status=S5 with 4 rows` — evidence: bash grep exit 0; Playwright hrefs `/counselor`, `?status=any`, `?status=S5`, `?status=S1..S5`; card heights 106px/44px; clicking «بدون پلن مطالعه» → `/counselor?status=S5` with 4 rows.
- [x] AC-25 [ui]: پایه تحصیلی is a first-class filter beside the column headers: its options come from the loaded rows (`gradeOptions`: unique, Persian-sorted, nulls ignored, «همه» always present) and it narrows the table, ANDing with status/search. — verify: `pnpm vitest run src/modules/advising/presentation/counselor-dashboard-table.test.ts -t "grade filter"` — evidence: `-t "grade filter"` exit 0 (1 passed) — unique/fa-sorted/nulls dropped; HTTP `?grade=دهم|یازدهم|دوازدهم` → 4/4/4 rows.
- [x] AC-26 [ui]: The page refreshes itself every 3 minutes and on demand: one `setInterval(() => router.refresh(), 180_000)` with cleanup, a «بروزرسانی» button that re-runs the same refresh through `useTransition` (disabled while pending), and «آخرین بروزرسانی: HH:MM» in an `aria-live="polite"` region bumped on mount and on every landing refresh. — verify: `bash -c 'f="src/app/(advising)/counselor/counselor-dashboard.vm.tsx"; grep -q "180_000" "$f" && grep -q "setInterval" "$f" && grep -q "router.refresh" "$f" && grep -q "useTransition" "$f"'` and `manual: demo — the network panel shows one /counselor request ~3 min after load, and the timestamp advances after «بروزرسانی»` — evidence: bash grep (180_000/setInterval/router.refresh/useTransition) exit 0; Playwright: exactly 1 automatic `/counselor` request at 181s; «بروزرسانی» sent 1 request and the stamp advanced ۱۰:۱۵ → ۱۰:۱۶.
- [x] AC-27 [ui]: «ریست» restores the bare URL, empties all three fields to «همه»/empty, and clears any active column filter (the table remounts on the epoch key) instead of leaving a stale hidden filter. — verify: `manual: demo — apply a grade + a column funnel, click «ریست», then confirm 10 rows, bare /counselor in the URL, «همه» in both selects and no funnel highlighted` — evidence: Playwright — column funnel to 4 rows, «ریست» → 10 rows, URL bare `/counselor`, 0 active funnels, status «همه», q empty.

## Documentation impact

- `README.md` — usage/layout: add the `/counselor` dashboard line (read-only counselor overview;
  signals list with labels; admin empty-state note).
- `docs/behaviors/counselor-dashboard.md` — **new**; `source_files`: the use case + test,
  `counselor/page.tsx`, `.vm.tsx`, `.view.tsx`, `dashboard/page.tsx`, `test-ids.ts`,
  `container.ts`, `test/fakes/counselor-dashboard.ts`, the e2e spec.
- `docs/behaviors/roles-and-access.md` — add the `/counselor` surface row (counselor-of-record
  scope; admin honest empty; rail unchanged).
- `docs/behaviors/counselor-student-snapshot.md` — update `source_files`/note: shim deleted in
  5.9, views re-pointed to `student-context`.
- `docs/plan/phases.md` — §۵.۹ row.
- CHANGELOG entry (after final approval, one line): «داشبورد read-only مشاور در `/counselor` با
  سیگنال‌های عقب‌ماندگی مشتق از داده؛ حذف shim نوعی ۵.۸».

## Open Questions (defaults stated)

1. **Route** — default `/counselor` (nothing displaced; see decision 1).
2. **"Behind" thresholds** — default: S1 = deadline < today (Iran dayKey); S3 window = 2 weeks;
   S2 = any `shortfallMinutes > 0`; S4 = any `testsTarget − testsDone > 0`. Changeable at the
   human gate; numbers live in the use case constants only.
3. **Unassigned students on the dashboard** — default: **excluded** (roster owns assignment);
   revisit if the human wants a waiting-for-assignment strip.
4. **Admin counselor-parameter view** — default: none (admin sees the honest empty state;
   `supervise:read` supervision stays on per-student pages).
5. **Group trend window** — default: no chart this phase; if a chart is later approved, the
   window is the 12-week `weeklyHistory` and `echarts` enters only then.
