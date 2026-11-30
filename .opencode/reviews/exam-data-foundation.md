# Review: exam-data-foundation

Round: 1 | Diff scope: 34 tracked files modified + 26 untracked (prisma/migrations/20261130064644_exam_data_foundation/, docs/behaviors/exam-data.md, src/app/(advising)/exams|grades/, src/app/admin/catalog/exams/[examId]|_components|terms/, exam/grade/term use cases + tests + Prisma repos, test/advising/exam-data-integration.test.ts, test/fakes/in-memory-exam-data.ts)
Skills loaded: mro-code-review-checklist, mr-dan-architecture, mr-dan-persistence, mr-dan-api, mr-dan-frontend, mr-dan-testing-parity (all 6 listed in the handoff).

## Verdict

**FAIL** — blocked solely on the manual-smoke gate (`approvals.manual_smoke = null`). **Code: 0 CRITICAL, 1 HIGH, 3 MEDIUM, 4 LOW.** All 14 non-deferred acceptance criteria reproduce green on this machine.

## Two-gate check

- `approvals.ui` = 2026-11-30T12:40:00Z — present. UI gate OK; AC-10 deferral backed by that approval.
- `approvals.manual_smoke` = **null** (orchestrator state line 19) while `review_level: full` and backend logic (migration, repositories, server actions) changed → **CRITICAL: "Manual smoke test not approved"**. Per the two-gate rule this alone forces FAIL.
- AC-10 `UI_MOCK=1` production-leak check: `src/server/container.ts:364` — `env.UI_MOCK && env.NODE_ENV !== "production" ? buildExamData(users) : null`; `src/shared/env.ts:53` defaults to `false`. Inert under `next start`/build (NODE_ENV=production). **PASS** — mock cannot leak into production.

## Checklist

| # | Item | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | Correctness | PASS | All AC behaviors implemented and asserted: weak-chapter scope (`application/exam-entry.ts:176-181`), role student-only save (`exam-entry.ts:134-139`), upsert+replace in one transaction (`infrastructure/prisma-exam-entry-repository.ts:69-107`), term active check (`application/school-grade.ts:67-68`), catalog:manage assert before writes (`application/exam-admin.ts:28-30,131`), cascades in `prisma/migrations/20261130064644…/migration.sql:105-114`. Residuals: LOW-1..4 below |
| 2 | Acceptance evidence | PASS | Every `[x]` has a named verify command; re-run by reviewer — see tables. Caveat: AC-1/AC-11 evidence is machine-local (HIGH-1, git-ignored seed CSV) |
| 3 | Security | PASS | Every mutation authorizes server-side (use case `assertCatalogManage` / capability+role checks, or `runCatalogAction` at `src/app/admin/catalog/_action-kit.ts:16-27`, unchanged); `forbidden` throws before any write (tests assert zero writes); zod at every action boundary; `parseJsonRows` returns `unknown` → zod (`exam-schemas.ts:105`); `secret-audit` = no patterns found |
| 4 | Type safety | PASS | `pnpm typecheck` exit 0; no `any`; guards are `unknown` + type predicates (`prisma-term-repository.ts:20-35`); two string→union `as` casts noted as LOW-3 |
| 5 | Test coverage | PASS | 478 tests green incl. 51 in the 7 AC files; exact error codes (`code: "weak_chapter_out_of_scope"`, `"term_invalid"`, `"code_conflict"`, `"forbidden"`) plus zero-write assertions; integration test covers cascade/upsert/unique; date pinning makes weekly-goal tests deterministic |
| 6 | Project rules (AGENTS.md) | PASS | Layers hold (application imports ports/domain only; container is sole composition root; architecture test green); UI_MOCK fake wiring follows the AGENTS-prescribed `test/fakes/*` + flag pattern; pages ≤40 lines (24-37); choke points `runAction`/`useFormAction` used; skills edited by the diff (`mro-data-model`) are English |
| 7 | Documentation | **FAIL** | README is updated and its claims check out **except** the seed instructions (line 23, 118): the seed reads `docs/azmoon/budget_…csv`, which `.gitignore:61` now ignores and which was never tracked → command fails on a clean checkout. HIGH-1 |
| 8 | Behavior doc freshness | PASS | `docs/behaviors/exam-data.md` exists, `last_verified: 2026-11-30` (== diff date), all 25 `source_files` verified to exist, claims verified (F4 reading deps named, cascade, non-retroactive term rename, 8×(13+9) seed, readFailed/empty states) |
| 9 | Skills applied | PASS | All 6 handoff skills loaded and applied (authz → architecture/api; schema/migrations → persistence; states/RTL/testids → frontend; fakes/determinism → testing-parity; checklist → review checklist) |
| 10 | Do-not-check (syntax/style/unit pass) | N/A | Owned by typecheck/lint/test; re-run once each anyway (exit 0) |

