# Review: post-login-onboarding

Round: 1 | Diff scope: full working tree (Stage UI + Stage Backend) — 46 modified + 10 untracked files
Review level: full | Contract: `docs/contracts/post-login-onboarding.md`
Skills loaded: `mro-code-review-checklist` only (per handoff instruction to load ≤3 + checklist).

## Verdict

FAIL

CRITICAL gate: `approvals.manual_smoke` in `.opencode/plans/post-login-onboarding.orchestrator.json` is `null`
(two-gate rule). Backend logic is touched, review_level is `full` → manual smoke not approved.
(`approvals.ui` = 2026-12-05T19:30:00Z, UI gate satisfied.)

## Checklist

| #   | Item                     | Verdict | Evidence |
| --- | ------------------------ | ------- | -------- |
| 1   | Correctness              | PASS    | Landing map (`route-map.ts`), flag write (`prisma-user-repository.ts:301-316`), counselor scope (`prisma-user-repository.ts:298,360+`), keep-semantics (`profile.ts:76-96`) all match the contract; login/register carry `onboardedAt` through `USER_SELECT` (`prisma-user-repository.ts:54,144,189-197`) |
| 2   | Acceptance evidence      | FAIL    | AC-14 and AC-16 cite commands that do not exercise the criterion; AC-7/8/9/10/12/15 have no executed evidence (gated e2e never run) |
| 3   | Security                 | PASS    | No secrets in diff (secret-audit reported clean); zod parse at action boundary; `assertPlanWrite` before program writes; counselor scope enforced server-side; Prisma parameterized; `StudentNotOnboardedError` extends `ForbiddenError` with honest Persian message, no internals leaked |
| 4   | Type safety              | PASS    | No new `any`; casts noted as LOW (`subjects as never`, `unknown[]`); reported typecheck exit 0 |
| 5   | Test coverage            | FAIL    | `route-map.test.ts`, `profile-onboarding.test.ts`, `groups.test.ts` scope block, `student-detail.read.test.ts` cover the core; but zero tests for AC-14 WHERE narrowing and AC-16 presence-keep |
| 6   | Project rules (AGENTS.md) | PASS   | Single-column schema change only; new migration not hand-edited (one `ALTER TABLE … ADD COLUMN`); container-only wiring (`container.ts:545-560,607-610`); no new deps; no domain imports outside module; no scheduler/Redis; test-ids in registry |
| 7   | Documentation (README)    | PASS    | `README.md` new «پس از ورود و آنبوردینگ» section + landing-map table + admin/counselor edits; routes and filters verified against the diff (`/onboarding`, `onboarded` URL param, `?notice=not-onboarded`) |
| 8   | Behavior doc freshness    | FAIL    | `docs/behaviors/profile-onboarding.md` exists, `last_verified: 2026-12-07` (= diff date), narrative accurate — but `source_files` omits ~8 touched files (see MEDIUM-4) |
| 9   | Skills applied            | PASS    | Orchestrator records `mr-dan-frontend`, `mr-dan-feature-workflow`, `mr-dan-frontend-debugging`, `mr-dan-persistence`, `mro-behavior-docs`; code follows the architecture skill (triad, container, AppError wrap with `cause`) |
| 10 | Do NOT check              | N/A     | typecheck/lint/unit-test/build/migrate-status belong to the gate; reported exit 0, not re-run (one targeted command budget: none used — no contradiction between evidence and diff forced a re-run) |

## Acceptance evidence

