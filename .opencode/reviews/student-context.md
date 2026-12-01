# Review: student-context

Round: 1 | Diff scope: working tree on top of `a68ad92` (13 tracked files changed, 4 untracked added; `CHANGELOG.md` untouched ✓)

Skills loaded for this review: `mro-code-review-checklist`, `mr-dan-architecture`,
`mr-dan-testing-parity`, `mro-behavior-docs`, `mro-data-model` — all applied
(checklist drives the verdicts; architecture for layer/container/rail rules;
data-model for the `listForExams` schema and ownership rules; testing-parity for
fake-vs-contract fidelity; behavior-docs for `source_files`/`last_verified`).

Review unit: `docs/contracts/student-context.md` (review_level: full).

Two-gate check: `approvals.manual_smoke` = `2026-12-01T14:05:00Z` present (AC-8
timestamp confirmed in `.opencode/plans/student-context.orchestrator.json`).
Plan has no `Stage UI (mock)` stage (plan states "Stage UI does not exist here
by design"), so `approvals.ui = null` is not a gate breach.

## Verdict

FAIL

One HIGH: the new `listForExams` adapter silently drops a requested exam that has
no budget/weight rows — an untested seam where the real adapter, both fakes and
the port's own doc disagree. Everything else (authorization ordering, block
failure semantics end-to-end, absorption honesty, evidence) holds.

Counts: **0 CRITICAL · 1 HIGH · 1 MEDIUM · 4 LOW**

## Checklist

| #   | Item                     | Verdict | Evidence / reason |
| --- | ------------------------ | ------- | ----------------- |
| 1   | Correctness              | FAIL    | `prisma-exam-budget-repository.ts:247` — see H1; otherwise rail ordering, mapping and sorting are correct |
| 2   | Acceptance evidence      | PASS    | All 11 ACs carry `verify:` + `evidence:`; `check-acceptance` parses 11 confirmed / 0 pending; numbers match the test log (see LOW-3 for a state-counter drift) |
| 3   | Security                 | PASS    | Rail (`student-context.ts:137-144`) runs before plan and every block read; admin `canWrite` computation byte-identical to 5.7 (diff shows the moved lines); no capability added (`capabilities.ts` untouched); parameterized Prisma `in`; `secret-audit` → no patterns; no new env key, no `.env` |
| 4   | Type safety              | PASS    | No `any`, no casts, no suppressed diagnostics in the diff; exported types explicit; `pnpm typecheck` exit 0 recorded |
| 5   | Test coverage            | FAIL    | H1 (rowless-requested exam untested, real/fake diverge) and L1 (`context_empty` never asserts the `nutrition` block) |
| 6   | Project rules (AGENTS.md)| PASS    | Layer directions hold (`student-context.ts` imports domain + application only); container is the only composition root; no schema/migration; English skills; no `.env`/keys; CHANGELOG untouched |
| 7   | Documentation (README)    | PASS    | README unchanged and still accurate — no command/env/dependency/route change; its behavior-doc link (`docs/behaviors/counselor-student-snapshot.md`) resolves and was updated |
| 8   | Behavior doc freshness    | FAIL    | Date and content are current (`last_verified: 2026-12-01`), but `source_files` (line 3) omits `src/modules/advising/application/student-snapshot.ts` — a touched, behavior-bearing module the doc's own Files-touched section describes — plus the new test files → M1 |
| 9   | Skills                   | PASS    | The five handed skills were loaded and applied (listed above) |
| 10  | Do NOT check (lint/type/unit pass) | N/A | Not reviewed; owned by the tooling — nothing was flagged on those grounds |

## Acceptance evidence