## Acceptance evidence

| Criterion | Verify command (re-run by reviewer) | Evidence present? | Verdict |
| --- | --- | --- | --- |
| AC-1 | `pnpm vitest run test/advising/seed.test.ts` (also inside full run) | yes — 8 occurrences, 8×13 budgets, 8×9 weights, status `needs_review` asserted; exit 0 | PASS* |
| AC-2 | `pnpm exec prisma migrate status` → exit 0; plus fresh scratch DB `prisma migrate deploy` (all 10) + `migrate status` → 0/0 | yes | PASS |
| AC-3 | `pnpm vitest run src/modules/advising/application/exam-entry.test.ts` | yes — `code: "weak_chapter_out_of_scope"` + `findResult` null | PASS |
| AC-4 | same file | yes — counselor/admin/operator → `code: "forbidden"` | PASS |
| AC-5 | `pnpm vitest run test/advising/exam-data-integration.test.ts` | yes — "updates one result and replaces its subject rows on re-save" | PASS |
| AC-6 | same file | yes — "cascades budgets, weights, results and subject rows" | PASS |
| AC-7 | `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` | yes — "keeps the catalog:manage rail on create and writes" → `forbidden` | PASS |
| AC-8 | `pnpm vitest run src/modules/advising/application/study-profile.test.ts` | yes — AC-22 upsert / taraz-bound tests green | PASS |
| AC-9 | `pnpm vitest run test/architecture.test.ts` | yes — matrix now includes `exams`, `grades`, `exams/[examId]`, `terms`; nav-sync test green | PASS |
| AC-10 | manual demo (deferred, human approved 12:40Z) + UI_MOCK leak check | deferral recorded; leak check above | PASS (deferred) |
| AC-11 | `pnpm typecheck && pnpm lint && pnpm test && pnpm build` | yes — exit 0, 69 files / 478 tests | PASS* |
| AC-12 | `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` | yes — "lists only occurrences, newest first"; page link `exam-occurrences.view.tsx:78`; legacy table via `CatalogManagerWrapper` | PASS |
| AC-13 | `pnpm vitest run src/modules/advising/application/school-grade.test.ts` | yes — seeded label accepted; unknown/retired → `term_invalid` + zero rows | PASS |
| AC-14 | `pnpm vitest run src/modules/advising/application/exam-admin.test.ts` | yes — derived code `قلمچی-دوازدهم-20270115`, duplicate → `code_conflict` + count unchanged, non-manager → `forbidden` | PASS |
| AC-15 | `pnpm vitest run test/architecture.test.ts && (grep -rn "EXAM_CONFIG" src/ \|\| echo …)` | yes — grep matches (surface retained); `docs/behaviors/exam-data.md:52-59` names the reading deps (`study-profile.ts`, `catalogs.listExams/findExam`, `catalog-admin.ts`); migration additive, no rows deleted | PASS |