| Criterion | Verify command | Evidence present? | Verdict |
| --------- | -------------- | ----------------- | ------- |
| AC-1 [ui] | human demo 2026-12-05 («عالی شده») | yes (human) | PASS |
| AC-2 [ui] | evidence: 0 (grep) | yes | PASS |
| AC-3 [ui] | STEP/SUBMIT ids in all 5 step views (`goal-step.view.tsx:28`, `school-step.view.tsx:45`, `study-step.view.tsx:36`, `program-step.view.tsx:78,162`, `sleep-step.view.tsx:27`) + registered in `test-ids.ts:420-429` | yes (prior UI batch, verified in code) | PASS |
| AC-4 [ui] | evidence: 0 / wiring present | yes (historical) | PASS |
| AC-5 [ui] | `GetOnboardingStatusUseCase` reads profile + program only; mock behind `UI_MOCK_ONBOARDED` (`container.ts:543`) | yes | PASS |
| AC-6 [ui] | `src/constants/test-ids.ts:420-429` | yes | PASS (one inline id → LOW-2) |
| AC-18 [ui] | `study-step.view.tsx:36-148` — all 7 `studyProfileSchema` fields, Persian RTL labels, shared `PROFILE.*` test-ids | yes (code + prior batch) | PASS |
| AC-19 [ui] | `program-step.view.tsx:78-162` add/delete rows, day/subject/hours; rows held in `onboarding.vm.tsx:61` state across step nav | yes (prior batch) | PASS |
| AC-20 [ui] | `exams-nudge-banner.view.tsx:17` suppressed unless `profileComplete`; links only for missing source; grep `onboardedAt` = 0; `profile-onboarding.test.ts:194-216` | yes | PASS |
| AC-7 [backend] | gated e2e `onboarding.spec.ts:80-95` NOT run | **no** | FAIL (deferred to run) |
| AC-8 [backend] | gated e2e `onboarding.spec.ts:98-121` NOT run | **no** | FAIL (deferred to run) |
| AC-9 [backend] | gated e2e `onboarding.spec.ts:123-130` NOT run; code path: `registerAction` → `postLoginHref(user)` (`auth.actions.ts:33,46`) | **no** | FAIL (deferred to run) |
| AC-10 [backend] | gated e2e NOT run; code: nag in `layout.tsx:141` + `profile-form.view.tsx:58` + dashboard callout, gated on `onboardedAt === null` | **no** | FAIL (deferred to run) |
| AC-11 [backend] | `pnpm test profile-onboarding.test.ts` exit 0 (12 tests: flag once/idempotent, 3 callers) | yes | PASS |
| AC-12 [backend] | gated e2e `onboarding.spec.ts:166-178` NOT run; code `page.tsx:17` redirects before markup | **no** | FAIL (deferred to run) |
| AC-13 [backend] | `prisma migrate status` exit 0; `schema.prisma` diff = only `onboardedAt DateTime?`; `20261207094149_add_user_onboarded_at/migration.sql` = single unedited `ADD COLUMN` | yes | PASS |
| AC-14 [backend] | cited `admin-users.test.ts` exit 0 — but that file contains **zero** assertions on `onboarded`; no test anywhere asserts rows+total narrowing (fake filter in `test/fakes/admin-users.ts:44` also untested) | **no (non-verifying)** | FAIL |
| AC-15 [backend] | `groups.test.ts:259+` scope test exit 0; e2e gated NOT run; e2e itself only visits `?notice=not-onboarded` directly instead of provoking the redirect | partial | FAIL (evidence incomplete) |
| AC-16 [backend] | cited `profile.test.ts` / `study-profile.test.ts` exit 0 — both untouched by this diff; no test exercises absent-keep or present-empty | **no (non-verifying)** | FAIL |
| AC-17 [backend] | orchestrator `test_exit_codes`: typecheck/lint/test/build/migrate status all 0 (92 files/681 tests) | yes | PASS |
| AC-21 [backend] | `profile-onboarding.test.ts:181` first-program-row sets flag; `school-program.test.ts` existing suite exit 0; no new Prisma model | yes | PASS |
| AC-22 [backend] | `profile-onboarding.test.ts:194-216` incl. "never writes the flag"; grep writes = only `prisma-user-repository.ts:307` | yes | PASS |

## Findings

### CRITICAL

- `.opencode/plans/post-login-onboarding.orchestrator.json` (approvals.manual_smoke) — `manual_smoke` is `null` while backend logic shipped and review_level is `full` — manual smoke test not approved; smallest fix: run the human smoke (`pnpm dev`, walk login→wizard→skip→flag→counselor roster) and record the timestamp before final approval.

### HIGH