| Criterion | Verify command | Evidence present? | Verdict |
| --- | --- | --- | --- |
| AC-1 one call / all blocks | `-t whole_picture` → 1 passed | Yes — test asserts plan + 7 blocks; page-level single call proven by `student-detail.read.test.ts` ("asks the context use case once", 4 passed) | Holds |
| AC-2 empty student, never throws | `-t context_empty` → 1 passed | Yes — 7 of 8 blocks asserted, `execute` does not throw; `nutrition` status unchecked → LOW-1 | Holds (gap noted) |
| AC-3 failed ≠ empty | `-t block_failure` → 3 passed | Yes — `failed` isolated per block, `ok []` distinct; mapping `status==="ok" ? data : null` verified end-to-end in `student-detail.read.ts:37-39` and the shipped views (`status === "failed"` branches) | Holds |
| AC-4 rail before reads / admin read-only | `-t ownership` → 2 passed | Yes — foreign counselor/student/operator Forbidden; zero block reads asserted via spy; admin `canWrite === false` asserted; rail ordering verified in source | Holds |
| AC-5 no infrastructure/prisma import | grep → 0 matches | Yes (also verified by reading the full file) | Holds |
| AC-6 use case deleted, one reader | grep `src/ test/` → 0 matches | Yes — also verified across `src/ test/ tests/`; container keys: exactly `getStudentContext` (see absorption note below) | Holds |
| AC-7 page renders as 5.7 | e2e `-g "student snapshot"` → 3 passed | Yes — describe `counselor student snapshot` contains exactly 3 tests (lines 295/328/343), matching the count; no UI file in the diff | Holds |
| AC-8 smoke timestamp | manual + orchestrator | Yes — `approvals.manual_smoke: "2026-12-01T14:05:00Z"` matches the AC wording exactly (approval itself out of scope) | Holds |
| AC-9 shape / null / no UI files | read.test → 4 passed + `git diff --name-only` | Yes — four-field shape asserted by key list; failed → `null`; diff touches only `student-detail.read.ts`/`.test.ts` under the route | Holds |
| AC-10 Postgres integration | integration → 2 passed | Yes for what it asserts (requested-ids-only, empty short-circuit with `findMany` spy, one-student assembly); the rowless-requested-exam case is untested → H1; note tests no-op silently when Postgres is down (`if (!live) return`, pre-existing pattern) → LOW-4 | Holds (untested direction → H1) |
| AC-11 full gate | typecheck/lint/test/build | Yes — all exit 0 recorded in orchestrator `test_exit_codes` and the test log; architecture test rides in `pnpm test` | Holds |

`-t` filter check (hunt): every filter name actually selects tests — the file
contains exactly 12 `it(`s; `ownership`=2, `self_scoped`=1, `whole_picture`=1,
`context_empty`=1, `block_failure`=3, `plan_anchor`=1, and the recorded
"n passed / m skipped" counts are consistent with 12. No filter matches nothing.

## Findings

### CRITICAL

- None. No authorization bypass, no cross-student leakage, no failed-read-as-empty
  in the value the view consumes, no non-holding evidence.

### HIGH

- `src/modules/advising/infrastructure/prisma-exam-budget-repository.ts:247`
  — `listForExams` only materializes an `ExamContext` when at least one budget or
  weight row exists (the `entry()` helper is called solely from the two row
  loops, lines 271-276). A **requested exam with zero budget/weight rows is
  absent** from the result, contradicting the port's own doc
  (`ports.ts:426` — "Batch read for exactly the requested exams") and diverging
  from both fakes: `InMemoryExamData.listForExams` returns
  `{examId, budgets:[], weights:[]}` for every requested existing occurrence, and
  `InMemoryStudentSnapshot.listForExams` returns seed order (adapter sorts by
  `examId`). No test covers the rowless-requested input (integration only seeds
  exams that have rows), so unit tests can never catch it. Blast radius today is
  latent: `examContexts` has no page consumer yet — but the seam is exactly the
  AC-10 contract. Smallest fix: after the two loops add
  `for (const id of examIds) entry(id);` plus one integration assertion
  (requested exam with no rows → present with empty arrays), **or** if
  "absent = no rows" is intended, amend the port doc and align both fakes and
  the ordering.

### MEDIUM

