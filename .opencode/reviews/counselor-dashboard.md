# Review: counselor-dashboard

Round: 1 | Diff scope: `88ff748..worktree` (tracked diff + untracked files from `git status --short`)
Effort: full · review_level: full · Contract: `docs/contracts/counselor-dashboard.md`

## Verdict

**FAIL**

## Skills loaded

`mro-code-review-checklist` (mandatory), `mr-dan-architecture`, `mr-dan-frontend`,
`mro-project-stack`, `mr-dan-form-design`, `mr-dan-testing-parity`, `mro-behavior-docs`,
`mr-dan-feature-workflow`.
Not loaded: `mro-data-model` (N/A — no schema change), `frontend-design` (N/A — no new visual
design authored; existing patterns only).

## Two-gate check

- UI gate: `approvals.ui = 2026-12-02T10:30:00Z` — **present** ✓ (`.opencode/plans/counselor-dashboard.orchestrator.json`).
- Manual smoke gate: `approvals.manual_smoke = null` — **missing** → see CRITICAL-1.
  Per the two-gate rule, sign-off is blocked regardless of code findings.

## Gate re-run (by this reviewer, full)

| Command | Result | Exit |
| --- | --- | --- |
| `pnpm typecheck` | no diagnostics | 0 |
| `pnpm lint` | 5 pre-existing warnings, 0 errors | 0 |
| `pnpm test` | 79 files, 550 tests passed | 0 |
| `pnpm build` | compiled successfully, `/counselor` in route list | 0 |
| `pnpm exec vitest run src/modules/advising/application/counselor-dashboard.test.ts` | 10 passed | 0 |
| `pnpm exec vitest run src/modules/advising/presentation/counselor-dashboard-table.test.ts` | 11 passed | 0 |
| `-t "scope"` / `-t "filter"` | 1 passed 9 skipped / 5 passed 6 skipped | 0 |
| `grep -nE "shortfall\|loggedBlocks\|deadline" …/counselor-dashboard.view.tsx` | clean | 0 |
| `node .opencode/scripts/mro-doctor.mjs` | OK, no placeholders | 0 |
| `node .opencode/scripts/mro-doctor.mjs --docs` | exit 1; 10 drift docs, **none** of this feature's docs | 1 (pre-existing) |

No evidence line in `.opencode/reviews/counselor-dashboard.tests.log` contradicts the diff
(spot-checked: shim-gone greps, test counts 10/11, lint warning count, e2e group names) → no
evidence CRITICAL. E2E was not re-run (orchestrator owns re-verification); the log records
`E2E_ENABLED=true pnpm test:e2e --workers=1` exit 0 with the four `counselor dashboard` tests green.

## Checklist

| # | Item | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | Correctness | **FAIL** | AC-16 and AC-13 not fully satisfied — MEDIUM-1, MEDIUM-2 below |
| 2 | Acceptance evidence | PASS | Every `[x]` has a `verify:`; commands/results recorded in the test log and re-run by this reviewer; no contradiction found |
| 3 | Security | PASS | Prisma parameterized `where counselorId = actor.id`; `q/status/grade` URL input validated (`parseStatus` degrades unknown → «همه»); no mutations, no secrets, no XSS sinks |
| 4 | Type safety | PASS | `pnpm typecheck` exit 0; casts are narrow and documented (pager `as Pager`, `value as StatusFilter`); no `any` |
| 5 | Test coverage | PASS | 10 application + 11 presentation + 4 e2e + architecture test cover scope, thresholds S1–S5, failed block, filters, sort, URL, nav order; note: add a test with the MEDIUM-1 fix |
| 6 | Project rules | PASS | Triad present, `page.tsx` 36 lines, application never imports infrastructure, composition root only in `container.ts`, architecture test updated (26 pages) and green; LOWs noted below |
| 7 | Documentation | PASS | README `/counselor` line, «داشبورد مشاور» section and access table verified against the repo (route exists, behavior-doc link resolves, `UI_MOCK` already documented); no new commands/deps; `CHANGELOG.md` untouched |
| 8 | Behavior doc freshness | PASS | `docs/behaviors/counselor-dashboard.md` exists, `last_verified: 2026-12-02` (= diff date), all `source_files` exist; one dead path in an edited line of `roles-and-access.md` → LOW-2 |
| 9 | Skills | PASS | All applicable skills loaded (list above) and used for the review |
| 10 | Do NOT check (syntax/style/type/unit pass) | N/A | Owned by lint/typecheck/test suite; only reported as informational |