\* AC-1/AC-11 pass only where `docs/azmoon/` exists locally — see HIGH-1.

## Commands re-run (this review)

| Command | Exit |
| --- | --- |
| `pnpm typecheck && pnpm lint && pnpm test && pnpm build` | 0 (69 files, 478 tests) |
| targeted `pnpm vitest run` (7 AC test files) | 0 (51 tests) |
| `pnpm exec prisma migrate status` (live DB) | 0 — 10 migrations, up to date |
| fresh scratch DB: `prisma migrate deploy` + `migrate status` | 0 / 0 — full migration set applies clean |
| `pnpm test:e2e` (as configured, `E2E_ENABLED` unset) | 0 — but 27 skipped ⇒ no evidence |
| `E2E_ENABLED=true pnpm test:e2e` (against the already-running dev server) | **1** — 7 passed, 17 failed, 3 skipped; cause identified = stale demo server (MEDIUM-3), not diff code (no auth file in diff) |
| `grep -rn "EXAM_CONFIG" src/` | 0 — matches: `catalog-configs.ts:137`, `exams/page.tsx:4,24` (retained branch of AC-15) |
| `secret-audit` | 0 — no patterns |

## Prior findings (admin-panel-catalog) — verification

- **PF-1 (alias `.vm` imports escape triad detection): fixed before this diff.** `test/architecture.test.ts:228-231` now resolves "relative or `@/` alias" via `resolveInternal`; the new admin page's alias import (`exams/page.tsx:6`) is inside the rule and the suite is green. New advising/admin pages use relative `.vm` imports.
- **PF-2 (`.catch(() => [])` page reads): not repeated.** grep over `src/app/admin/catalog/**`, `(advising)/exams`, `(advising)/grades` = none; all new reads use try/catch + `readFailed` with a Persian `role="alert"` state.
- **PF-3 (DB-fed catalog wording): held.** README has no `domain/subjects.ts`/static-catalog claims; line 95 documents DB-fed catalogs; new exam/term wording matches the code.

## Findings

### CRITICAL (1)

- `.opencode/plans/exam-data-foundation.orchestrator.json:19` — `approvals.manual_smoke = null` with `review_level: full` on a backend change (migration + repositories + server actions) — **manual smoke test not approved**. Smallest fix: restart the demo server (MEDIUM-3), run the `pnpm dev` smoke (create occurrence → budget edit → student karname → term grade), record the timestamp in `approvals.manual_smoke`. Blocks final approval; no code change required.

### HIGH (1)

- `.gitignore:61` + `scripts/seed-advising.ts:173-178` (`BUDGET_CSV = docs/azmoon/budget_12tajrobi_paeiz1405-بودجه‌بندی.csv`) — the CSV is ignored by the new `/**/azmoon` rule and was never tracked (`git log -- docs/azmoon/*` = empty). Consequence: on any fresh clone/CI, `pnpm tsx scripts/seed-advising.ts` dies with ENOENT inside `seedCatalogs()` (which calls `seedExamData()`), and `pnpm test` fails at "catalog seed is idempotent" whenever Postgres is reachable — so AC-1 and AC-11 evidence is only reproducible on this machine, and README lines 23/118 document a command that cannot run from the repository as committed. Smallest fix: track the budget CSV (narrow the ignore to `docs/azmoon/` minus the CSV, or move it to `scripts/data/`) and point `BUDGET_CSV` at the tracked path.

### MEDIUM (3)