- `docs/behaviors/counselor-student-snapshot.md:3` — `source_files` omits
  `src/modules/advising/application/student-snapshot.ts` (the surviving
  type-only shim, described in the doc's own Files-touched section) and the new
  `src/modules/advising/application/student-context.test.ts` /
  `student-detail.read.test.ts`. `last_verified: 2026-12-01` is current and the
  prose is accurate, so this is an incomplete retention field, not staleness.
  Smallest fix: add at least `src/modules/advising/application/student-snapshot.ts`
  to the front matter (house convention also includes behavior-bearing tests).

### LOW

- `src/modules/advising/application/student-context.test.ts:356` —
  `context_empty` asserts 7 of 8 blocks; the `nutrition` block's status is never
  checked for the empty student, so AC-2's "every block" would still pass if
  nutrition came back `{status:"failed"}`. Fix: one
  `expect(view.nutrition.status).toBe("ok")`.
- `src/app/(advising)/counselor/students/[studentId]/student-detail.read.ts:41` —
  `context.examContexts` is assembled on every page view (two `findMany`) then
  discarded, because AC-1 mandates returning it and AC-9 fixes
  `StudentDetailData`'s shape. No doc line says the block is returned-but-not-
  rendered. Fix: one sentence in the behavior doc (or wire the consumer when 5.11 lands).
- `.opencode/plans/student-context.orchestrator.json:32-37` — acceptance counters
  say `confirmed: 10, pending: 1` while the plan has 11 confirmed ticks
  (`check-acceptance`: 11/0). Metadata drift, not evidence failure. Fix:
  reconcile when recording this review.
- `test/advising/student-context-integration.test.ts:123` — `if (!live) return`
  makes a green run indistinguishable from a no-op when Postgres is down
  (pre-existing house pattern from `student-snapshot-integration.test.ts`, so
  not a regression). Fix (optional): `describe.skipIf(!live)` so the skip is
  visible, or record the `live` flag in the test log.

## Absorption honesty (AC-6 judgment)

**The "exactly one student read use case" claim is honestly true for the
student-detail surface.** Verified, not taken on trust:

- `GetStudentSnapshotUseCase` / `getStudentSnapshot`: zero occurrences in
  `src/`, `test/`, `tests/` (checked across all three; the AC's verify only
  covers two). The old test file was renamed, not left behind.
- `container.ts` exposes exactly one aggregate student read:
  `getStudentContext` (`container.ts:220,389,487`). `getStudentStudyPlan`
  survives but is **not** a second aggregate — it has distinct, necessary
  consumers: the student's own `/schedule` page (self-read, which the context
  rail deliberately rejects) and `study-plan.actions.ts` re-reads after plan
  mutations. Merging them would break self-serve.
- `student-snapshot.ts` is a **type-only** re-export shim (15 lines, zero
  runtime, zero implementation). It cannot diverge from `student-context.ts`
  (it re-exports from it), so it cannot rot into a duplicate reader; five
  signed-off view files (`counselor-student.view.tsx`, `.vm.tsx`, and the three
  `_components/*.view.tsx`) import from that path, and AC-9 forbids editing them
  this phase. The contract explicitly sanctions it.
- Smallest honest alternative (follow-up, not a defect now): in the first phase
  allowed to touch views, re-point those five imports to
  `@/modules/advising/application/student-context` and delete
  `student-snapshot.ts` — five one-line import edits. Recorded below as a deferral
  to confirm with the human/orchestrator.

## Other hunt results (all PASS)

- **Block-failure semantics end-to-end:** `block()` exists only in
  `student-context.ts`; the mapper (`student-detail.read.ts:37-39`) is
  `status === "ok" ? data : null` — never a catch collapsing to `[]`. Shipped
  views discriminate: `supervision-sections.view.tsx:78,119,184` on `null`
  (read-failed) vs empty; `exam-history/grades/weekly-history` views branch on
  `status === "failed"`. `Promise.allSettled` in the old read is gone; semantics
  preserved via the block type.
