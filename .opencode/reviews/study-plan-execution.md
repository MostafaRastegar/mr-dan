# Review — study-plan-execution (HEAD f4dfb66)
Verdict: FAIL — the two-gate manual smoke approval is missing and the code has verified correctness gaps against the behaviour doc/acceptance criteria.
Diff scope: `git show 7a895e7` + `git show 33d8ed3`, restricted to `src/modules/advising/**`, `src/app/(advising)/**`, `prisma/**`, `test/advising/**`
Review round: 1 of max 2 | review_level: full

## CRITICAL

- `.opencode/plans/advisor-program.orchestrator.json` — `approvals.manual_smoke` is missing (only `plan` and `ui` are set; `final` is null). The change touches backend logic (`study-plan.ts`, `weekly-goal.ts`, `prisma-weekly-goal-repository.ts`, migration) and `review_level` is `full`, so the two-gate manual smoke test gate applies. Missing/null → CRITICAL "Manual smoke test not approved". Stop.

## HIGH

- (none)

## MEDIUM

- `src/modules/advising/application/weekly-goal.ts:110-131` — `SetSubjectTestsUseCase.execute` accepts any non-empty subject string and never checks whether the subject is in the student's plan. Contract edge cases #23 and #723 (and plan AC-44/AC-45) require unknown subjects to return `ok:false` with `fieldErrors.subject` and write nothing. A student can log test counts for subjects the counselor never scheduled, contradicting "برای هر درسِ برنامه" (for each lesson of the program). Fix: validate `input.subject` against the plan's entries (or the catalog) in the use case and throw `ValidationError` with a Persian `fieldErrors.subject` message.
- `src/modules/advising/infrastructure/prisma-weekly-goal-repository.ts:186-242` vs `:148-184` — `setSubjectTests` sets `testsDone` to the absolute sum of all `TestRecord` rows in a transaction, while `incrementSubjectTests` does a relative `testsDone` increment plus `TestRecord` increment. Both are exposed on `WeeklyGoalRepositoryPort`; `incrementSubjectTests` is reachable via `AddTestsDoneUseCase` → `addTestsAction`. Concurrent writers using different methods can produce an inconsistent `testsDone` (e.g. `setSubjectTests(math,0)` computing a stale sum while `incrementSubjectTests(physics,3)` increments from a pre-delete value). Fix: make `setSubjectTests` compute `testsDone` relative to the previous value, or serialize both paths through a single atomic operation. (`incrementSubjectTests` is not currently UI-wired, so this is theoretical but the code paths exist.)
- `src/modules/advising/application/weekly-goal.ts:59-66` — `resolveWeekKey` throws `ValidationError("هفته نامعتبر است")` for an invalid week key, but `docs/behaviors/study-plan-execution.md` (§چطور رفتار می‌شود) says an invalid week in URL should return to the current week (clamp), not throw. Fix: clamp invalid/non-Saturday keys to `currentWeekKey()` instead of throwing, matching the documented behaviour.

## LOW

- `src/app/(advising)/dashboard/dashboard.actions.ts:67-87` — `addTestsAction` is defined and `AddTestsDoneUseCase` is wired in `container.ts`, but `addTestsAction` is not imported by any view/page (`dashboard.vm.tsx` imports `setSubjectTestsAction`, not `addTestsAction`). Unwired/dead action surface. Fix: wire it into the dashboard UI or remove it.
- `src/modules/advising/application/weekly-goal.ts:133-146` — `GetWeeklyGoalUseCase.execute` does not validate `weekKey` (falls back to `currentWeekKey()` when absent, passes any string through otherwise), while `SetStudyMinutesUseCase`/`SetSubjectTestsUseCase` call `resolveWeekKey` which validates. Inconsistent validation across read vs write paths. Fix: apply `resolveWeekKey` in `GetWeeklyGoalUseCase` too.
- `docs/contracts/advisor-program.md` does not exist (plan references it in Contract and AC-31; only `docs/behaviors/study-plan-execution.md` exists). The plan's AC-31 verification command targets a non-existent file.

## Per-AC (spot-checked against code)

| AC | Area | Code status | Verdict |
|----|------|-------------|---------|
| AC-19 | counselor reads another student's plan | `assertCounselorOfStudent` checks `plan:write` + `counselorId === actor.id` + `role === "student"` (`planning-access.ts:62-74`) | PASS |
| AC-20 | student writes study plan | `assertPlanWrite` requires `ownerId === actor.id`; actions pass `user.id` only (`planning-access.ts:29-40`, `study-log.actions.ts:23-30`) | PASS |
| AC-21 | study plan totals | `GetStudentStudyPlanUseCase` computes `studyMinutesTarget = Σ entry.minutes`, `testsTarget = plan.testsTarget` (`study-plan.ts:116-118`) | PASS |
| AC-44 | unknown chapter rejected | `AddStudyPlanEntryUseCase` validates `chapterIdsAreValid` against catalog (`study-plan.ts:265-273`) | PASS |
| AC-45 | chapter subject/grade/field match | `chapterIdsAreValid` → `chapterAppliesTo` checks active, subject, field, grade (`chapters.ts:25-35`) | PASS |
| AC-46 | chapter dedupe / note trim | `dedupeChapterIds` (`chapters.ts:38-48`); note trimmed (`study-plan.ts:275`) | PASS |
| AC-51 | subject progress read model | `GetStudentStudyPlanUseCase` builds per-subject rows from `completedBlocks` + `TestRecord` (`study-plan.ts:122-161`) | PASS |
| AC-52 | subject test record atomic | `incrementSubjectTests` in one `$transaction` increments `testsDone` + `TestRecord` (`prisma-weekly-goal-repository.ts:148-184`) | PASS (single writer) |
| Edge case #23/#723 | unknown subject to tests action | NOT implemented — any subject string accepted (`weekly-goal.ts:113`) | FAIL |
| Behavior: week clamp | invalid week → current week | `resolveWeekKey` throws instead of clamping (`weekly-goal.ts:61-63`) | FAIL |
| Behavior: test logging key | `${dayKey}:${entryId}:${minutes}` | `planEntryBlockKey`/`parsePlanEntryBlockKey` handle format; `loggedMinutesByEntry` filters stale/deleted entries (`study-plan.ts:40-77`) | PASS |

## Acceptance evidence

All 52 acceptance criteria in `.opencode/plans/advisor-program.md` are `[ ]` pending; 0 confirmed. No `evidence:` field exists on any criterion. Per the checklist rule, a tick with no evidence is FAIL — here there are no ticks at all, so zero acceptance evidence has been recorded. This is expected for round 1 but means no criterion can be marked PASS on evidence.

## Not checked

- `pnpm test` / `pnpm build` / `pnpm typecheck` / `pnpm lint` — execution owned by another agent (per instructions, read-only review).
- E2E specs (`tests/e2e/advising-planning.spec.ts`, `advising-advisor-program.spec.ts`) — not read; e2e evidence not required at `standard` effort unless `review_level: full` with confirmed smoke.
- `docs/behaviors/advisor-program.md` — does not exist (see LOW finding).
- `README.md` / `CHANGELOG.md` accuracy — not verified (AC-30/AC-31 reference them).

## Deferrals

- All 52 acceptance criteria (pending, 0 confirmed) — need implementer to run verify commands and record evidence; accepted by human? unknown.
- `manual_smoke` gate — blocked on human approval; accepted by human? no (not yet granted).

## Skills loaded

`mro-code-review-checklist`, `mr-dan-architecture`.