- `src/modules/advising/infrastructure/prisma-exam-budget-repository.ts:128` — `createOccurrence` has no P2002 → `ExamCodeConflictError` mapping; the pre-check at `application/exam-admin.ts:79` is check-then-create, so a concurrent duplicate create surfaces `internal_error` instead of `code_conflict` (DB `Exam.code @unique` still guarantees zero duplicate rows). Smallest fix: try/catch the create and map P2002 — the exact pattern already exists at `prisma-term-repository.ts:20-35`.
- Out-of-scope files in the working tree: `.opencode/agents/mro-architect.md` / `mro-orchestrator.md` / `mro-reviewer.md` (model swaps `9router/deep→glm`, `nemo→mimo`) plus other plans' state files (`.opencode/plans/{advisor-program,phase-5-1-*,phase-5-3-1-*}.orchestrator.json`, `lite-edition.log.jsonl`). None is necessary for exam-data. Smallest fix: revert the agent model lines from this feature's commit (commit separately if intentional); leave other plans' bookkeeping to their own sessions.
- Environment (blocks the CRITICAL gate): the running demo server `next dev` PID 201708/201735 (started 10:03:48, `UI_MOCK=1`) holds a Prisma client generated at 10:16:51, so `USER_SELECT.goalType` throws `PrismaClientValidationError` on every user read (`/tmp/mr-dan-dev.log`) → register/login broken on that process. This is what failed the 17 e2e tests; no auth file is in the diff and all fresh-process runs are green. Smallest fix: restart `pnpm dev` before the manual smoke and before re-running `E2E_ENABLED=true pnpm test:e2e`.

### LOW (4)

- `src/modules/advising/application/exam-entry.ts:145-151` — save path fetches the exam by id only; the list is grade/field-scoped but a handcrafted save can target any `examId` (incl. a legacy `examDate = null` row, where budgets are empty and only weak-chapter-less rows pass). Writes stay limited to the actor's own `(student, exam)` row. Fix: apply the same `listOccurrences` scope check before save.
- `src/modules/advising/application/term-catalog.ts:21-47` — `ManageTermsUseCase` has no in-use-case `catalog:manage` assert (its sibling `exam-admin.ts` does); authz currently rests on `runCatalogAction` (`_action-kit.ts:19`, verified guard). Defense-in-depth inconsistency only. Fix: add the same assert or document the kit as the single boundary.
- `src/modules/advising/infrastructure/prisma-exam-budget-repository.ts:76-79` and `prisma-exam-entry-repository.ts:56-57` — TEXT→union `as` casts without a type guard. Values are zod-enum-validated at the write boundary, so not exploitable; informational.
- `prisma-exam-budget-repository.ts:169-197` — `replaceRows`/`replaceWeights` on a nonexistent `examId` fails on the FK with a raw Prisma error → `internal_error` instead of `not_found` (transaction rolls back, so zero writes hold). Fix: existence check via `getForExam` or map P2003.

## Deferrals

- AC-10 (manual UI demo) — human approved the UI at 2026-11-30T12:40:00Z and waived the live demo — accepted by human? yes (per handoff; `approvals.ui` present). Deferral itself not counted as a finding; the UI_MOCK production-leak check passed.

## Notes for the orchestrator

- Restart the stale `UI_MOCK=1` dev server before any smoke/e2e attempt; it currently cannot register or log in.
- Re-run `E2E_ENABLED=true pnpm test:e2e` on a fresh server for e2e evidence (full effort).
- After `manual_smoke` lands, round 2 only needs to confirm the gate + HIGH-1 fix.

---

# Round 2 (final)

Round: 2 of 2 | Diff scope: same working tree + round-1 fixes (`.gitignore`, `prisma-exam-budget-repository.ts`, `exam-entry.ts`, `term-catalog.ts`, `domain/errors.ts`, `presentation/messages.ts`, `server/container.ts`, `app/admin/catalog/_action-kit.ts`, new `prisma-exam-budget-repository.test.ts`)
Skills loaded: mro-code-review-checklist, mr-dan-persistence, mr-dan-architecture, mr-dan-api (per handoff; round-1 set also included mr-dan-frontend, mr-dan-testing-parity).

## Verdict (round 2)

**FAIL** — solely on the carried manual-smoke gate (`approvals.manual_smoke` still null; human running it separately). **Code: 0 CRITICAL, 0 HIGH, 0 MEDIUM, 1 LOW (new).** All 7 round-1 findings verified fixed or confirmed benign; all gates green.