- `src/modules/advising/application/admin-users.test.ts` (0 matches for `onboarded`) — AC-14 is ticked with `pnpm test …admin-users.test.ts exit 0`, but no test in the repo asserts that the `onboarded` filter narrows the row slice AND the total through the one WHERE (`prisma-admin-users-repository.ts:92-98,104-111`); the cited command cannot fail for this criterion — smallest fix: one `ListUsersUseCase` test against `test/fakes/admin-users.ts` asserting filtered `items` + `total` for `onboarded`/`pending`/`all`.
- `src/modules/advising/application/profile.test.ts` + `study-profile.test.ts` (untouched by this diff) — AC-16 (step-only submit keeps siblings, present-but-empty clears, study step keeps occupied hours) is ticked with these two files' exit 0, but neither file contains a keep/clear test; the new `if (input.grade !== undefined) …` logic (`profile.ts:79-94`) and the occupied-minutes presence check (`study-profile.actions.ts:27-42`) are untested — smallest fix: two unit tests — one `UpdateProfileUseCase` call omitting `grade` (stored grade survives) and one passing `grade: ""` (cleared); one `updateStudyProfileAction`-level or use-case-level test with all seven occupied fields absent.
- `tests/e2e/onboarding.spec.ts` (whole file) — AC-7/8/9/10/12/15 have no executed evidence at `full` effort: `E2E_ENABLED` unset, spec is `test.skip`ped (`onboarding.spec.ts:10,164`) — smallest fix: `E2E_ENABLED=true` + docker compose up, run `pnpm exec playwright test tests/e2e/onboarding.spec.ts`, attach output.
- `tests/e2e/advising-auth.spec.ts:35,51`, `tests/e2e/access-control.spec.ts:57,62,84,115,134,163,204,210,243,264,307,417,473` (and `advising-planning.spec.ts`) — pre-existing specs still assert login/register → `/profile`, which now lands `/onboarding` (un-onboarded student) or `/dashboard`; they WILL fail when the gated e2e suite runs, so the suite is known-red — smallest fix: update those URL assertions to the new landing map (student → `/onboarding` then post-completion `/dashboard`; admin → `/admin/dashboard`), or explicitly mark them per-role.

### MEDIUM

- `src/modules/advising/application/profile-onboarding.ts:150-152` — `computeExamsNudge`, `examsNudgeState`, `examsNudge` are three dead aliases of `examsNudgeLinks` with zero references repo-wide — delete the three lines.
- `test/fakes/onboarding.ts:57-95` — `InMemoryOnboardingProgram` is not wired into `container.ts` (only importers are its own test) and offers 5 names for 2 operations (`list`/`listRows`/`getRows`/`rows_`, `add`/`addRow`); `test/fakes/onboarding.test.ts:58+` only proves the fake against itself — remove the fake (backend stage owns program rows now) or wire it and drop the aliases.
- `src/app/(advising)/layout.tsx:79-97` — every advising page render for an onboarded student now awaits two full-list reads (`listExamResults`, `getSchoolGrades`) merely to count, calls `getContainer()` twice, and on any error treats counts as 0 — which *shows* the nudge links when data actually exists (fail-open toward noise) — smallest fix: count queries behind a port (or reuse one container handle and derive `>0` flags from a capped read); at minimum use one `getContainer()`.
- `docs/behaviors/profile-onboarding.md` `source_files` — omits touched files: `src/app/(advising)/counselor/students/page.tsx`, `counselor-roster.view.tsx`, `counselor-roster.vm.tsx`, `src/app/(advising)/counselor/students/[studentId]/student-detail.read.test.ts`, `src/modules/advising/domain/{ports,models,errors}.ts`, `src/modules/advising/application/groups.ts`, `src/app/admin/users/page.tsx`, `src/app/admin/_components/users-table.vm.tsx`, `prisma/migrations/20261207094149_add_user_onboarded_at/migration.sql`, `tests/e2e/onboarding.spec.ts`, `src/modules/advising/presentation/route-map.test.ts` — append them (date and narrative are current).
- `tests/e2e/onboarding.spec.ts:186-191` — AC-15's detail-redirect proof navigates straight to `?notice=not-onboarded` and asserts the notice renders; it never provokes the throw from a real `/counselor/students/<id>` visit, so the redirect path itself stays unproven even after the gate runs — smallest fix: capture a real pending-student id from a seeded fixture and goto its detail URL.

### LOW