## Acceptance evidence (27 ACs + human rule)

| Criterion | Verify command | Evidence present? | Verdict |
| --- | --- | --- | --- |
| AC-1 UI mock + fakes | `manual:` + `approvals.ui` | yes (timestamp above); container builds the **real** use case over fake ports (`container.ts` `buildCounselorDashboardMock`), no fixture import in any view (grep clean) | CLOSED |
| AC-2 scope | `-t "scope"` | yes (log #5, re-run: 1 passed) | CLOSED |
| AC-3 foreign/admin e2e | `E2E_ENABLED=true … -g "counselor dashboard"` | yes (log #16: 4 tests green; code path traced) | CLOSED (see LOW-3 edge) |
| AC-4 S1 | `-t "S1"` | yes (log #6) | CLOSED |
| AC-5 S2 | `-t "S2"` | yes (log #7) | CLOSED |
| AC-6 S3 | `-t "S3"` | yes (log #8) | CLOSED |
| AC-7 S4 | `-t "S4"` | yes (log #9) | CLOSED |
| AC-8 S5 | `-t "S5"` | yes (log #10) | CLOSED |
| AC-9 failed block | `-t "failed block"` | yes (log #11; view copy at `counselor-dashboard.view.tsx:140`) | CLOSED |
| AC-10 no actions/echarts | `bash -c '! ls … && ! grep -q echarts'` | yes (re-run: no actions file, no echarts) | CLOSED |
| AC-11 shim deleted | grep + `test ! -f` | yes (0 matches; file gone; all 5 view files import from `student-context`) | CLOSED |
| AC-12 full gate | `pnpm typecheck && lint && test && build` | yes (re-run: all exit 0) | CLOSED |
| AC-13 five columns / aria-labels | `manual:` | partial (log #21: headers + «ندارد» label) — **blockFailed cell has no aria-label** | **OPEN** → MEDIUM-2 |
| AC-14 column filters AND | `-t "column filter"` | yes (log #12) | CLOSED |
| AC-15 name search AND | `-t "name search"` | yes (log #12) | CLOSED |
| AC-16 10/page, filter resets page 1 | `manual:` + `-t "builds filter URLs"` | URL-apply path yes (log #17); **funnel path does not reset `page`** | **OPEN** → MEDIUM-1 |
| AC-17 default/tie-break sort | `-t "sort"` | yes (log #12) | CLOSED |
| AC-18 ResponsiveTable under md | grep | yes (re-run) | CLOSED |
| AC-19 overview cards + scope | `-t "overview summary"` | yes (log #12) | CLOSED |
| AC-20 no inert control | `manual:` | yes (log #23) | CLOSED (see LOW-5 edge) |
| AC-21 keyboard funnel / RTL | `manual:` | yes (log #22) | CLOSED |
| AC-22 filter bar parity | grep ids/FormSheet/min-h-11 | yes (re-run: all present) | CLOSED |
| AC-23 URL is filter state | `-t "filter"` | yes (logs #12/#17) | CLOSED |
| AC-24 stat cards link filters | grep | yes (re-run: OVERVIEW_LINK, `status: "any"`, `status: "S5"`, `focus-visible`) | CLOSED |
| AC-25 grade filter | `-t "grade filter"` | yes (log #12) | CLOSED |
| AC-26 3-min refresh + button + aria-live | grep + `manual:` | yes (re-run: `180_000`, `setInterval`, `router.refresh`, `useTransition` all in vm) | CLOSED |
| AC-27 reset restores bare URL | `manual:` | yes (log #23: «ریست» →10 at bare `/counselor`; epoch key in view:493) | CLOSED |
| **Human rule: no visible `S1`…`S5`** | grep + log #20 | yes (view: only color/URL/aria-branch references; Playwright copy check: 0 tokens) | **PASS** |

**AC totals: 25 CLOSED · 2 OPEN (AC-13, AC-16).**

## Findings

### CRITICAL

- `.opencode/plans/counselor-dashboard.orchestrator.json:83` — `approvals.manual_smoke` is `null`;
  the two-gate rule requires a real human smoke before a `full` review can be signed off, and green
  tests are not approval. — **smallest fix:** human runs `pnpm dev`, smoke-tests `/counselor`
  (filters, column funnels, refresh button + timer, mobile «فیلتر» sheet, empty and `UI_MOCK_FAIL=1`
  states), records the timestamp in `approvals.manual_smoke`.

### HIGH

- None.

### MEDIUM

1. `src/app/(advising)/counselor/counselor-dashboard.view.tsx:501-507` (with
   `counselor-dashboard.vm.tsx:128`) — **AC-16 not satisfied:** a column-funnel change only calls
   `onAlertFiltersChange`; the URL `page` is never reset to 1. antd only clamps `current` to the
   last page (`antd/es/table/hooks/usePagination.js:34`), so from page 3 of a 3-page list narrowed
   to 2 pages the user stays on page 2, not page 1. The URL-apply path does reset
   (`buildFilterUrl` omits `page` when 1) — that is what the `-t "builds filter URLs"` evidence
   covers; the funnel path has no evidence and no implementation. — **smallest fix:** in the
   `extra.action === "filter"` branch also call `onPageChange(1)` (pushes `buildFilterUrl(BASE_PATH,
   filters, 1)`; the table key and `alertFilters` are unaffected, so the antd funnel state survives).

2. `src/app/(advising)/counselor/counselor-dashboard.view.tsx:65-67` — **AC-13 literal gap plus
   table/card disagreement:** the `blockFailed` early-return renders «—» with **no `aria-label`**
   (AC-13 requires a text `aria-label` on every «—» cell), and it hides counts the model keeps —
   `counselor-dashboard.test.ts:386-390` asserts `alerts: [{signal:"S4",count:40}]` with
   `blockFailed: true`, while `summarize` (`counselor-dashboard-table.ts:223`) counts that 40 into
   the overview cards. Result: cards include the row's S4 total while every cell of that row shows
   dashes. — **smallest fix:** render `count` when `> 0` (alerts only ever derive from blocks that
   succeeded — `deriveStudentAlerts` skips failed blocks) and give the unknown «—» an honest
   `aria-label` (e.g. «ناموفق»); ideally surface *which* block failed so a failed homework read
   never shows «ندارد» for S1.

3. `src/modules/advising/application/counselor-dashboard.ts:140-143` — serial await of the full
   `GetStudentContextUseCase` per student, up to `DASHBOARD_LIMIT` 50, repeated every 180 s by the
   auto-refresh. The context read loads nutrition/freeTime/exams/grades the dashboard never shows
   (~10 queries × 50 students, sequential) → potential multi-second TTFB at a full roster
   (**not measured** in this review). Contract-shaped (the contract mandates
   `Pick<GetStudentContextUseCase, "execute">`), so flagged as a risk, not a contract breach. —
   **smallest fix:** parallelize with a small bounded concurrency, or add a scoped context read
   covering only homework/plan/weeklyHistory; at minimum measure TTFB with a 50-student roster
   before relying on the 3-minute refresh.

### LOW

1. `src/app/(advising)/counselor/page.tsx:31` — `Number(sp.page) || 1` accepts `-1` and `2.5`;
   antd slices with the raw `current` (`antd/es/table/InternalTable.js:324`), so `?page=2.5` with 15
   rows yields `slice(15, 25)` → empty table though rows exist (and `?page=-1` → `slice(-20,-10)`).
   Repo precedent already clamps: `groups.ts:110` uses `Math.max(1, Number(...) || 1)`. —
   **smallest fix:** `page: Math.max(1, Math.floor(Number(sp.page) || 1))`.

2. `docs/behaviors/roles-and-access.md:3` (and `:170`) — the `source_files` line **this diff
   edited** still names non-existent `src/app/(advising)/schedule/schedule.actions.ts` (the dir
   contains `school-program.actions.ts` and `study-log.actions.ts`). — **smallest fix:** replace
   the entry with the two real action files. (Also softens the test-log's "10 unrelated docs"
   claim: this dead path lives in a doc the feature touched, though it was carried over, not
   introduced.)

3. `src/app/(advising)/counselor/counselor-dashboard.view.tsx:305-313` +
   `docs/behaviors/counselor-dashboard.md:25-27` + README access table — the admin empty state
   shows the «مدیریت دانش‌آموزان» roster link, and `groups.ts:85` lets any `group:manage` holder
   (admin included) set `counselorId = actor.id`. An admin who assigns students then sees **rows**
   on `/counselor`, contradicting the absolute claims "the ownership filter leaves zero students"
   and README "200 (خالی)". Ownership-consistent (own students only, no foreign leak; the fresh-admin
   e2e stays green). — **smallest fix:** soften the two doc sentences ("…unless the admin has been
   recorded as counselor of record via roster assignment") or exclude admin from roster assignment.

4. `src/app/(advising)/counselor/counselor-dashboard.view.tsx:34` — scope text «همهٔ دانش‌آموزان
   من» while the use case caps at `DASHBOARD_LIMIT = 50`
   (`src/modules/advising/application/counselor-dashboard.ts:26`); a >50 roster silently truncates
   under an "all students" claim (cap documented only in the behavior doc). — **smallest fix:**
   adjust the scope copy or surface the cap.

5. `src/app/(advising)/counselor/counselor-dashboard.view.tsx:381-393` +
   `counselor-dashboard.vm.tsx:60-63` — a stat-card click whose href equals the current URL with an
   active column funnel changes nothing (no key/dependency change → no remount → antd funnel
   survives), a narrow AC-20 inert-control edge (same-URL re-click of any card also leaves rows
   unchanged by design). — **smallest fix:** bump `tableEpoch` on card navigation (key change clears
   the funnel), or document the AND semantics.

6. `src/app/(advising)/counselor/counselor-dashboard.view.tsx:296` — `useState(filterOpen)` lives
   in a `.view.tsx`, violating "vm owns hooks, view owns markup only"
   (`mr-dan-frontend`/`mr-dan-form-design`); `test/architecture.test.ts` does not enforce it and 5
   pre-existing views also use hooks → repo-wide drift, not a new breakage. — **smallest fix:**
   lift `filterOpen` into the vm (~10 lines of props) or record the drift in the skill.

7. `src/app/(advising)/counselor/counselor-dashboard.view.tsx:410-416,460-478` — the mobile
   «فیلتر» button and the FormSheet «اعمال»/«ریست» buttons have no registry `data-testid`
   (`mr-dan-form-design`: every interactive element gets an id from `src/constants/test-ids.ts`);
   desktop controls do. — **smallest fix:** add ids to `TEST_IDS.COUNSELOR_DASHBOARD` and use them.

## Deferrals

- None (0 deferred; 27/27 ACs claimed confirmed by the orchestrator).

## Sign-off

**SIGN-OFF: NOT SIGNED OFF** — CRITICAL-1 (manual smoke gate null) blocks sign-off, and AC-13 /
AC-16 remain OPEN (MEDIUM-1, MEDIUM-2). Recommended round-2 order: human smoke → MEDIUM-1 →
MEDIUM-2 → re-run the gate.
