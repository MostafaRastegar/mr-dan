# Review: counselor-student-snapshot

Round: 0 (max 2) | Diff scope: uncommitted working tree + committed UI stage `8847969`
Effort: full · review_level: full

Skills loaded: `mro-code-review-checklist`, `mr-dan-architecture`, `mr-dan-testing-parity`, `mro-behavior-docs`, `mr-dan-frontend`.

## Verdict

**FAIL**

Gate fired before deep diff tracing: `.opencode/plans/counselor-student-snapshot.orchestrator.json` → `approvals.manual_smoke` is **null** while `review_level: full` and the change touches backend logic. Per the two-gate rule the review stops here; the contract/evidence pass below was completed first (contract-first order), the risky-parts pass was not.

## Checklist

| #   | Item                    | Verdict | Evidence                                                                                          |
| --- | ----------------------- | ------- | ------------------------------------------------------------------------------------------------- |
| 1   | Correctness             | N/A     | Not reached — halted at manual-smoke gate (see CRITICAL-1). Rail code read in passing looks sound (student-snapshot.ts:105-112 forbidden before any block read) but was not traced end-to-end. |
| 2   | Acceptance evidence     | FAIL    | All 9 ACs carry command + result, but AC-7's evidence proves only the grep, not the claim (HIGH-1). Gate evidence missing (CRITICAL-1). |
| 3   | Security                | N/A     | Not reached — halted at gate. `secret-audit` run at report time: no secret patterns; no `.env` in diff. |
| 4   | Type safety             | N/A     | Not reached — owned by `pnpm typecheck` (exit 0 recorded); reviewer does not re-run.               |
| 5   | Test coverage           | N/A     | Not reached — gated; suite evidence recorded (523 tests, exit 0).                                  |
| 6   | Project rules           | PASS    | No migration/schema/write path in scope; route thin; `application` free of infrastructure imports (student-snapshot.ts imports ports only). |
| 7   | Documentation           | PASS    | README.md supervision paragraph rewritten + link to behavior doc (`git diff 8847969 -- README.md`); commands/paths unchanged. |
| 8   | Behavior doc freshness  | PASS    | `docs/behaviors/counselor-student-snapshot.md` exists, `last_verified: 2026-12-01`, `source_files` lists every touched source file; not older than the diff (Dec 1). |
| 9   | Skills                  | PASS    | All 5 handoff skills loaded and applied (listed above).                                           |
| 10  | Do-not-check (lint/type/unit) | N/A | Owned by tools; exit codes recorded in orchestrator `test_exit_codes` and log. Not treated as findings. |

## Acceptance evidence

| Criterion | Verify command | Evidence present? | Verdict |
| --------- | -------------- | ----------------- | ------- |
| AC-1 nine sections, owner, real content | vitest `student-detail.read.test.ts` + e2e `-g "student snapshot"` | yes: unit 4 passed exit 0; e2e subset 4 passed; full e2e exit 0 (31 passed / 3 skipped) with real strings («تراز 5000», «تکلیفی ثبت نشده است» …) | holds |
| AC-2 foreign counselor gets nothing | vitest `-t ownership` + e2e | yes: 4 passed exit 0; e2e lands on `/profile`, zero snapshot markup | holds |
| AC-3 admin read-only, `canWrite === false` | vitest `student-snapshot.test.ts` + e2e admin | yes: 10 passed exit 0; e2e read-only tag, no write controls | holds |
| AC-4 honest empty states | vitest `-t snapshot_empty` + e2e `GRADES_EMPTY`/`WEEKLY_EMPTY` | yes: 1 passed exit 0; e2e asserts both; UI-gate curl `-exams/-grades/-weekly-empty` | holds |
| AC-5 read-failed not silent | vitest + UI gate `UI_MOCK_FAIL=1` | yes: 10 passed exit 0; curl showed `counselor-snapshot-exams-read-failed` with other blocks rendered; `*_READ_FAILED` test-ids added in `src/constants/test-ids.ts` | holds |
| AC-6 studentId-scoped reads only | vitest + adapter integration test + e2e two students | yes: `never returns another student's rows`; `test/advising/student-snapshot-integration.test.ts` filters by `studentId`; e2e two-student | holds |
| AC-7 5.8 extraction without touching page | manual grep over route dir | yes, re-run by reviewer: **zero** matches anywhere in `src/app/(advising)/counselor/students/[studentId]/` — but the grep does not support the substantive claim | **evidence present, claim overstated → HIGH-1** |
| AC-8 human UI demo 2026-12-01T00:10Z | manual | yes: `approvals.ui = "2026-12-01T00:10:00Z"` matches; populated/empty/read-failed + RTL + mobile recorded | holds |
| AC-9 typecheck/lint/test/build exit 0 (523) | `pnpm typecheck && pnpm lint && pnpm test && pnpm build` | yes: all exit 0 in orchestrator `test_exit_codes` and in log entry `backend-done`; 523 tests recorded | holds |

