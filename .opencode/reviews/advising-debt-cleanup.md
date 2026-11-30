# Review: advising-debt-cleanup

Round: 0 | Diff scope: `tests/e2e/{advising-auth,advising-planning,knowledge-flow}.spec.ts`, `src/app/(advising)/advising-nav.view.tsx`, `README.md`, `docs/behaviors/advising-debt-cleanup.md`, plus the two archived state JSONs (`.opencode/plans/{advisor-program,lite-edition}.orchestrator.json`)

Skills loaded: `mro-code-review-checklist`, `mro-behavior-docs`, `mro-project-stack`, `mr-dan-testing-parity`.

Criteria source: the four acceptance criteria pasted in the handoff (plus the attached desktop-logout product check). The plan's `Acceptance Criteria` block (`.opencode/plans/advising-roadmap-5x.md` §۵.۶, `پیش‌نویس AC`) was read only; no design rationale sections were read. `CHANGELOG.md` was checked and is untouched.

## Verdict

FAIL

## Checklist

| # | Item | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | Correctness | FAIL | `.opencode/plans/advisor-program.orchestrator.json:82` — `blockers` string has no trailing comma, `JSON.parse` throws (`SyntaxError … line 83 column 3`); AC-1 requires the JSON to stay valid. Everything else matches real UI/behavior (see below). |
| 2 | Acceptance evidence | FAIL | AC-1 is ticked 4/4 in `advising-debt-cleanup.orchestrator.json:13` but its `manual: open each json` check fails on parse; no evidence line records it. AC-2/AC-4 have command + exit (`advising-debt-cleanup.log.jsonl` line 4). |
| 3 | Security | PASS | `knowledge-flow.spec.ts:18` spawns `pnpm exec tsx scripts/create-user.ts <name>` with fixed argv (no shell, no interpolation of user input); the script refuses `NODE_ENV=production` and prints the generated password once to captured stdout, never logged. `logoutAction` is an existing `'use server'` action. No secrets in the diff. |
| 4 | Type safety | PASS | No `any`, no casts, no suppressed diagnostics added; `execFileSync(..., {encoding:"utf8"})` typed, `?? ""` fallback on the password line. Recorded `pnpm typecheck` exit 0. |
| 5 | Test coverage | PASS | The new desktop logout is exercised by the e2e at the default desktop viewport (`advising-auth.spec.ts:46-47`) and asserts `/login`. No test deleted; no `test.skip`/`test.fixme` added (`git diff \| grep '^+.*test\.\(skip\|fixme\)'` → no matches). The 3 skips are the pre-existing, reason-documented `test.fixme(true, …)` in `tests/e2e/access-control.spec.ts:34,38,42` (file untouched). |
| 6 | Project rules (AGENTS.md) | PASS | English comments/code; no new dependency; no `CHANGELOG.md` edit; no schema/migration; no threshold tuning; `pnpm`-only. UI-first gate not triggered: plan §۵.۶ has no `Stage UI (mock)` stage. |
| 7 | Documentation (README) | PASS | `README.md:214` heading + one paragraph. Commands re-verified against the repo: `test:e2e` = `playwright test`, `prisma` script exists (so `pnpm prisma migrate deploy` resolves), `docker-compose.yml`, `scripts/seed-advising.ts`, `scripts/create-user.ts`, `tsx` is a devDependency. |
| 8 | Behavior doc freshness | PASS | `docs/behaviors/advising-debt-cleanup.md`: `last_verified: 2026-11-30` (today, not older than the diff), `source_files` lists all five touched files, files touched section adds the doc itself. |
| 9 | Skills applied | PASS | All four requested skills loaded and used; no conflict with AGENTS.md found. |
| 10 | Lint / typecheck / unit pass-fail | N/A | Owned by the tooling; only the recorded exit codes were read. |

## Acceptance evidence

| Criterion | Verify command | Evidence present? | Verdict |
| --- | --- | --- | --- |
| 1. Both stale states closed/archived with reason; JSON valid; phase/blocker fields honest | `manual: open each json` | Partial — archive reasons exist with real SHAs (`7a895e7`, `33d8ed3`, `5742063`, `4917fa6`, `2a749fc` all resolve); `acceptance.confirmed = 0` in both files, so nothing claims verification; **but the manual open fails** | **FAIL** |
| 2. `E2E_ENABLED=true pnpm test:e2e` green, 3 skips pre-existing `test.fixme`, no weakened assertions | `E2E_ENABLED=true pnpm test:e2e --workers=1` | Yes — `advising-debt-cleanup.log.jsonl` line 4 records exit 0; behavior doc records 28 passed / 3 skipped / 0 failed; every changed assertion re-checked against source (below) | PASS |
| 3. Behavior-doc debt policy in README, one paragraph, matching `mro-doctor --docs` | `grep -i "behavior doc" README.md` | Yes — line 214. Mechanism matches (plain `mro-doctor` = gate exit 0; `--docs` = gap report). Number does not: README says «۱۰۲ سند», `mro-doctor --docs` today prints `behavior docs 103 stale` and exits 1 | **FAIL** |
| 4. `node .opencode/scripts/mro-doctor.mjs` exits 0 | same, run by reviewer | Yes — re-run during this review: `EXIT=0`, `OK: no placeholders remain.` | PASS |
| Product fix: desktop logout is a real auth control, mobile copy intact, no duplicate testid, `/login`, no a11y regression | code + e2e read | Yes — see findings | **FAIL** (duplicate testid only) |

### Assertion honesty trace (AC-2)