- **Authorization ordering:** `findById` owner lookup → rail → plan (anchor) →
  blocks (`student-context.ts:137-176`); no block read precedes the rail.
  Admin `canWrite` expression is identical to 5.7's (visible in the diff);
  capability map untouched; the context rail is strictly *stricter* than
  `study-plan.ts` (no `canReadSelf`), and only counselor/admin reach it through
  the page's `group:manage` gate.
- **`listForExams` (aside from H1):** `examId: { in: [...] }` parameterized;
  `if (examIds.length === 0) return []` before `try` and before any query
  (spy-asserted in integration); deterministic ordering (budgets by
  `examId,sortOrder`, weights by `examId,subject`, final `localeCompare`);
  budgets/weights are exam-scoped rows (not student rows) whose exam ids come
  solely from this student's own karname (`listResultsWithRows(studentId)`) —
  no cross-student leakage, asserted by `self_scoped` and the integration test;
  adapter wraps errors in `AppError` keeping `cause`.
- **`CONTAINER_VERSION` 15→16:** consistent with its single use — the
  `globalThis` HMR cache guard (`container.ts:649-655`); the container shape
  changed (key rename), so a bump is required; `container.test.ts` doesn't pin
  the number; no other `__mrDan*` cached global exists; nothing else needs
  bumping.
- **No new env key, no `.env`, no secret:** `UI_MOCK`/`UI_MOCK_EMPTY`/
  `UI_MOCK_FAIL` predate this diff; `secret-audit` → no patterns; diff touches
  no `package.json`, schema, or env file.

## Deferrals

- Retire the `student-snapshot.ts` type shim (re-point five view imports) —
  blocked this phase by AC-9's no-view-change rule; contract sanctions it
  temporarily — accepted by human? **unknown** (recommend recording at final approval).
- `examContexts` has no renderer yet (AC-1 returns it; AC-9 forbids wiring it
  into the page shape) — accepted by human? **unknown** (docs-only disclosure
  recommended, see LOW-2).

---

## Round 2

Verification of the round-1 fixes against the working tree; every fix checked by
reading the code and by re-running the gate myself (the recorded test log
predates the fixes — see NEW-1).

**Round-2 counts: 0 CRITICAL · 0 HIGH · 0 MEDIUM · 1 LOW (new)**

### Round-1 findings: CLOSED/OPEN

| # | Round-1 finding | Status | Evidence (verified myself) |
| --- | --- | --- | --- |
| R1-1 | HIGH `listForExams` drops requested rowless exams | **CLOSED** | `prisma-exam-budget-repository.ts:277` now runs `for (const id of examIds) entry(id)` after both row loops, so every requested id materializes with `budgets: []` / `weights: []`, sorted `localeCompare` (same as before). Both fakes now agree: `in-memory-student-snapshot.ts:98-110` dedupes, sorts `localeCompare`, and `?? {examId, budgets:[], weights:[]}` materializes unseeded ids; `in-memory-exam-data.ts:239` sorts `localeCompare` and returns empty arrays for existing occurrences (residual: it drops *nonexistent* ids the adapter would materialize — unreachable, ids derive from existing exam rows with FK cascade; informational only). Integration rowless case is non-vacuous: `rowlessExamId` gets no `examSubjectBudget`/`examSubjectWeight` row anywhere in the test (only `examId` gets one budget, zero weights are created), so a dropped entry fails `toEqual([examId, rowlessExamId].sort())` and a missing entry fails `rowless?.budgets` → `toEqual([])` (undefined ≠ []). **Unit `whole_picture` was strengthened, not weakened**: it now asserts `[examId, budgets.length, weights.length]` triples for all three karname exams — `["exam-legacy",0,0], ["exam-new",2,2], ["exam-old",1,1]` in examId-asc order — subsuming the old per-length checks and adding the rowless case at unit level. I ran the suite: all green (below). |
| R1-2 | MEDIUM behavior-doc `source_files` incomplete | **CLOSED** | Front matter now includes `src/modules/advising/application/student-snapshot.ts`, `student-context.test.ts` and `student-detail.read.test.ts`; all 19 entries were checked to exist on disk (no MISSING, no bogus path). |
| R1-3 | LOW `context_empty` nutrition unasserted | **CLOSED** | `student-context.test.ts:376-379`: status guard (`throw` if not `ok`) plus payload assertions — `energy` null, `todayPlan` null, `profile.weightKg` null. Types check (`pnpm typecheck` 0). |
| R1-4 | LOW `examContexts` returned-but-not-rendered undisclosed | **CLOSED** | Behavior doc line 40 (What it does NOT do): "`examContexts` (per-exam budgets/weights) is returned by the context but has no page consumer yet; the consumer arrives in phase 5.11." |
| R1-5 | LOW silent `if (!live) return` skip | **CLOSED** | `student-context-integration.test.ts:119` → `describe.skipIf(!live)(...)`: a dead-Postgres run now reports the suite as skipped instead of "2 passed", so a live claim is structurally checkable. My own run reported **77 files / 528 tests passed, 0 skipped** — the integration suite executed against live Postgres, including the new rowless assertion. |
| R1-6 | LOW orchestrator acceptance counters 10/1 | **CLOSED** | `acceptance: {total:11, confirmed:11, pending:0}`; `severity_history` records round 1 as `0/1/1/4`, matching this report. |

