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
- `src/app/(advising)/counselor/page.tsx` — thin: `getContainer()` → use case → vm (≤40 lines).
- `src/app/(advising)/counselor/counselor-dashboard.vm.tsx` — view model: groups, counts, labels.
- `src/app/(advising)/counselor/counselor-dashboard.view.tsx` — markup + states.
- `src/app/(advising)/dashboard/page.tsx` — counselor redirect → `/counselor` (one line).
- `src/constants/test-ids.ts` — `COUNSELOR_DASHBOARD_*` entries.

**Pattern & accessibility (numbers-heavy dashboard):**
- Per-student **card list** (antd `List` of cards, not a wide table) — a dashboard of small
  numbers reads as cards; the per-student alert chips carry `aria-label` with count + label.
- Status is text label + count + icon, **never colour alone**.
- Mobile (`<768px`): cards stack vertically; no horizontal scroll; tap targets ≥44px.
- Focus order = DOM order (cards → chips → links); every link is keyboard reachable with a
  visible `:focus-visible` ring.

**Persian copy intent (exact, no lorem):**
- no students: «هنوز دانش‌آموزی به گروه شما اضافه نشده است» + link to `/counselor/students`.
- student with no plan: chip «پلن مطالعه ندارد».
- failed block on a card: «خواندن اطلاعات عقب‌ماندگی این دانش‌آموز ناموفق بود» — the card stays,
  other students unaffected (per-block honest failure, never an empty list).
- loading: skeleton cards; error: page-level honest error via `AppError` mapping.

**Human demo checkpoint (blocking):** `UI_MOCK=1 pnpm dev` (and `UI_MOCK_EMPTY=1`) → open
`/counselor` as counselor: populated, empty, and per-card-failure states visible; RTL and mobile
screenshot; **written human approval** before Stage Backend. No DB write, no migration, no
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
  homework/weekly block → `blockFailed`, card stays with honest copy; roster at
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
- `tests/e2e/access-control.spec.ts` — new group `"counselor dashboard"`: counselor of two
  students sees exactly their cards; foreign counselor direct-nav sees no cards; admin sees the
  empty state and no write controls; no mutation anywhere (no form submit exists to click).

## Acceptance Criteria

- [ ] AC-1 [ui]: When the UI gate is demoed with `UI_MOCK=1 pnpm dev`, the counselor opens `/counselor` and sees populated cards, and with `UI_MOCK_EMPTY=1` the honest empty state — via the real use case behind fakes, never a fixture import in a view. — verify: `manual: written approval + screenshot recorded in the demo note`
- [ ] AC-2 [backend]: When a counselor with 2 own students and 1 foreign student opens `/counselor`, only their 2 students are listed. — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "scope"`
- [ ] AC-3 [backend]: When a foreign counselor direct-navigates to `/counselor`, they see zero student cards, and an admin sees the empty state with no write controls. — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/access-control.spec.ts -g "counselor dashboard"`
- [ ] AC-4 [backend]: When a homework row has `completedAt == null` and `deadline < today`, an S1 alert with count ≥ 1 is derived for that student (deadline = today does not alert). — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S1"`
- [ ] AC-5 [backend]: When a subject row has `shortfallMinutes > 0`, an S2 alert is derived; `shortfallMinutes == 0` alerts nothing. — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S2"`
- [ ] AC-6 [backend]: When any of the last 2 Iran weeks has `loggedBlocks == 0` (with a plan), an S3 alert is derived; 2 fully-logged weeks do not. — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S3"`
- [ ] AC-7 [backend]: When `testsTarget > testsDone`, an S4 alert is derived with the exact gap. — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S4"`
- [ ] AC-8 [backend]: When `context.plan.plan === null`, an S5 counselor-side alert is derived for that student. — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "S5"`
- [ ] AC-9 [backend]: When a block read fails, the student's card shows the honest Persian failure copy and other students' cards are unaffected (never a swallowed empty list). — verify: `pnpm vitest run src/modules/advising/application/counselor-dashboard.test.ts -t "failed block"`
- [ ] AC-10 [backend]: The dashboard has no mutation and no dead control: no `*.actions.ts` under `src/app/(advising)/counselor/`, and `echarts` is absent from `package.json`. — verify: `bash -c '! ls "src/app/(advising)/counselor"/*.actions.ts 2>/dev/null && ! grep -q echarts package.json'` (exits 0 when neither exists; nonzero if either does)
- [ ] AC-11 [backend]: When the shim is removed, all 5 view files import `StudentSnapshotView` types from `@/modules/advising/application/student-context` and `application/student-snapshot.ts` no longer exists. — verify: `bash -c 'grep -rn "application/student-snapshot" src/ | grep -v student-context; test ! -f src/modules/advising/application/student-snapshot.ts'`
- [ ] AC-12 [backend]: The full gate is green. — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`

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