- `advising-auth.spec.ts:39` `"پروفایل ذخیره شد."` → `"ذخیره شد."`: matches `profile-form.view.tsx:197` exactly. Corrected literal, not widened.
- `advising-auth.spec.ts:46` logout click → `[data-testid=…]:visible`: forced by the duplicate testid introduced by this diff; the `/login` assertion right after is untouched. Not a weakening.
- `advising-planning.spec.ts:124,156` dropped `BUDGET.FORM.getByRole("status")`: the free-time form no longer renders a `role="status"` (only `plan-form.view.tsx:94` does, behind a sheet). Replaced by `BUDGET.DAY` containing the persisted `وقت آزاد:` value — a stronger persistence assertion. The over-capacity test keeps `.ant-form-item-explain-error` + `BUDGET.EMPTY`.
- `advising-planning.spec.ts:203` `NAV.BUDGET` visible → `toHaveCount(0)`: verified honest — `advising-nav.config.ts` has no `/budget` or `/study` entry at all, so the entry is really gone (not hidden by role filtering); the page still loads by URL.
- `knowledge-flow.spec.ts`: `waitForTimeout(3000/5000/2000)` replaced by role-scoped expectations (`cell` by unique timestamped filename, `منابع:` with 120s timeout, delete scoped to the row's `حذف` button — `knowledge-page.vm.tsx:172`). The removed `div:has-text("machine learning")` was tautological (query echo); `منابع:` only renders when the SSE `done` event delivers `sources` (`chat-page.vm.tsx:76-80`), so it proves retrieval + completed stream. Deletion is asserted by `toHaveCount(0)` on the same locator used for upload. Net: stronger, not weaker.

## Findings

### CRITICAL

- `.opencode/plans/advising-debt-cleanup.orchestrator.json` / `.opencode/plans/advisor-program.orchestrator.json:82` — the archived `blockers` line was written without a trailing comma, so the file is no longer valid JSON: `JSON.parse` → `SyntaxError: Expected ',' or '}' after property value … line 83 column 3`. AC-1 explicitly requires "the JSON stays valid", and its `manual: open each json` check was ticked anyway (4/4 confirmed) — the tick is unearned. Every tool that reads orchestrator state now fails on this file. — smallest fix: append `,` at the end of `advisor-program.orchestrator.json:82`, then re-run the `manual: open each json` check and keep the tick only if it passes.

### HIGH

- none.

### MEDIUM

- `README.md:216` and `docs/behaviors/advising-debt-cleanup.md:24` — «۱۰۲ سند از قبل کهنه است» does not match `node .opencode/scripts/mro-doctor.mjs --docs`, which prints `behavior docs 103 stale` (103 gap pairs over 9 distinct documents; the extra pair is `docs/behaviors/counselor-roster-separation.md is older than README.md`, created by this very README edit). Worse, three behavior docs whose `source_files` this diff touches were left stale: `counselor-roster-separation.md` (README.md), `phase-5-1-identity-profile.md` (`tests/e2e/advising-auth.spec.ts`), `phase-5-2-schedule-homework-study.md` (`tests/e2e/advising-planning.spec.ts`) — i.e. the paragraph's own rule («فقط سندهای تحت‌تأثیر یک تغییر باید به‌روز باشند») is violated by the change that records it, and `mro-behavior-docs` requires updating them in the same change. — smallest fix: refresh `last_verified: 2026-11-30` in those three docs (the gate was re-run this phase) and correct the count to 103 (or write «بیش از ۱۰۰» so the number stops drifting with every edit).
- `src/app/(advising)/advising-nav.view.tsx:52` + `src/app/(advising)/layout.tsx:58` — two elements carry `data-testid="nav-logout"` at every viewport (rail `hidden md:block`, header `md:hidden`), so the product-fix check "no duplicate `data-testid`" fails; `advising-auth.spec.ts:46` needed a `:visible` workaround because of it. This mirrors the pre-existing rail/bottom-bar duplication of nav testids, so it is not a new convention break, but it makes bare `getByTestId(TEST_IDS.NAV.LOGOUT)` a strict-mode failure for every future test. — smallest fix: give the rail copy a distinct id (`nav-logout-desktop`) and point the spec at it, or record the duplication as an accepted convention in the behavior doc.
- (context) `advising-debt-cleanup.orchestrator.json:18` — `approvals.ui` and `approvals.manual_smoke` are both `null`. Not a gate breach here: plan §۵.۶ declares no `Stage UI (mock)` stage and the diff changes no backend logic (only a client view wired to the pre-existing `logoutAction`); the log line 4 flags `manual_smoke pending human`. Flagged so the caller can decide whether the UI-first rule applies to the new visible control.

### LOW

- `tests/e2e/advising-planning.spec.ts:168` — `page.locator(".ant-form-item-explain-error")` lost its `planForm` scope, so an unrelated field error containing «ساعت از» would satisfy it. — smallest fix: scope to the plan sheet's form (the sheet is open at that point).
- `docs/usage-phase-5-1.md:32` — still instructs the old success text «پروفایل ذخیره شد.» while the UI (and this diff's spec) say «ذخیره شد.». — smallest fix: update that one line.
- `tests/e2e/knowledge-flow.spec.ts:72` — post-delete assertion checks only the desktop table `cell`; the mobile card list copy of the filename is no longer covered. Data-driven so risk is low. — smallest fix: add a `toHaveCount(0)` on the card locator if one exists.

## Deferrals

- AC-1 `manual: open each json` — was ticked but evidently not performed (or performed without a JSON-aware parser); un-ticked until the syntax error is fixed — accepted by human? no
- 3 affected behavior docs left stale under the "no repo-wide sweep" policy — reported as MEDIUM above, not deferred silently — accepted by human? no
- `approvals.manual_smoke` null — not required by the two-gate rule (no backend logic, no UI stage), logged as pending — accepted by human? unknown
