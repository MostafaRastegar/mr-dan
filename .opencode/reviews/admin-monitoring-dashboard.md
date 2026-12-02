# Review: admin-monitoring-dashboard

Round: 1 | Diff scope: working tree on top of `e826a83` (untracked files included; `.vscode/` ignored)

## Verdict

**Round 2: SIGN-OFF: SIGNED OFF (technical) — pending human manual_smoke.** Round 2 reviewed only the Amendment-2 delta (supervision block): all four amendment ACs verify, no CRITICAL/HIGH/MEDIUM/LOW findings. The round-1 manual-smoke CRITICAL (`approvals.manual_smoke` null) remains the human's signature and is not a technical blocker.

Round 1 (for history): NOT SIGNED OFF — one CRITICAL process gate: `approvals.manual_smoke` is still null (AC-10 human smoke on the real backend never recorded). The code itself was clean: 0 HIGH, 1 MEDIUM (a vacuous AC verify command), 1 LOW (coverage denominator edge) + 1 informational LOW (raw provider error strings, documented). Round-1 MEDIUM and LOW were fixed and verified in fix round 1.

## Checklist

| #   | Item                    | Verdict | Evidence                                                                                                       |
| --- | ----------------------- | ------- | -------------------------------------------------------------------------------------------------------------- |
| 1   | Correctness             | PASS    | adapter 3 read-only aggregates match contract; `prisma-admin-metrics.ts:13-57`; use case `Promise.all` isolation `admin-dashboard.ts:57-62`; vm state machine `admin-dashboard.vm.tsx:21-45` |
| 2   | Acceptance evidence     | FAIL    | AC-10 `manual:` has no recorded run (`orchestrator.json` `approvals.manual_smoke: null`); AC-6's verify command runs 0 tests (see MEDIUM). Others CLOSED below. |
| 3   | Security                | PASS    | gate `requireCapability("user:read")` in `page.tsx:5`; zero writes in `src/app/admin/dashboard/**` (no `.actions.ts`, no `use server`, no prisma call — grep clean, AC-3 command exit 0); aggregates only, no per-student rows |
| 4   | Type safety             | PASS    | `pnpm typecheck` exit 0 recorded in test log line 8; no `any`/cast in new files; port returns explicit `Role` via `toRole` |
| 5   | Test coverage           | PASS    | unit (4 tests: aggregation, rag passthrough, limit/failedCount, per-block isolation, empty DB) + integration (role counts, `startedAt desc`, limit, status filter) + e2e (4 access tests); core logic covered, no getter/constant tests |
| 6   | Project rules           | PASS    | layers hold (domain port ← application use case ← infrastructure adapter ← container only); triad `page/.server/.vm/.view` present; `test/architecture.test.ts` matrix entry added; no schema/migration/dependency change; CHANGELOG untouched |
| 7   | Documentation           | PASS    | README pages bullet + admin section + matrix row match the actual guards and the e2e group; phases §۵.۱۰ row mirrors the ۵.۹ format (header, bullets, **دروازه**, **پلن** link) |
| 8   | Behavior doc freshness  | PASS    | `docs/behaviors/admin-dashboard.md` `last_verified: 2026-12-02` (= diff date); all 19 `source_files` exist (loop over the list: no MISSING) and cover every created/modified file |
| 9   | Skills                  | PASS    | loaded `mro-code-review-checklist`, `mr-dan-architecture`, `mr-dan-testing-parity`; layer rules and integration-test conventions (namespaced rows, DB-down skip) visibly followed |
| 10  | Do NOT check (lint/tsc) | N/A     | owned by the automatable tools; recorded exit 0, not re-run |

## Acceptance evidence