- `src/app/(advising)/onboarding/onboarding.view.tsx:121` + `_components/program-step.view.tsx:71` — `subjects as never` / `subjects: unknown[]` casts with no explanation; type it as `SubjectRow[]` in the props instead.
- `src/app/(advising)/onboarding/_components/program-step.view.tsx:98` — delete test-id `` `onboarding-program-delete-${row.id}` `` is an inline literal, outside the `TEST_IDS` registry that AC-6 standardizes on — add a `ONBOARDING.DELETE_ROW(id)` helper.
- `src/modules/advising/application/profile.ts:55` and `study-profile.ts:83` — optional `program?` constructor params mean an unwired construction silently never sets `onboardedAt`; container wiring is correct today (`container.ts:554-559,607-610`) but the failure is silent — make the param required (only tests need updating).
- `.opencode/reviews/post-login-onboarding.tests.log` — the handoff names this evidence file but it does not exist; exit codes live only in the orchestrator JSON — write the gate output there for the round record.

### Informational (owned by the gate, not review findings)

- `src/modules/advising/application/study-profile.ts:132` `patch as never` is pre-existing, unchanged by this diff.
- Reported gate: typecheck 0, lint 0, test 0 (92 files/681 tests), build 0, `prisma migrate status` 0, secret-audit clean — accepted as reported, not re-run.

## Deferrals

- AC-7/8/9/10/12/15 (gated e2e not executed, `E2E_ENABLED` unset) — reason: environment gate; spec exists and covers these paths — accepted by human? **unknown** (logged as known gap by implementer; no human sign-off in the orchestrator).
- Pre-existing contradicting e2e specs (`advising-auth`, `access-control`, `advising-planning`) — reason: predates this feature, only manifests when the e2e gate runs — accepted by human? **unknown**.

---

# Review: post-login-onboarding — Round 2 (fix verification)

Round: 2 of 2 | Diff scope: current working tree (53 files: 43 modified + 10 untracked/`D`)
Skills loaded: `mro-code-review-checklist` only (per handoff: ≤3 + checklist).
One targeted command used (budget): `E2E_ENABLED=true pnpm exec playwright test tests/e2e/advising-auth.spec.ts tests/e2e/advising-planning.spec.ts` → **3 failed / 5 passed** (see §E2E scope).

## Verdict

FAIL — solely on the CRITICAL human gate: `approvals.manual_smoke` in
`.opencode/plans/post-login-onboarding.orchestrator.json` is still `null` while
backend logic shipped at `review_level: full`. This is a **human gate, not a
code defect** — the human must run the plan's Manual Smoke Test Scenario
(steps 1–8) in the browser and record the timestamp. All four round-1 HIGHs are
RESOLVED with real evidence. (`approvals.ui` = 2026-12-05, satisfied.)

## Checklist

| #   | Item                     | Verdict | Evidence |
| --- | ------------------------ | ------- | -------- |
| 1   | Correctness              | PASS    | Round-1 correctness basis unchanged; fix round added tests/docs/spec re-points only — no production logic changed since round 1 |
| 2   | Acceptance evidence      | PASS    | AC-14: `admin-users.test.ts:291-358` (pending/onboarded/all + composition) + `test/advising/integration.test.ts:207-240` (real Prisma, one WHERE narrows rows+total: all=3/pending=2/onboarded=1); AC-16: `profile.test.ts:97-140` (sleep-only keep, present-empty clear), `study-profile.test.ts:98-118` (all-7-absent keeps minutes), `study-profile.actions.test.ts:39-53` (absent→undefined / present→full set); AC-7/8/9/10/12/15: orchestrator records gated run exit 0 (6 passed) |
| 3   | Security                 | PASS    | No production code changed this round; raw `tsx -e` seeding in specs uses test-generated usernames only (not user input); no secrets; round-1 secret-audit clean |
| 4   | Type safety              | PASS    | New tests typed against `AdminUserRow`/use-case inputs; reported typecheck exit 0; round-1 LOW casts carried (see LOW-1) |
| 5   | Test coverage            | PASS    | AC-14 and AC-16 core paths now covered by tests that would fail if narrowing/keep semantics regressed; AC-15 e2e provokes the real redirect (`onboarding.spec.ts:203-209`: goto real `/counselor/students/<id>` → asserts URL `/counselor/students?notice=not-onboarded` + notice text) |
| 6   | Project rules (AGENTS.md) | PASS   | Tests colocated and domain-named; no schema/deps change this round; no domain logic in routes; comment-only edits |
| 7   | Documentation (README)    | PASS    | Untouched in fix round; round-1 PASS stands (landing table + wizard semantics verified against diff) |
| 8   | Behavior doc freshness    | FAIL    | `last_verified: 2026-12-07` current and round-1's 8 missing files now present — but `source_files` (46 entries) still omits touched files: `student-detail.read.ts`, `test/fakes/advising.ts`, `test/fakes/onboarding.ts`(+`onboarding.test.ts`), `test/advising/integration.test.ts`, `playwright.config.ts` → MEDIUM-3 |
| 9   | Skills applied            | PASS    | Orchestrator skills list intact; fix round followed the checklist skill |
| 10 | Do NOT check              | N/A    | Gate (typecheck/lint/test/build/migrate) reported exit 0, not re-run; one targeted e2e command used because the reported failure counts contradicted the test inventory |

