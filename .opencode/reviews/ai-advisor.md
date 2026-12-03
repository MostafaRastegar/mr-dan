# Review — ai-advisor (۵.۱۱)

Round: 1 of 2 | Diff scope: whole 5.11 working-tree delta on top of `a81f3eb`
(uncommitted + `dfe3d5e` docs commit) — migration, schema, application/
infrastructure/domain, five screen triads, fakes, tests, docs.

Skills loaded: `mro-code-review-checklist`, `mr-dan-architecture`,
`mr-dan-testing-parity` (max 3, as instructed).

## Verdict

CHANGES REQUIRED (round 2 — see `## Round 2`; round-1 verdict line kept below as history)

Round 1 verdict: CHANGES REQUESTED

## Checklist

| #   | Item                    | Verdict | Evidence                                                                                     |
| --- | ----------------------- | ------- | -------------------------------------------------------------------------------------------- |
| 1   | Correctness             | FAIL    | AC-2: verify grep returns 2, not 0 — `counselor/requests/requests.server.tsx:3,19` (see HIGH) |
| 2   | Acceptance evidence     | PASS    | All 16 ACs carry `verify:`; `.opencode/reviews/ai-advisor.tests.log` records the full gate; selector titles match test titles |
| 3   | Security                | PASS    | `assertCounselorOfStudent` (`planning-access.ts:66-76`) on generate/transition; batch owner filter `ai-advisor.ts:343-344`; no secrets; latent MEDIUM noted |
| 4   | Type safety             | PASS    | typecheck 0 / lint 0 recorded; `grep ': any\|as any\|@ts-ignore'` over new files → 0 matches   |
| 5   | Test coverage           | PASS    | apply/failure/owner/batch/lifecycle/stats behavior tests; ZWNJ+Arabic-digit test pins the parser fix; selectors `-t` all match ≥1 title |
| 6   | Project rules (AGENTS)  | PASS    | no scheduler/new keys; architecture test 16/16 green; real-time file ordering puts UI triads before schema+migration (recorded approval timestamps carry mixed TZs — L4) |
| 7   | Documentation            | PASS    | README 5.11 section accurate (routes/batch/no-new-env verified against repo); CHANGELOG untouched |
| 8   | Behavior doc freshness   | FAIL    | `last_verified: 2026-12-03` and existing ✓, but `source_files` incomplete — MEDIUM-2         |
| 9   | Skills                   | PASS    | 3 named skills loaded and applied; no conflict with AGENTS.md                                |
| 10  | Do NOT check (lint/tsc/unit pass-fail) | N/A | Not reviewed as findings; taken from recorded gate (informational only)                     |

## Acceptance evidence

| Criterion | Verify command | Evidence present? | Verdict |
| --------- | -------------- | ----------------- | ------- |
| AC-1 [ui] | `manual:` UI demo | `approvals.ui = 2026-12-03T10:30:00Z`, AC marked HUMAN-APPROVED/closed by orchestrator | PASS (human-closed) |
| AC-2 [ui] | grep of 3 paths → 0 | reviewer-run: returns **2** | **FAIL** |
| AC-3 [ui] | `vitest run test/advising/review-queue-query.test.ts` | test log `test=0`; file present, 3 tests, titles match | PASS |
| AC-4 [ui] | `vitest run test/architecture.test.ts` | test log `architecture=0` (16 tests) | PASS |
| AC-5 [backend] | `prompt-mapper.test.ts -t "stable prompt"` | log `test=0`; titles at `prompt-mapper.test.ts:89,102` | PASS |
| AC-6 [backend] | `prompt-mapper.test.ts -t "missing"` | titles `:110,:127` incl. Persian-message assertion via `toActionError` | PASS |
| AC-7 [backend] | `plan-model-adapter.test.ts -t "cause"` | titles `:44,:53,:64,:79`; `cause` asserted on 500/network/abort/missing-key | PASS |
| AC-8 [backend] | no-key suite | log `ac8-no-key=0`, 5 files / 30 tests | PASS |
| AC-9 [backend] | `ai-advisor.test.ts -t "apply"` | titles `:202,:237` (exactly-once, regeneration appends) | PASS |
| AC-10 [backend] | `ai-advisor.test.ts -t "no write"` | titles `:261,:289` | PASS |
| AC-11 [backend] | `ai-advisor.test.ts -t "owner"` | titles `:308,:328` | PASS |
| AC-12 [backend] | `ai-advisor.test.ts -t "batch"` | titles `:372,:400,:422,:441` | PASS |
| AC-13 [backend] | `review-request.test.ts -t "lifecycle"` | titles `:159,:178,:227,:254,:299` | PASS |
| AC-14 [backend] | `review-request.test.ts -t "stats"` | title `:309`, per-scope counts over Iran-week boundary | PASS |
| AC-15 [backend] | `prisma migrate status` | log `migrate-status=0`, 11 migrations incl. the new dir | PASS |
| AC-16 [manual] | `manual:` real-backend smoke | `approvals.manual_smoke = null` | **pending human manual_smoke** |