| Criterion | Verify command | Evidence present? | Verdict |
| --------- | -------------- | ----------------- | ------- |
| AC-1 | `manual: pnpm dev with mock flags` | `approvals.ui = 2026-12-02T15:35:00Z` (human approved the three states); smoke screenshots from the UI stage | CLOSED (human-approved manual) |
| AC-2 | `playwright … -g "admin dashboard"` | test log line 17: exit 0, 4 passed (admin 4 sections + nav, student → `/profile`, counselor → `/profile`, operator renders) | CLOSED |
| AC-3 | `bash -c 'ls …actions.ts; grep "use server"; test $? -eq 1'` | re-run this round: exit 0, no output (no action file, no `use server`, no write call in the route dir) | CLOSED |
| AC-4 | `vitest … -t "role and coverage"` | test log line 12 (full `pnpm test` exit 0 runs it); title `aggregates role and coverage and passes rag stats through untouched` contains the filter; asserts `toEqual` on role/coverage/rag including cache+upstream | CLOSED |
| AC-5 | `vitest … -t "failed ingestion"` | test log line 12; title `reports failed ingestion count and asks the port for the recent 5` contains the filter; asserts `asked === 5`, `failedCount`, `recent.length`; `startedAt desc` + `limit` proven by the integration test (log line 13, exit 0, 2 tests) | CLOSED |
| AC-6 | `vitest … -t "failed block"` | command re-run this round: **0 tests executed** (`4 skipped`, exit 0) — no test title contains `failed block`. Behavior itself IS covered by `keeps the other blocks when one block fails` inside the full run (log line 12) | CLOSED (behavior), see MEDIUM-1 |
| AC-7 | `grep -n "Promise.all" …admin-dashboard.ts` | `admin-dashboard.ts:57` top-level `Promise.all` over the four blocks; adapter also parallelizes (`prisma-admin-metrics.ts:23`, `:40`) | CLOSED |
| AC-8 | `grep -n "NAV_DAYOUT…"` → `NAV_DASHBOARD` in layout + registry | `src/app/admin/layout.tsx:18-23` (label «داشبورد نظارتی», `capability: "user:read"`, filtered by the layout's `hasCapability`) + `src/constants/test-ids.ts:56`; nav visibility asserted in e2e | CLOSED |
| AC-9 | `pnpm typecheck && lint && test && build` | test log lines 8, 9, 12, 14: all exit 0 (81 files / 558 tests; first run's failure and fix recorded honestly) | CLOSED |
| AC-10 | `manual: admin login → compare with /api/admin/stats + psql` | none: `approvals.manual_smoke: null` | **OPEN — CRITICAL-1** |

## Findings

### CRITICAL

- `.opencode/plans/admin-monitoring-dashboard.orchestrator.json:91` (`approvals.manual_smoke`) — AC-10 human smoke on the real backend was never recorded: no admin login, no `/admin/dashboard` vs `GET /api/admin/stats` comparison, no live non-admin redirect re-check. Green unit/e2e runs are not this approval (same gate as 5.9). — smallest fix: human runs `pnpm dev`, logs in as admin, compares the four counters against `/api/admin/stats` and a `psql` count, re-checks the student redirect, and the Orchestrator writes the timestamp into `approvals.manual_smoke`.

### HIGH

- none.

### MEDIUM

- `src/modules/advising/application/admin-dashboard.test.ts:75` — AC-6's verify command `vitest … -t "failed block"` matches no test title; measured this round: `1 skipped (1 file) / 4 skipped (4 tests)`, exit 0, i.e. the recorded verify command is vacuously green (it would stay green even if the isolation test were deleted). Smallest fix: rename the test to `keeps the other blocks when one block fails (failed block isolation)` so the AC's filter actually selects it (or update the AC verify string — but the AC text is not mine to edit).

### LOW

- `src/modules/advising/infrastructure/prisma-admin-metrics.ts:27` — `studentExamResult.groupBy({ by: ["studentId"] })` counts distinct user ids of *any* role, while the denominator at `:26` counts only `role = "student"`, so the rendered line «X از Y دانش‌آموز» can show X > Y (the `Progress` bar is clamped to 100%). Two reachability paths, both verified this round: (a) a promoted former student keeps their rows; (b) `SaveExamResultUseCase` is self-write only (`study-profile.ts:147-148`) but guards on `profile:write`, which **all four roles hold** (`capabilities.ts:49,67,74,87`), and `saveExamResultAction` (`study-profile.actions.ts:57`) requires only a session — so a counselor/admin/operator can create their own `StudentExamResult` via the profile card. (The exams-page path is student-only via `exam:write`, `exam-entry.ts:150`; `withGrades`/`withTests` are likewise student-gated via `grade:write`/`goal:write`.) Smallest fix: add `where: { student: { role: "student" } }` to the `:27` `groupBy` (or all three for symmetry). Not urgent: wrong number on an admin-only page, no data or security impact.

### LOW (informational)

- `src/app/admin/dashboard/admin-dashboard.view.tsx:345-350` — raw provider `error` strings from failed ingestion runs are rendered verbatim (documented as a known limit in the behavior doc). Accepted for an admin-only page; no internal paths/queries leak from our own code.

## Deferrals

- AC-1 / AC-10 are `manual:` by design; AC-1 accepted by human (`approvals.ui`), AC-10 pending (`manual_smoke` null → CRITICAL-1, not deferred by this reviewer).
- Operator visibility, no auto-refresh, no chart, `AdminMetricsBlock<T>` wrapper, `loading.tsx` + architecture-matrix entry: human-approved decisions, not flagged.

## SIGN-OFF

NOT SIGNED OFF — blocked solely on CRITICAL-1 (`approvals.manual_smoke` null). Everything else verified: 0 HIGH, 1 MEDIUM (fix the AC-6 test title so its verify command is not vacuous), 1 LOW (coverage denominator: exam-result rows of any role counted against a student-only denominator) + 1 informational LOW. Final counts: **CRITICAL 1 · HIGH 0 · MEDIUM 1 · LOW 2**. Re-review can be a delta check on those two lines plus the smoke timestamp. `secret-audit` re-run at sign-off: clean.

---

## Round 2

Round: 2 of max 2 | Diff scope: Amendment-2 delta only (supervision block) on top of the round-1 fixed state.

Skills loaded: `mro-code-review-checklist`, `mr-dan-architecture`, `mr-dan-testing-parity`. Round-1 findings were fixed and verified in fix round 1; not re-litigated here. Gate not re-run (implementer evidence in `.opencode/reviews/admin-monitoring-dashboard.tests.log`).

### Amendment ACs (round 2)

| Criterion | Verify command | Evidence | Verdict |
| --------- | -------------- | -------- | ------- |
| AC-11 supervision gaps | `vitest run …admin-dashboard.test.ts -t "supervision gaps"` | test log: exit 0, 1 passed / 7 skipped; asserts gap counts, zero-counselor case, empty DB | CLOSED |
| AC-12 counselor table | `… -t "counselor table" && grep -c "GetStudentContextUseCase" …admin-dashboard.ts \| grep -qx 0` | test log: exit 0, 2 passed / 6 skipped (join, sort, flag, tie-breaks); grep half re-run this round: count 0, exit 0 | CLOSED |
| AC-13 real Postgres | `vitest run test/advising/admin-metrics-integration.test.ts -t "supervision"` | test log: exit 0, 1 passed / 3 skipped in the **actual** file `admin-dashboard-integration.test.ts` (plan's `admin-metrics-integration.test.ts` path does not exist — known, Orchestrator-ordered deviation; graceful-skip pattern present) | CLOSED (deviation noted) |
| AC-14 section renders | `playwright test tests/e2e/access-control.spec.ts -g "admin dashboard"` | test log: exit 0, 4/4 passed; the admin test asserts `TEST_IDS.ADMIN.DASHBOARD_SUPERVISION` visible (cards + table inside the section) | CLOSED |

### Scrutiny (round 2)

| # | Item | Verdict | Evidence |
| --- | ----- | ------- | -------- |
| 1 | No double-counting | PASS | `prisma-admin-metrics.ts`: `studentsWithoutCounselor` from the `counselorId === null` group only; `studentsWithoutPlan` sums **only** non-null groups, so an unassigned student is never in both counters (integration case: `studentsWithoutCounselor +1`, `studentsWithoutPlan +1` for three created students, exit 0) |
| 2 | Sort determinism | PASS | `admin-dashboard.ts:sortCounselors` sorts a **copy** (`[...rows].sort`) with `studentsWithoutPlan desc → studentCount desc → fullName asc ("fa")`; tie-break covered by unit test (`a` before `b`, `c` before `d`) |
| 3 | Block isolation | PASS | supervision is its own `block()` arm inside the single top-level `Promise.all`; `failSupervision` throws only that source — unit tests assert supervision-failed → other four ok and ingestion-failed → supervision ok (both selected by `-t "failed block"`, 2 passed) |
| 4 | Read-only invariant | PASS | new adapter code is `groupBy`/`findMany`/`count` only — grep for `create\|update\|delete\|upsert` in `prisma-admin-metrics.ts` returns nothing; no action file, no `use server` in the route dir (round-1 AC-3 command still exits 0) |
| 5 | Round-1 MEDIUM stays fixed | PASS | test log Amendment-2 run: `-t "failed block"` → exit 0, **2 passed** (was 0 executed in round 1); the filter now selects the isolation tests |

### Findings (round 2)

**CRITICAL:** none. **HIGH:** none. **MEDIUM:** none. **LOW:** none.

Round-1 informational LOW (raw provider `error` strings rendered on the admin-only page) is unchanged and documented as a known limit in `docs/behaviors/admin-dashboard.md`; the round-1 coverage-denominator LOW was fixed in fix round 1 (verified: `test:unit` 473, integration 4/4).

### Deferrals

- AC-10 `manual:` human smoke — `approvals.manual_smoke` null; the human's signature, not a technical blocker for this round.
- AC-1/AC-13 manual paths: AC-1 approved at the UI gate (`approvals.ui`); AC-13's verify path deviation is the Orchestrator's stated decision.

### SIGN-OFF

SIGN-OFF: SIGNED OFF (technical) — pending human manual_smoke. Round-2 counts: CRITICAL 0 · HIGH 0 · MEDIUM 0 · LOW 0.