## Acceptance evidence (round-2 re-check of round-1 FAILs + carried ACs)

| Criterion | Verify command | Evidence present? | Verdict |
| --------- | -------------- | ----------------- | ------- |
| AC-14 [backend] | `pnpm test …admin-users.test.ts test/advising/integration.test.ts` | yes — fake tests assert items+total+composition; integration test asserts real adapter one-WHERE narrowing (207-240) | PASS (note: integration skips silently if Postgres down — `if (!live) return`; Postgres was up in env, evidence describes executed counts) |
| AC-16 [backend] | `pnpm test profile.test.ts study-profile.test.ts study-profile.actions.test.ts` | yes — keep/clear both proven at use-case and action level | PASS |
| AC-7/8/9/10/12 [backend] | gated `playwright test tests/e2e/onboarding.spec.ts` | yes — orchestrator exit 0, 6 passed; spec assertions read and match ACs | PASS |
| AC-15 [backend] | gated e2e `-g "counselor scope"` | yes — now provokes the real detail redirect from a seeded flag-null student id (round-1 MEDIUM-5 fixed) | PASS |
| AC-17 [backend] | full gate | yes — orchestrator `test_exit_codes` all 0 (93 files/691 tests); counts reconcile (+1 file/+10 tests vs round 1) | PASS |
| AC-3/6/18/19 [ui] | plan boxes still `[ ]` | UI gate approved 2026-12-05; round-1 code-level PASS stands (bookkeeping gap only, see informational) | PASS |

## §E2E scope verification (round-1 HIGH-4 follow-up)

- **Re-pointed specs work:** my targeted run shows `advising-auth` 2/2 PASS with
  the new `/onboarding` landing assertions (`advising-auth.spec.ts:36,54`) —
  the landing-map contradiction is resolved.
- **The 3 failures in my run are pre-existing and out of scope:**
  1. `advising-planning.spec.ts:125` + `:156` — expects `«وقت آزاد: ۰۳:۰۰»`
     as one string; `budget-day.view.tsx:58-63` renders label and value as
     **sibling `<p>` nodes** with no colon (`«وقت آزاد۰۳:۰۰»` observed).
  2. `advising-planning.spec.ts:207` — expects `nav-budget` count 0;
     `advising-nav.config.ts:95-101` still ships the budget link.
  - All three target files (`budget-day.view.tsx`, `advising-nav.config.ts`)
    are **not modified by this diff** and unchanged since commit `9dfd317`
    (2026-12-04, table-filters feature); the assertion lines themselves are
    untouched by the diff (only the register-URL line changed in that spec).
  - They cannot pass or fail differently because of the landing map/flag/
    counselor scope → genuinely pre-existing.
- **access-control's 2 reported failures** (counselor-dashboard name-sorter
  URL, `thead button[aria-label="فیلتر تکلیف سررسیدشده"]` absent at
  `access-control.spec.ts:769-774,842`): the target component
  `counselor/counselor-dashboard.view.tsx` is **not in this diff** (last touched
  by `9dfd317`); the diff's only edits to that spec are landing-map URL
  re-points and `onboardedAt` seeding (which make the earlier card-visibility
  assertions pass). Out of scope — ownership sits with the table-filters /
  counselor-dashboard features.
- **Count discrepancy:** handoff claims `advising-auth + advising-planning` →
  "5 failed / 8 passed"; the two files contain only **8 tests total** and my run
  observed **3 failed / 5 passed** (the 3 listed above). Recorded as LOW-4
  (no tests.log artifact to check against).