## Findings

### CRITICAL

- (none — AC-16 `manual_smoke = null` is recorded as *pending*, not CRITICAL,
  per this round's handoff instruction ("do not count it against the technical
  verdict… like the 5.10 precedent"); it blocks final sign-off separately.)

### HIGH

- `src/app/(advising)/counselor/requests/requests.server.tsx:3` and `:19` — AC-2's
  verify command (`grep … "src/app/(advising)/counselor/requests" … | grep -v actions | wc -l`)
  returns **2**, not 0: this new component imports and calls `getContainer()` itself.
  The criterion is violated both literally (command) and by prose ("no new
  view/component self-wires a … container"). — Smallest fix: extract the container
  read into a plain data helper *outside* the three grepped paths, e.g.
  `src/app/(advising)/counselor/review-queue.read.ts` (the `student-detail.read.ts`
  idiom), have `requests.server.tsx` call it — grep then yields 0 and the component
  no longer self-wires. (Alternative only with the human's approval: amend AC-2's
  command to scope `--include='*.view.tsx' --include='*.vm.tsx'`, since the same
  `.server.tsx` pattern is pre-existing — `counselor-dashboard.server.tsx` at
  `a81f3eb` — and returns 0 under that scope.)

### MEDIUM

- `src/modules/advising/infrastructure/prisma-review-request-repository.ts:106-109` —
  `{ ...scopeWhere(scope), ...(query.studentId ? { studentId: … } : {}) }`: a
  `studentId` argument **overwrites** the student scope's own `studentId` filter,
  so a future caller passing `{scope:{kind:"student"}, studentId:"other"}` would
  read another student's rows. Not reachable today (no student-reachable entry
  passes `studentId`; the only caller, `student-detail.read.ts:50-52`, is behind the
  `getStudentContext` ownership rail), so no exploit path in this diff — but the
  ownership filter can be silently bypassed by a later caller. — Smallest fix:
  apply the `studentId` argument only when `scope.kind !== "student"`.
- `docs/behaviors/ai-advisor.md` + `docs/behaviors/plan-review-requests.md` front
  matter — `source_files` omits touched UI files. Advisor doc misses:
  `src/app/(advising)/counselor/counselor-dashboard.server.tsx`,
  `src/app/(advising)/counselor/page.tsx`,
  `src/app/(advising)/counselor/_components/batch-generate.vm.tsx` and
  `batch-generate.view.tsx`. Review-requests doc misses:
  `src/app/(advising)/counselor/counselor-dashboard.view.tsx` (ReviewStatsCard),
  `src/app/admin/dashboard/admin-dashboard.view.tsx` +
  `admin-dashboard.vm.tsx` (admin stats block), and
  `src/app/(advising)/counselor/students/[studentId]/counselor-student.view.tsx`
  (section mount). Docs are fresh (`last_verified: 2026-12-03`) but the freshness
  doctor cannot track the unlisted files. — Smallest fix: add those paths to both
  front-matter lists.

### LOW

- `src/server/container.ts:251-257` — comments say `reviewRequests`/`batchGeneration`
  are "Null until Stage Backend…" / "Null outside UI_MOCK=1", but after this diff
  both are always non-null; the `if (!review)` / `if (!batch)` guards in
  `review-request.actions.ts:31-32`, `counselor.actions.ts:24` are dead branches.
  Comment/type cleanup only.
- `src/modules/advising/application/ai-advisor.ts:162-175` — `replacePlanEntries`
  runs *outside* the model/parse try/catch: if the plan write fails no `failed`
  row is recorded (batch still reports it), and if `proposals.create` fails *after*
  a successful replace the plan changed with no audit row. Contract documents the two
  steps separately, so this is within contract; noting the partial-failure asymmetry.
- `docs/contracts/ai-advisor.md` — no per-item `verify:` fields; verification lives in
  a trailing `## Verification` command list (7 commands covering the plan's
  per-item `verify:`). Format deviation only; every contract item is reachable from
  that list.
- `.opencode/plans/ai-advisor.orchestrator.json` approval timestamps are not
  timezone-consistent: `approvals.ui = 2026-12-03T10:30:00Z` was ~1.7 h in the
  future of the review time (08:46Z), while the migration dir name
  (`20261203081411` = UTC, matching dir mtime 11:44:11 +0330) is UTC. Real-time
  file ordering (UI triads 11:02/11:09 → schema+migration 11:44 → backend 11:59+)
  shows the UI gate did close before backend files, so no gate violation is
  reported; the record itself should carry explicit TZs.
- No e2e covers the new screens (queue / review form / batch button); e2e evidence
  in the log is the pre-existing `admin dashboard` spec only (4 passed). No AC
  demands it; AC-1 (human mock demo) and the pending AC-16 smoke are the intended
  coverage for the live flow.

## Deferrals

- AC-16 (manual real-backend smoke) — `approvals.manual_smoke = null`; the human's
  gate at round end of the backend stage — accepted by handoff as open; not counted
  against this verdict — accepted by human? **yes (explicit handoff instruction)**
- `plan:write` capability drift — REPORTED-ONLY per handoff, pending human decision;
  real gate `assertCounselorOfStudent` verified in use cases — accepted by human?
  **yes (explicit handoff instruction)**
- Batch eligibility excludes students with an `applied` proposal — deliberate,
  documented deviation per handoff (contract `## Batch` states it) — accepted by
  human? **yes (explicit handoff instruction)**

---

## Round 2

Round: 2 of max 2 | Diff scope: only the fix-round-1 delta —
`src/app/(advising)/counselor/review-queue.read.ts` (new),
`requests/requests.server.tsx`, `prisma-review-request-repository.ts`,
`test/advising/review-request.test.ts`, both behavior docs' `source_files`,
`src/server/container.ts` comments, `docs/contracts/ai-advisor.md`.

Skills loaded: `mro-code-review-checklist`, `mr-dan-architecture` (as instructed).

### Round 2 verdict

CHANGES REQUIRED — one MEDIUM re-opened (narrowed), all other round-1 findings closed.

Round-2 counts: 0 CRITICAL · 0 HIGH · 1 MEDIUM (re-opened, narrowed) · 0 LOW.

### Verification of the four closes

| # | Item | Verdict | Evidence |
| - | ---- | ------- | -------- |
| 1 | H1 closed (AC-2 grep = 0) | **CLOSED** | Reviewer-run grep over the three AC-2 paths (non-actions) returns **0**. `review-queue.read.ts` is the single container-owning helper, follows the `student-detail.read.ts` idiom (typed `ReviewQueueRead` union, honest `unavailable`/`error`/`ok` states, no empty-queue fallback); sole importer is `requests/requests.server.tsx:4` (grep over `src`+`test`); `requests.server.tsx` no longer imports `getContainer` (verified by both the grep and the file body). Throw path returns `{status:"error"}` → `ReviewQueueError`, never swallows into empty data. |
| 2 | M1 closed (fail-closed scope guard) | **CLOSED** | `prisma-review-request-repository.ts` `list()` throws `ForbiddenError` when `scope.kind==="student"` and a conflicting `studentId` is passed — before `$transaction`. Test `review-request.test.ts:346-358` (`"review request repository scope guard"`) pins it on the **real adapter** with `new PrismaReviewRequestRepository({} as never)`: any client access would raise a `TypeError`, not `ForbiddenError`, so the passing assertion proves the guard fires pre-query. No over-blocking: counselor per-student list still passes its own `studentId` (`:292-297` asserts `["s2"]`), admin scope untouched (`scopeWhere` unchanged). Recorded gate: `test=0` (88f/**603**t — +1 = this new test), architecture 16t. |
| 3 | M2 closed (`source_files` covers every touched UI file) | **RE-OPENED (narrowed)** | All four named spot-checks pass: batch triad (`counselor.actions.ts`, `page.tsx`, `counselor-dashboard.server.tsx`, `_components/batch-generate.{vm,view}.tsx` in `ai-advisor.md`), admin dashboard (`admin-dashboard.{server,vm,view}.tsx` in `plan-review-requests.md`), `counselor-student.view.tsx` ✓, `review-queue.read.ts` ✓. **But 7 files touched by the 5.11 delta in `git status --short` remain unlisted in either doc** (see MEDIUM below). |
| 4 | Lows (container comments truthful; contract per-item `verify:`) | **CLOSED** | `container.ts:251-258` now reads «Always wired; the `UI_MOCK=1` branch swaps…» — accurate (assign at `:546-547` is non-null); stale "Null until Stage Backend" wording gone. `docs/contracts/ai-advisor.md` carries one `verify:` per section/line item: lines 10, 16, 23 (ports), 38 (apply), 53 (batch), 71 (review requests), 79 (adapter errors), 87 (migration), 94 (no-key env) — every contract item reachable. |
| 5 | No new CRITICAL/HIGH from the delta | **PASS** | `review-queue.read.ts` does not leak the container (single helper, one importer, no re-export); the fail-closed throw raises `ForbiddenError` (an `AppError` subclass, per `mr-dan-architecture` rule 8) and is not caught by any layer above the repository; no `any`/suppressions in the delta files. |

### Round 2 findings

#### CRITICAL

- (none)

#### HIGH

- (none)

#### MEDIUM

- `docs/behaviors/plan-review-requests.md:3` and `docs/behaviors/ai-advisor.md:3` —
  `source_files` still omits 7 UI files that the 5.11 delta touches and whose
  behavior the docs describe (project convention, cf. `admin-dashboard.md` /
  `access-control-baseline.md`, lists `page.tsx`/nav/test-id files):
  `src/app/(advising)/advising-nav.config.ts` (new `/counselor/requests` nav
  entry), `src/app/(advising)/counselor/students/[studentId]/page.tsx`,
  `.../counselor-student.vm.tsx`, `.../student-detail.read.ts` (hosts the
  student's review-requests read), `src/app/(advising)/schedule/page.tsx`
  (imports `readScheduleReviews`), `src/app/(advising)/schedule/schedule-week.vm.tsx`,
  `src/app/admin/dashboard/page.tsx` (passes `actor` for the stats block), plus
  `src/constants/test-ids.ts` (BATCH/REVIEW queue ids). — Smallest fix: append
  these paths to the two front-matter lists (`plan-review-requests.md` owns the
  first five + `test-ids.ts`; `ai-advisor.md` needs `test-ids.ts` for the batch
  ids). Front matter only; no code change.

#### LOW

- (none new; round-1 lows L1/L2/L3 closed, L4/L5 deferred with reasons per handoff.)

### Round 2 deferrals

- Batch action / no scheduler, counselor-only generation, replace-on-apply —
  human-approved context, not flagged — accepted by human? **yes**
- `plan:write` drift — reported-only pending human decision — accepted by human? **yes**
- Deferred lows (audit asymmetry `ai-advisor.ts:162-175`, TZ mix in approval
  timestamps, no e2e for new screens) — recorded with reasons — accepted by human? **yes**
- AC-16 manual real-backend smoke — `approvals.manual_smoke = null` — accepted by
  human? **yes (pending, does not count against verdict)**

### Round 2 could not verify

- Did not re-run the gate (instruction); relied on `.opencode/reviews/ai-advisor.tests.log`
  plus my one targeted command (the AC-2 grep, which returned 0).
- AC-1 UI demo attestation (`approvals.ui`) taken as recorded.