## Round-2 severity table

| Severity | Round 1 | Round 2 | Delta |
| --- | --- | --- | --- |
| CRITICAL | 1 (gate) | 1 (gate, unchanged — nothing changed it) | carried |
| HIGH | 1 | 0 | HIGH-1 verified-fixed |
| MEDIUM | 3 | 0 | M-1 fixed; M-2 confirmed pre-existing; M-3 resolved (server restarted, new PID 395727) |
| LOW | 4 | 1 (new, doc) | L-1..4 verified-fixed; 1 new doc LOW |

## Per-finding verdicts

| ID | Verdict | Evidence |
| --- | --- | --- |
| HIGH-1 seed CSV ignored | **verified-fixed** | `.gitignore` diff is only the 5 azmoon lines (negation `!/docs/azmoon/*.csv`); `git check-ignore -v` → CSV resolved by `!` rule (trackable); `git add -n docs/azmoon/` prints exactly the one CSV, exit 0; `git status --porcelain -uall docs/azmoon/` → only `?? budget_…csv`; other 5 files (`prompt*.txt`, `karname-form.md`, `sample/`, `student-detail.txt`) stay IGNORED; `find` shows only one `azmoon` dir in repo; no secret patterns in CSV (Persian seed table). Note: CSV is still untracked in the uncommitted tree — it MUST be part of the feature commit or the fix is incomplete. |
| MEDIUM-1 P2002→code_conflict | **verified-fixed** | `prisma-exam-budget-repository.ts:158-176`: try/catch on `exam.create`, `isP2002(error)` type guard (`:107-113`, structural, no `any`), maps to `ExamCodeConflictError(error)` (409, cause preserved), all other errors rethrown untouched. Test `prisma-exam-budget-repository.test.ts:26-51` stubs the real `client.exam.create` path to throw a `code: "P2002"` error and asserts instance + `code: "code_conflict"` + `cause === P2002` — exercises the actual catch block, not a tautology. Use-case pre-check (`exam-admin.ts:79`) retained as fast path. |
| MEDIUM-2 out-of-scope files | **verified (pre-existing, benign)** | mtimes `08:22–08:32 +0330` vs feature work ≥10:00 (plan approved 11:45); `git stash list` empty; `git diff .opencode/agents/` = only `model:` lines, zero `exam/grade/budget` content; other plans' orchestrator diffs contain no exam content; `.gitignore` contains ONLY the HIGH-1 change. Recommendation: exclude these files from the feature commit (they belong to their own sessions). |
| MEDIUM-3 stale UI_MOCK dev server | **resolved** | port 3000 now served by new `next-server` PID 395727 (old 201735 gone) — stale pre-generation Prisma client no longer in play. |
| LOW-1 out-of-profile scope | **verified-fixed** | `exam-entry.ts:151-159`: after `users.findById` + `budgets.getForExam`, before any write (`saveResult` is last) — throws `ExamOutOfProfileError` (422, `errors.ts:114-122`, Persian message, `messages.ts:20/44` field mapping `exam`). Server-side use case; both real (`container.ts:379`) and mock (`container.ts:521`) wire the same `SaveExamEntryUseCase`, so no mock bypass. AC-8 legacy unaffected: full suite green incl. `study-profile.test.ts`. Tests `exam-entry.test.ts:107-135` assert wrong grade AND wrong field → `exam_out_of_profile` + `findResult` null (zero write). |
| LOW-2 capability in ManageTermsUseCase | **verified-fixed** | `term-catalog.ts`: local `assertCatalogManage` (`:24-26`) called at the top of all five methods — `list:36`, `create:41`, `update:53`, `retire:62`, `reactivate:67`; `actor` required in every input type. Page passes `{id, role}` (`terms/page.tsx:15-18`); actions pass `actor` from `runCatalogAction`. Other catalogs: `_action-kit.ts` guard unchanged (`requireSessionUser` → `hasCapability("catalog:manage")` → `runAction`), callbacks just ignore the now-supplied second arg — no authz regression; typecheck/lint/test green. |
| LOW-3 silent-default casts | **verified-fixed** | All four converters now loud: `toBudgetKind:78-86`, `toBudgetStatus:88-96`, `toTimeStatus:30-39`, `toErrorType:41-51` — `default: throw new Error("unknown …")`, no silent fallback. (Raw `as` casts gone from mapping path; the remaining `as` are the structural `isP2002` guard and the test's `clientStub`, both legitimate.) |
| LOW-4 replace on unknown exam | **verified-fixed** | `assertExamExists` (`:256-263`) called first in BOTH `replaceRows:210` and `replaceWeights:241`, before `deleteMany` → `NotFoundError("exam")` → `not_found`. Test asserts both paths (`prisma-exam-budget-repository.test.ts:53-66`). |

## Regressions introduced by fixes

- None found. New `Actor` param on `runCatalogAction` is backward-compatible for all existing catalog actions (single-arg callbacks); terms actions updated to consume it. New profile check sits before validation-loop writes and does not affect legacy taraz reads (AC-8 tests green). Full suite grew 478→483 tests, all green.

## New findings (round 2)

### LOW (1)

- `docs/behaviors/exam-data.md:32-36` — the save-side `exam_out_of_profile` (422) rejection added in round 1 is not recorded in the behavior doc (grep count 0; README also 0), while sibling rejections (`weak_chapter_out_of_scope`, `term_invalid`, `code_conflict`) are documented. Smallest fix: add one clause to the کارنامه bullet — «ذخیره فقط برای آزمونِ هم‌پایه/هم‌رشتهٔ پروفایل؛ در غیر این صورت `exam_out_of_profile` (۴۲۲) بدون نوشتن» — and bump nothing else (`last_verified` already 2026-11-30).

## Commands re-run (round 2) — also in `.opencode/reviews/exam-data-foundation.tests.log`

| Command | Exit |
| --- | --- |
| `pnpm typecheck` | 0 |
| `pnpm lint` | 0 |
| `pnpm test` | 0 — 70 files, 483 tests (was 69/478) |
| `pnpm build` | 0 |
| targeted `pnpm vitest run` (budget-repo, exam-admin, exam-entry, school-grade, integration, seed, architecture) | 0 — 7 files, 46 tests |
| `git add -n docs/azmoon/` | 0 — lists exactly the seed CSV |
| `git check-ignore -v <csv>` | 0 — resolves to `!/docs/azmoon/*.csv` (negation active) |

## AC status (round 2)

All AC-1..AC-9, AC-11..AC-15 remain PASS with the same evidence as round 1 (re-verified green above; AC-1/AC-11 now reproducible once the CSV is committed — HIGH-1 fixed). AC-10 stays deferred (human UI approval 2026-11-30T12:40:00Z).

## Deferrals

- AC-10 (manual UI demo) — human approved UI; accepted? yes (carried from round 1).
- `approvals.manual_smoke` — human is running the real-DB smoke separately; accepted? **no** — approval is still null in `.opencode/plans/exam-data-foundation.orchestrator.json:21`, so the two-gate CRITICAL stands and the verdict cannot pass this round.

## Blockers (returning to caller)

1. **CRITICAL — manual smoke gate**: `approvals.manual_smoke = null` on a `review_level: full` backend change. Record the timestamp after the human smoke; no code change needed.
2. **Commit hygiene**: stage `docs/azmoon/budget_…csv` with the feature (else HIGH-1 reopens) and exclude the pre-existing `.opencode/agents/mro-*.md` / other plans' state files from the feature commit.
3. **Optional**: one-line behavior-doc addition for `exam_out_of_profile` (new LOW).