Note: `approvals.manual_smoke` (the separate full-review gate) is null — see CRITICAL-1; it is not any AC's evidence but blocks sign-off.

## Findings

### CRITICAL

- `.opencode/plans/counselor-student-snapshot.orchestrator.json:82` — `approvals.manual_smoke` is null while `review_level: full` and the diff touches backend logic — two-gate rule: "Manual smoke test not approved". Green tests are not approval. Smallest fix: human runs the smoke (the three logins the plan's AC-8 manual step describes against the real backend), orchestrator records the timestamp, then re-run review round 1.

### HIGH

- `src/app/(advising)/counselor/students/[studentId]/student-detail.read.ts:39-43` + AC-7 wording (`docs/contracts/counselor-student-snapshot.md:40`, plan AC-7) — the phase-5.8 extraction claim is overstated. The three planning blocks (homework, nutrition, free time) are composed in `student-detail.read.ts` via `Promise.allSettled` over three use cases, **not** inside `GetStudentSnapshotUseCase`, whose output is only `{canWrite, goalType, exams, grades, weeklyHistory}`. Roadmap 5.8 defines `StudentContext` as "all facts of 5.7 + budget/weights in one call" and explicitly lists "re-wire the 5.7 read path to this use case" — i.e. 5.8 **will** touch `student-detail.read.ts` (inside the page directory) and likely `page.tsx`/wrapper props, since the page currently consumes `StudentDetailData` (view + canWrite + supervision + snapshot), not "StudentSnapshotView only". The recorded grep only proves no `Port|repository` identifier in the route folder — it does not prove extractability, and it was already clean before this diff (the page goes through `getContainer()` use cases, never ports). Smallest fix: reword AC-7 to the checkable part ("the page/read path imports no port; the snapshot view is a single typed object") and drop "without touching the page", or move the three planning reads into the snapshot use case now so the claim becomes true.

### MEDIUM

- `CHANGELOG.md` (in commit `8847969`) — handoff says CHANGELOG must be untouched; it changed inside the diff scope: the UI-stage commit adds a `## 2026-11-30 — phase-5.6-debt-cleanup` entry (bundled phase-5.6 work, separately reviewed). No `counselor-student-snapshot` entry exists anywhere (grep clean), so no premature changelog for *this* feature. Smallest fix: orchestrator confirms phase-5.6's human approval covered that entry, or revert it from this feature's commit; keep this feature out of CHANGELOG until final approval.

### LOW

- `src/server/container.ts:371` — the `UI_MOCK` seam is production-safe by construction (`env.UI_MOCK && env.NODE_ENV !== "production"`), documented once in README + behavior doc, and `buildStudentSnapshot` is only reachable through that branch — but no test asserts the production guard. Smallest fix: one unit test that `build()` with `UI_MOCK=1` + `NODE_ENV=production` wires the Prisma adapters.
- plan AC-7 evidence line 187 says "no matches outside `student-detail.read.ts`", while the actual grep (reviewer re-run) found no matches at all, including in `student-detail.read.ts`. Outcome identical; wording should match the run.

## Deferrals

- None. No AC was deferred (`acceptance.deferred = 0`).
- Manual smoke: **not accepted** — CRITICAL-1, requires human approval, unknown at time of review. (Closed in round 2: recorded `2026-12-01T02:00:00Z`.)

---

## Round 2

Verification round on round-1 findings. Round 1 above kept intact. Skills unchanged (same five, already loaded). Scope: round-1 fixes in plan, contract, behavior doc, new `src/server/container.test.ts`.

### Round-1 findings

| Round-1 finding | Status | Evidence |
| --- | --- | --- |
| CRITICAL — `approvals.manual_smoke` null | **CLOSED** | `orchestrator.json:90` → `"manual_smoke": "2026-12-01T02:00:00Z"` present; human approval itself out of review scope. |
| HIGH — AC-7 claim overstated | **CLOSED** | Plan AC-7 (line 187) and contract `5.8 hook` (line 40) rewritten to the checkable claim: no port/repository import in the route directory; scope note now states in the open that 5.8 re-wires `student-detail.read.ts` and its typed props, not `_components/*`, and that the three planning blocks live in `student-detail.read.ts:39-43`, not in `GetStudentSnapshotUseCase`. Wording matches what the grep can prove; claim is honest. Reviewer re-ran the verify: `! grep -rn "Port\|repository" "src/app/(advising)/counselor/students/[studentId]/"` → exit 0, zero matches — matches the recorded evidence line exactly (including `student-detail.read.ts`). Broader case-insensitive sweep for `domain/ports` / lowercase `port` / `repositor`: also zero, so the claim holds even beyond the verify's case-sensitivity. |
| MEDIUM — CHANGELOG changed in scope | **CLOSED** | Confirmed: only the approved `phase-5.6-debt-cleanup` entry inside `8847969`; no `counselor-student-snapshot` entry (grep clean); working tree does not touch `CHANGELOG.md`. |
| LOW — AC-7 evidence wording | **CLOSED** | Plan line 187 evidence now reads "no matches anywhere in the route directory, including `student-detail.read.ts`" — identical to the actual grep output. |
| LOW — `UI_MOCK` production guard untested | **CLOSED** | New `src/server/container.test.ts`: stubs `UI_MOCK=1` + `NODE_ENV=production`, spies on `PrismaExamEntryRepository` vs `InMemoryExamData`, asserts 0 fake stores / 1 real adapter. Baseline run: 1 passed. Mutation check by reviewer: removed the `env.NODE_ENV !== "production"` term at `container.ts:371` → test **failed** (1 failed); `git restore src/server/container.ts` → diff clean, test green again. The test genuinely pins the guard. `env.NODE_ENV` is a zod enum (`env.ts:10`), so the guard reads the parsed value. |

### Round-2 checklist

| # | Item | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | Correctness (fixes only) | PASS | Doc rewrites match reality; `container.test.ts` mutates-and-fails as required; no source behavior changed by the fixes (`git status` vs round 1: only `src/server/container.test.ts` is new). |
| 2 | Acceptance evidence | PASS | All 9 ACs still carry command + result; AC-9 updated to 76 files / 524 tests (+1 = `container.test.ts`), consistent. |
| 3 | Security | PASS | No source/security-relevant change in round-2 scope; `secret-audit` clean at round 1, diff since then is docs + one test. |
| 4 | Type safety | N/A | No production code added; owned by `pnpm typecheck` (exit 0 recorded). |
| 5 | Test coverage | PASS | New guard test present, green, and proven to fail on guard removal. |
| 6 | Project rules | PASS | Test colocated, no layer change, no CHANGELOG edit for this feature. |
| 7 | Documentation | PASS | README unchanged since round 1 (supervision paragraph already verified); contract/behavior doc updated in the same change as the AC reword. |
| 8 | Behavior doc freshness | PASS | `last_verified: 2026-12-01`, `source_files` unchanged and accurate; line 38 honestly scopes out 5.8. |
| 9 | Skills | PASS | Same five skills applied. |
| 10 | Do-not-check | N/A | Lint/typecheck/unit pass/fail owned by tools (524 tests recorded exit 0). |

### New findings (round 2)

#### CRITICAL

- none

#### HIGH

- none

#### MEDIUM

- none

#### LOW

- `docs/contracts/counselor-student-snapshot.md:41` / plan line 187 — the rewritten verify `grep -rn "Port\|repository"` is case-sensitive: it would miss a lowercase-only module-path import such as `from "@/modules/advising/domain/ports"`. The claim is true today (reviewer's case-insensitive sweep found nothing), so this is a future-proofing nit in the check, not a false claim. Smallest fix: `grep -rni` in both places.

### Observations (not findings)

- `orchestrator.json` still reads `"review_round": 1` and blockers "…LOW fixes in progress" — stale bookkeeping the orchestrator updates after this report; no severity.
- Behavior doc line 38 "the page already consumes one typed view" is a loose paraphrase of `StudentDetailData`; consistent with the contract, not flagged.

### Round-2 verdict

Round-1 findings: 5/5 CLOSED. New: CRITICAL 0 · HIGH 0 · MEDIUM 0 · LOW 1 (non-blocking verify nit).

**SIGN-OFF**