### Fix-scope regression checks (all PASS)

- **No view file edited:** `git diff a68ad92 --name-only` contains no
  `_components/`, `*.view.tsx`, `*.vm.tsx` or `page.tsx`.
- **`student-snapshot.ts` untouched by the fixes:** its diff vs `a68ad92` is
  byte-identical to round 1 (the sanctioned type-only shim); mtime 12:50 predates
  the fix window.
- **No plan acceptance text changed:** plan AC text is identical to the round-1
  record; plan mtime (13:28) predates my round-1 read; `check-acceptance` still
  parses 11 confirmed / 0 pending.
- **`CHANGELOG.md` untouched:** empty diff vs `a68ad92` (mtime 12:20).
- Fix set is exactly {adapter, unit test, snapshot fake, integration test,
  behavior doc} (mtimes 14:23-14:24); `container.ts`, `student-context.ts`,
  `student-detail.read.ts`/`.test.ts`, `models.ts`, `ports.ts`, contract and
  `phases.md` all predate the fix window — the aggregation path and rail are
  byte-identical to round 1.

### Gate re-run (reviewer, on the fixed tree)

```text
pnpm typecheck -> exit 0
pnpm lint      -> exit 0   (pre-existing warnings only)
pnpm test      -> exit 0   77 files / 528 tests passed, 0 skipped
pnpm build     -> exit 0
```

Zero skipped confirms the integration suite ran live (R1-5), so the rowless
assertion, the empty-short-circuit `findMany` spy and the full unit/architecture
suite all executed green on the fixed code.

### New findings (round 2)

#### LOW

- `.opencode/reviews/student-context.tests.log:49` — the test log is stale: it
  still says "live Postgres, graceful skip otherwise" (behavior the `skipIf`
  fix removed) and its mtime (13:29) predates the fix window (14:23-14:24), so
  no recorded post-fix run existed; the implementer's "last run live, 0 skipped"
  claim had no artifact. Reviewer closed the gap by re-running the gate (above).
  Smallest fix at finalization: append a round-2 section to the test log (or
  refresh line 49) with the commands above. Does not block sign-off — every
  round-1 finding was independently verified by the reviewer.

### Final verdict

**SIGN-OFF** — 0 CRITICAL · 0 HIGH · 0 MEDIUM · 1 LOW (stale test-log wording;
substance independently verified). Round-1 HIGH and all other findings CLOSED;
fixes introduced no regression in scope; AC-1..AC-11 evidence holds on the fixed
tree (AC-7/AC-8 carried forward: no page-path file changed since the round-1
e2e/manual smoke).