## Findings

### CRITICAL

- `.opencode/plans/post-login-onboarding.orchestrator.json:93` (`approvals.manual_smoke: null`) — manual smoke test not approved; two-gate rule blocks sign-off at `review_level: full` — smallest fix: human runs the plan's Manual Smoke Test Scenario steps 1–8 in the browser on `pnpm dev` and records the timestamp. **Human gate, not a code defect.**

### HIGH

- (none) — all four round-1 HIGHs verified resolved: AC-14 tests assert real WHERE narrowing (fake + Prisma integration), AC-16 keep/clear tests exist and assert the required behavior, the gated onboarding e2e ran exit 0 with per-AC evidence, and the contradicting specs are re-pointed (advising-auth now green in my run).

### MEDIUM

- `src/app/(advising)/layout.tsx:81-99` (carried from round 1) — two full-list reads (`listExamResults`, `getSchoolGrades`) per advising page render for onboarded students, two `getContainer()` calls, and `catch → 0` fail-open that **shows** nudge links when the read actually failed — smallest fix: one container handle, count via a capped read/port, and fail-closed (no banner) on error.
- `test/fakes/onboarding.ts:62-123` (carried) — `InMemoryOnboardingProgram` still unwired in `container.ts` (only importer: its own test) with alias soup: 4 methods × duplicates (`list/listRows/getRows/rows_`, `add/addRow/insert`, `delete/deleteRow/remove`) plus 4 exported class aliases (`InMemoryProgramRows`, `InMemorySchoolProgramStore`, `OnboardingProgramStore`, `InMemoryOnboardingProgramStore`) — smallest fix: wire it or delete it; keep one method name each.
- `docs/behaviors/profile-onboarding.md:3` `source_files` — round-1's 8 files were added, but touched files remain absent: `student-detail.read.ts`, `test/fakes/advising.ts`, `test/fakes/onboarding.ts`, `test/fakes/onboarding.test.ts`, `test/advising/integration.test.ts`, `playwright.config.ts` — smallest fix: append them (date/narrative already current).

### LOW

- `src/app/(advising)/onboarding/onboarding.view.tsx:35,123` + `_components/program-step.view.tsx:32` (carried) — `subjects: unknown[]` + `subjects as never` casts; type the props as `SubjectRow[]`.
- `src/app/(advising)/onboarding/_components/program-step.view.tsx:102` (carried) — inline `` `onboarding-program-delete-${row.id}` `` outside the `TEST_IDS` registry; add `ONBOARDING.DELETE_ROW(id)`.
- `src/modules/advising/application/profile.ts:53` + `study-profile.ts:81` (carried) — optional `program?` constructor param makes an unwired construction silently never set `onboardedAt`; make it required.
- `.opencode/reviews/post-login-onboarding.tests.log` (carried, now compounded) — the evidence file named by the handoff still does not exist, and the reported e2e counts ("5 failed / 8 passed" over 8 tests) are internally inconsistent with my observed 3 failed / 5 passed — write gate/e2e output to the log for the round record.

### Informational (owned by the gate, not review findings)

- Plan boxes: AC-3/6/18/19 remain `[ ]` though UI-gate-approved and code-verified in round 1; orchestrator `acceptance` block says `confirmed: 4, pending: 18` while the plan has 18 boxes ticked — orchestrator bookkeeping drift, not a code defect.
- Pre-existing red e2e (`advising-planning` budget/nav assertions, `access-control` dashboard sorter/filter) is real but owned by other features — recommend separate cleanup tickets; it does not block this feature.

## Deferrals

- Manual smoke (CRITICAL) — human gate pending — accepted by human? **unknown** (must run before final approval).
- Pre-existing e2e failures (3 reproduced + 2 reported) — traced to files untouched by this feature since `9dfd317` — accepted by human? **unknown** (out of scope; recommend separate tickets).
- Integration-test liveness caveat (`if (!live) return`) — accepted as environmental convention of `test/advising/integration.test.ts` — accepted by human? **yes (pre-existing pattern)**.

## Counts per severity (round 2)

CRITICAL 1 · HIGH 0 · MEDIUM 3 · LOW 4
