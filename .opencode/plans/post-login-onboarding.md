# Plan: post-login-onboarding (rev 3 — flag + skip + pull-back + admin filter + counselor scope)

Skills loaded: `mr-dan-feature-workflow`, `mro-project-stack`, `mro-data-model`,
`mr-dan-persistence`, `mr-dan-architecture`, `mr-dan-frontend`.
Effort: **full** (schema/migration trigger).

Prior findings: `.opencode/reviews/phase-5-3-nutrition-leisure.md` (MEDIUM, fixed —
`form.resetFields()` beside `router.refresh()` blanks the form after a successful save;
wizard step forms must not call `resetFields()` on success) ·
`.opencode/reviews/rbac-feature-gating.md` (rule — no `role ===` checks in use cases
except the sanctioned `dashboard/page.tsx` redirect; keep the role→href map in
presentation, not in a use case).

## Goal

1. Every role lands on its own surface after login/register; an un-onboarded
   student is pulled back to `/onboarding` on **every** login until they finish.
2. New students can skip onboarding to tour the app, but the nag («پروفایلت را
   تکمیل کن تا مشاوره بگیری» + link) appears on multiple surfaces while
   `onboardedAt` is null.
3. Completing the last profile section — anywhere (wizard or the normal profile
   forms) — sets a stored flag exactly once; after that, no nudging and no
   pull-back, ever.
4. Admin tracks un-onboarded students: `/admin/users` gains an «وضعیت آنبوردینگ»
   filter (همه / onboard-شده / onboard-نشده) plus an `onboardedAt` column, so the
   admin can follow up on who has not onboarded and when.
5. Counselors see only onboarded students: the roster (my + unassigned pool),
   the assign pool, and the student detail view all exclude un-onboarded
   students — an incomplete profile is not consultable.

## Approach

### Decision 1 — role→surface map (single decision point)

Verified existing surfaces (nav configs are the source of truth):

| role | landing href | evidence |
|---|---|---|
| student (onboarded) | `/dashboard` | `advising-nav.config.ts:27` |
| counselor | `/counselor` | `dashboard/page.tsx:10` already redirects there |
| admin | `/admin/dashboard` | `admin-nav.config.ts:15` |
| operator | `/profile` | `dashboard/page.tsx:12` (no planning surface) |

- Pure helper `dashboardHrefForRole(role)` in
  `src/modules/advising/presentation/route-map.ts` (presentation, not domain).
  Unknown/legacy role → `/profile` fallback.
- `loginAction` / `registerAction` (`src/app/(auth)/auth.actions.ts:32,48`)
  replace the hard-coded redirect with the **login decision**:
  `student && user.onboardedAt === null → "/onboarding"`,
  else `dashboardHrefForRole(user.role)`. `redirect()` stays outside `runAction`.
  The role check lives in the action (presentation), consistent with the
  sanctioned `dashboard/page.tsx` branch; no `role ===` enters a use case.
- `dashboard/page.tsx` branches stay unchanged. Root `/` stays a marketing page.
  Strictly post-login; no routing restructure.

### Decision 2 (rev 2) — stored flag, not derived-only

`User.onboardedAt DateTime?` in `prisma/schema.prisma` — **timestamp, not
boolean**: null = not onboarded, non-null = onboarded, and it also answers
"when" for support/audit at zero extra cost. Added in the **backend stage only**,
after UI demo approval (AGENTS.md UI-first gate; `mro-data-model` forbids schema
change before it).

Split of concerns:

- **fields → progress**: «X از ۳ بخش کامل شد» stays derived
  (`computeOnboardingSections`, pure, from stored fields — see Decision 3).
- **flag → nag gating**: every nag/redirect condition reads ONLY
  `onboardedAt === null`. Editing profile fields later never re-triggers the nag.

### Decision 3 — wizard reuses existing actions, no duplication

Student sections (unchanged from rev 1):

| step | section | fields |
|---|---|---|
| 1 | هدف تحصیلی و مدرسه | `goalType`, `schoolMode`, `takesMockExams` |
| 2 | اطلاعات بدنی | `age`, `gender`, `heightCm`, `weightKg`, `activityLevel`, `dietGoal` |
| 3 | ساعت خواب | `sleepMinutes`, `wakeMinutes` |

Out of scope: `otherOccupiedMinutes` (array) and `needId` (catalog picker) stay
in the study-profile form; `grade`/`fieldOfStudy` are optional by design.

Each step submits through the **existing** Server Action + zod schema:

- Step 1 → `updateStudyProfileAction` (`profile/study-profile.actions.ts`)
- Step 2 → `updatePhysicalProfileAction` (`nutrition/nutrition.actions.ts`)
- Step 3 → `updateProfileAction` sleep subset (`advising.actions.ts`)

New read use case `getOnboardingStatus` (application) →
`{ sections: [{key,label,done}], complete, nextStep }` from
`UserRepositoryPort.findProfileById` (extend `ProfileView`/`select` only if
fields are missing — additive).

### Decision 4 (rev 2) — one flag-setting helper, both paths

Single application helper `completeOnboardingIfNeeded(userId)` in
`src/modules/advising/application/profile-onboarding.ts`:

1. recompute sections from stored fields;
2. if all done && `onboardedAt === null` → write `onboardedAt = now()`;
3. idempotent: the adapter write is `updateMany({ where: { id, onboardedAt: null } })`
   so a concurrent double-call sets the flag exactly once and never overwrites.

Called from the success path of **all three** step actions' underlying use
cases AND from the normal profile-form update path (`UpdateProfileUseCase`,
`UpdateStudyProfileUseCase`, physical-profile update) — so completing the last
section via `/profile` also flips the flag. One helper, zero duplication in
actions. Port addition: `UserRepositoryPort.markOnboardedOnce(userId): Promise<boolean>`.

### Decision 5 (rev 2) — skip + persistent pull-back

- `/onboarding` has a skip action («رد کردن، بعداً») → navigates to
  `/dashboard`. Session-only: the flag stays null.
- Next login: flag still null → student lands on `/onboarding` again. This is
  the requested behavior.
- Guard: an onboarded student opening `/onboarding` directly → redirect to
  `/dashboard` (no wizard markup). Non-students → their own dashboard.
- Legacy students (registered pre-feature, flag null): first login pulls them
  to `/onboarding`; if all sections already complete the wizard shows «کامل شد»,
  the read path flips the flag once, and they never see it again.

### Decision 6 (rev 2) — nag surfaces, one component

One `OnboardingNag` component (advising layout level) renders when
`student && onboardedAt === null`, so every advising surface shows the slim
banner «پروفایلت را تکمیل کن تا مشاوره بگیری» + link to `/onboarding` without
per-page duplication. The dashboard callout (richer: progress count + CTA) and
the profile banner reuse the same flag condition.

### Decision 7 (rev 3) — admin follow-up filter (`/admin/users` only)

Verified surface: `src/app/admin/users/page.tsx` +
`src/app/admin/_components/users-table.{vm,view}.tsx`, fed by
`ListUsersUseCase` (`src/modules/advising/application/admin-users.ts:41`) →
`AdminUsersRepositoryPort.listUsers` (`domain/ports.ts:350`, query type
`AdminUserListQuery` at `ports.ts:236` — already carries page/pageSize/
counselorId/role/q).

- New filter arg `onboarded: "all" | "onboarded" | "pending"` on
  `AdminUserListQuery`; page reads it from the URL (`searchParams`), the use
  case passes it through, the adapter applies ONE WHERE for both rows and
  count (slice+count agreement, per the `table-filters` codified pattern —
  filter args live on the port, adapter applies them, no default narrowing).
  `pending` = `onboardedAt: null`, `onboarded` = `{ not: null }`.
- `AdminUserRow` gains `onboardedAt: string | null`; the table shows the date
  or «—» so the admin sees WHEN a student onboarded.
- Admin dashboard `supervision-table` gets **no** filter: `/admin/users` is the
  single tracking surface; the supervision view is read-only oversight — keep
  the change minimal.
- Admin sees everything (both states) — no scope restriction; only filtering.

### Decision 8 (rev 3) — counselor scope excludes un-onboarded students

Verified surfaces: roster via `listStudentsPaged(scope, …)` (`domain/ports.ts:78`,
callers `application/groups.ts:121,128` for "mine" + "unassigned") and the assign
pool `listAssignableStudents(counselorId)` (`ports.ts:87`); detail via
`src/app/(advising)/counselor/students/[studentId]/page.tsx` →
`student-detail.read.ts` (ForbiddenError→`/profile`, NotFoundError→notFound
already there). `counselor-dashboard.ts:123` also lists students through
`listStudentsPaged`.

- Adapter WHERE change, additive to the existing `q` filter: the counselor-
  scoped queries (`listStudentsPaged` both scopes, `listAssignableStudents`)
  gain `onboardedAt: { not: null }` — under any filter/page an un-onboarded
  student never appears. Implemented in the Prisma adapter only (explicit
  select, same rule as `table-filters`); no use-case branch.
- Detail guard: `readStudentDetail` throws a domain `ForbiddenError` subclass
  (new `StudentNotOnboardedError`) when the loaded student has
  `onboardedAt === null`; the page maps it to
  `redirect("/counselor?notice=not-onboarded")` and the roster renders an
  honest Persian notice («این دانش‌آموز پروفایل خود را کامل نکرده است و قابل
  مشاوره نیست»). Direct URL access cannot render the detail of an
  un-onboarded student.
- Assign use case defense-in-depth: `assignToGroup` re-checks server-side —
  assigning an un-onboarded student throws `StudentNotOnboardedError`
  (same error mapping), so the excluded pool cannot be bypassed via action.

## Stage UI (mock)

All screens under `UI_MOCK=1` (fakes behind the same ports/types in
`src/server/container.ts`, dev-only). **No migration, no schema change, no real
action** — human demo approval before any backend work.

- `/onboarding`: step indicator (RTL `Steps`), one section form per step
  (triad page/vm/view, `_components/` per step), honest states: saving (pending),
  Persian field errors via `useServerFormErrors`, global error `role="alert"`,
  success → advance to next incomplete step; final success → «پروفایل شما کامل شد».
  Mock actions resolve ok after a short delay so pending/success are visible.
- **Skip button** on `/onboarding` → mock navigates to `/dashboard`, no submit.
- `OnboardingNag` banner at advising-layout level + dashboard callout
  «X از ۳ بخش کامل شد» + CTA + profile banner; all keyed off the mock flag.
- `/admin/users` (mock): «وضعیت آنبوردینگ» filter (همه / onboard-شده /
  onboard-نشده) narrowing the mock rows + `onboardedAt` column (date or «—»).
- Mobile (360px), RTL, tap targets ≥ 44px.
- New `data-testid`s in `src/constants/test-ids.ts`
  (`onboarding-step-*`, `onboarding-callout`, `onboarding-banner`, `onboarding-skip`).

Reference implementations: form pattern =
`src/app/(advising)/nutrition/_components/physical-form.vm.tsx` + `.view.tsx`;
page triad = `src/app/(advising)/dashboard/`; states per `mr-dan-frontend`.

### Demo gate (human)

`pnpm dev` with `UI_MOCK=1`: wizard steps, skip, callout, layout banner, profile
banner, mobile view. **Written human approval required before backend/migration.**

## Stage Backend

- `prisma/schema.prisma`: `onboardedAt DateTime?` on `User` + migration
  `pnpm prisma migrate dev --name add_user_onboarded_at` (committed; no `db push`).
- `route-map.ts` helper + login decision in both auth actions
  (`loginUser` use case must return `onboardedAt` — additive on its view).
- `getOnboardingStatus` use case, `completeOnboardingIfNeeded` helper,
  `markOnboardedOnce` port method + Prisma adapter (explicit select, error wrap
  with `cause`) + fake in `test/fakes/`; wired only in `src/server/container.ts`.
- `/onboarding` page: real reads/actions; guard (flag-gated redirect).
- `OnboardingNag` in `(advising)/layout.tsx` (user already in scope), dashboard
  page passes status to its view, profile page passes banner state.
- Admin filter: `onboarded` arg through `ListUsersUseCase` → adapter WHERE
  (slice+count same WHERE); `AdminUserRow.onboardedAt` + column in
  `users-table.view.tsx`.
- Counselor scope: adapter WHERE on `listStudentsPaged` (both scopes) +
  `listAssignableStudents`; `StudentNotOnboardedError` in
  `readStudentDetail`/`assignToGroup`; detail page redirect + roster notice.

## Batches

1. **UI mock** — wizard + skip + nag surfaces with fakes under `UI_MOCK=1`; grep predicates only.
2. **Demo gate** — human approval checkpoint (no code).
3. **Backend wiring** — schema + migration, redirect map, flag helper, use cases,
   admin filter, counselor scope, unit tests.
4. **Docs + e2e** — README, behavior doc, contract file, gated e2e.

**Q1 resolution (human, 2026-12):** all data is test-only; legacy flag-null
students may be dropped (`prisma migrate reset` in dev) — no legacy
special-casing in code; the flag-only invariant stands.

## Files

Create:
- `prisma/migrations/<timestamp>_add_user_onboarded_at/migration.sql` (via `prisma migrate dev`)
- `src/modules/advising/presentation/route-map.ts`
- `src/modules/advising/application/profile-onboarding.ts` (+ `profile-onboarding.test.ts`)
- `src/app/(advising)/onboarding/{page.tsx,onboarding.vm.tsx,onboarding.view.tsx,loading.tsx,error.tsx}`
- `src/app/(advising)/onboarding/_components/<step>-{vm,view}.tsx`
- `src/components/advising/onboarding-nag.view.tsx` (banner, flag-gated)
- `docs/behaviors/profile-onboarding.md`, `docs/contracts/post-login-onboarding.md`
- `tests/e2e/onboarding.spec.ts` (gated `E2E_ENABLED=true`)

Modify:
- `prisma/schema.prisma` (`User.onboardedAt DateTime?`)
- `src/app/(auth)/auth.actions.ts` (login decision)
- `src/modules/advising/domain/{models.ts,ports.ts}` (`onboardedAt` on the view,
  `markOnboardedOnce` on `UserRepositoryPort`, `onboarded` on
  `AdminUserListQuery`, `AdminUserRow.onboardedAt`) + prisma adapters
- `src/modules/advising/infrastructure/*` (counselor-scope WHERE in
  `listStudentsPaged`/`listAssignableStudents`; `listUsers` filter)
- `src/modules/advising/application/{admin-users.ts,groups.ts,student-detail*.ts}` (pass-through, defense check)
- `src/app/admin/users/page.tsx`, `src/app/admin/_components/users-table.{vm,view}.tsx` (filter + column)
- `src/app/(advising)/counselor/students/[studentId]/page.tsx` (notice redirect),
  `src/app/(advising)/counselor/students/counselor-roster.view.tsx` (notice banner)
- `src/server/container.ts` (wiring + `UI_MOCK` fake branch)
- `src/app/(advising)/layout.tsx` (nag), `src/app/(advising)/dashboard/{page.tsx,dashboard.vm.tsx,dashboard.view.tsx}` (callout)
- `src/app/(advising)/profile/{page.tsx,profile-form.view.tsx}` (banner)
- `src/constants/test-ids.ts`, `test/fakes/advising.ts`, `test/fakes/admin-users.ts`, `README.md`

## Contract: post-login-onboarding

- `dashboardHrefForRole(role: string): string` — student→`/dashboard`,
  counselor→`/counselor`, admin→`/admin/dashboard`, else→`/profile`.
  Invariant: a logged-in user is never dropped on a surface their role cannot render.
  — verify: `pnpm test src/modules/advising/presentation/route-map.test.ts`
- Login decision — invariant: **the nag/redirect condition reads ONLY the stored
  flag** (`onboardedAt === null` for students → `/onboarding`); the progress
  count is derived from fields; the flag is **set exactly once** (idempotent
  `updateMany` on `onboardedAt: null`) and **never cleared**.
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- `GetOnboardingStatusUseCase.execute({actor})` →
  `{ sections: [{key,label,done}], complete, nextStep }` (student-only; non-student
  input returns `{ complete: true, sections: [] }`; read-only).
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- Edge: fresh register → flag null, 0/3, nextStep = step 1.
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- Edge: partially complete step (e.g. `heightCm` filled, `weightKg` null) →
  section `done=false`; typed fields persist on return.
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- Edge: skip → `/dashboard`, flag stays null, next login → `/onboarding`.
  — verify: `pnpm test tests/e2e/onboarding.spec.ts -g "skip"` (gated)
- Edge: onboarded student opens `/onboarding` directly → redirect `/dashboard`,
  no wizard markup; non-student → own dashboard.
  — verify: `pnpm test tests/e2e/onboarding.spec.ts -g "redirect"` (gated)
- Edge: completing the last section via the normal profile form (not the wizard)
  sets the flag on that update path too.
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- Admin filter — invariant: the «وضعیت آنبوردینگ» filter (`all | onboarded |
  pending`) is one WHERE applied to BOTH the row slice and the total count;
  `pending` = `onboardedAt: null`; admin sees both states (no scope restriction).
  — verify: `pnpm test src/modules/advising/application/admin-users.test.ts`
- Counselor scope — invariant: `listStudentsPaged` (mine + unassigned) and
  `listAssignableStudents` ALWAYS carry `onboardedAt != null` in the adapter
  WHERE; under any filter/page an un-onboarded student is never listed, never
  assignable, and never renderable in detail (`StudentNotOnboardedError` →
  roster notice redirect).
  — verify: `pnpm test src/modules/advising/application/groups.test.ts`
- review_level: full (schema/migration + auth redirect;
  `docs/contracts/post-login-onboarding.md` written at implementation time).

## Acceptance Criteria — Stage UI (mock)

- [ ] AC-1 [ui]: When `UI_MOCK=1` and the mock student has 1 of 3 sections complete, `/onboarding` shows step «۲ از ۳» with that section's form pre-filled and a working progress indicator. — verify: manual: pnpm dev + UI_MOCK=1, demo /onboarding steps
- [ ] AC-2 [ui]: When the student clicks «رد کردن» on `/onboarding`, no step is submitted and they land on `/dashboard`. — verify: manual: same demo
- [ ] AC-3 [ui]: While the mock flag is null, the layout banner, dashboard callout «X از ۳» + CTA, and profile banner render; when the mock flag is set, none renders. — verify: manual: same demo, flip the mock flag
- [ ] AC-4 [ui]: While in the UI-mock stage, no schema/migration/real Server Action exists for this feature (AGENTS.md UI-first gate). — verify: `git diff HEAD --stat -- prisma/ | wc -l` = 0 and `grep -rl "use server" src/app/(advising)/onboarding | wc -l` = 0
- [ ] AC-5 [ui]: Mock data reaches the views through the real ports/types (fake behind the same interface in `container.ts`), never a parallel shape. — verify: `grep -n "UI_MOCK" src/server/container.ts`
- [ ] AC-6 [ui]: All new interactive elements carry stable `data-testid`s registered in `src/constants/test-ids.ts`. — verify: `grep -n "onboarding" src/constants/test-ids.ts`

## Acceptance Criteria — Stage Backend

- [ ] AC-7 [backend]: When an onboarded student logs in they land on `/dashboard`; counselor → `/counselor`; admin → `/admin/dashboard`; operator → `/profile`. — verify: `pnpm test src/modules/advising/presentation/route-map.test.ts` and gated `E2E_ENABLED=true pnpm exec playwright test tests/e2e/onboarding.spec.ts -g "role lands"`
- [ ] AC-8 [backend]: When a student with `onboardedAt = null` logs in, they land on `/onboarding` — including after a prior skip (flag still null). — verify: gated e2e `tests/e2e/onboarding.spec.ts -g "pull-back"`
- [ ] AC-9 [backend]: When a new user registers as a student, they land on `/onboarding` (not `/profile`, not `/dashboard`). — verify: gated e2e `tests/e2e/onboarding.spec.ts -g "register"`
- [ ] AC-10 [backend]: While the flag is null, the nag renders on at least 2 surfaces (layout banner + dashboard callout + profile banner) with the «پروفایلت را تکمیل کن تا مشاوره بگیری» message and progress derived from fields; after the flag is set, none renders. — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts` + gated e2e `-g "nag"`
- [ ] AC-11 [backend]: When the last incomplete section is completed via the wizard OR via the normal profile forms, the flag is set exactly once (a second completion path does not overwrite). — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- [ ] AC-12 [backend]: When the flag is set, login lands on `/dashboard` and a direct `/onboarding` visit redirects away with no wizard markup. — verify: gated e2e `-g "onboarded redirects"`
- [ ] AC-13 [backend]: When the migration runs, `User.onboardedAt DateTime?` exists, nullable, with no drift; applied migrations are committed and never edited. — verify: `pnpm exec prisma migrate status` exit 0 and `grep -n "onboardedAt" prisma/schema.prisma`
- [ ] AC-14 [backend]: When the admin applies the «وضعیت آنبوردینگ» filter on `/admin/users` (همه / onboard-شده / onboard-نشده), the rows and the total are narrowed by the same server-side WHERE, and the `onboardedAt` column shows the date or «—». — verify: `pnpm test src/modules/advising/application/admin-users.test.ts`
- [ ] AC-15 [backend]: When a counselor lists students under any filter/page (mine, unassigned, or assign pool), no un-onboarded student is ever returned. — verify: `pnpm test src/modules/advising/application/groups.test.ts`
- [ ] AC-16 [backend]: When a counselor opens an un-onboarded student's detail URL directly, they are redirected to the roster with the honest notice (no detail markup), and assigning such a student through the action fails with the same domain error. — verify: gated e2e `tests/e2e/onboarding.spec.ts -g "counselor scope"` + `pnpm test src/modules/advising/application/groups.test.ts`
- [ ] AC-17 [backend]: Full gate green after implementation. — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`

## Manual Smoke Test Scenario

As a human on a fresh dev DB (`pnpm dev`, real backend):

1. Register a new student → expect landing on `/onboarding` («۰ از ۳»).
2. Click «رد کردن» → `/dashboard`; layout banner + callout visible; tour freely.
3. Logout → login again → back on `/onboarding` (pull-back, flag still null).
4. Complete the three steps → «پروفایل شما کامل شد» → dashboard, no nag anywhere.
5. (Optional) complete the last section via `/profile` instead → flag still flips, nag gone.
6. As admin on `/admin/users`: filter «وضعیت آنبوردینگ» → «onboard-نشده» shows
   only flag-null students with «—» in the column; «onboard-شده» shows the date.

verify: manual: steps 1–6 observed in browser; covers AC-8/9/10/11/12/14/15 end-to-end.

## Documentation impact

- `README.md`: «پس از ورود» table (role → landing, incl. the un-onboarded-student
  pull-back) + `/onboarding` wizard semantics: skip = session-only tour; flag
  `onboardedAt` set on last-section completion; nag surfaces while null. Add the
  `/admin/users` filter row («وضعیت آنبوردینگ»: `onboarded` URL param, values
  `all`/`onboarded`/`pending`) and the counselor rule (roster/detail/assign =
  onboarded students only).
- New env: none (`UI_MOCK` already documented).
- `docs/behaviors/profile-onboarding.md` — `source_files` must list
  `src/app/(auth)/auth.actions.ts`, `src/modules/advising/presentation/route-map.ts`,
  `src/modules/advising/application/profile-onboarding.ts`, `prisma/schema.prisma`,
  `src/app/(advising)/onboarding/**`, `src/components/advising/onboarding-nag.view.tsx`,
  `src/app/(advising)/dashboard/dashboard.view.tsx`, `src/app/(advising)/profile/profile-form.view.tsx`,
  `src/app/admin/_components/users-table.view.tsx`,
  `src/modules/advising/infrastructure/` (counselor-scope WHERE), `src/app/(advising)/counselor/students/[studentId]/page.tsx`.
- `docs/contracts/post-login-onboarding.md` (review_level: full).
- CHANGELOG draft (write only after final approval): «ورود به داشبورد نقش هدایت می‌شود؛ دانش‌آموز تازه‌وارد تا تکمیل پروفایل در هر ورود به ویزارد برمی‌گردد و در چند سطح هشدار «پروفایلت را تکمیل کن تا مشاوره بگیری» می‌بیند؛ تکمیل آخرین بخش فلگ onboardedAt را یک‌بار برمی‌گرداند و همهٔ هشدارها خاموش می‌شوند؛ ادمین می‌تواند دانش‌آموزان onboard-نشده را در /admin/users فیلتر و پیگیری کند و لیست مشاور فقط شامل دانش‌آموزان onboard-شده است.»

## Open questions

1. ~~Legacy students~~ — **CLOSED by human (2026-12):** all data is test-only;
   legacy flag-null students may be dropped and rebuilt; no special-casing.
2. ~~Counselor nudge~~ — **CLOSED:** student-only nag (counselor side is
   handled differently: they see only onboarded students — Decision 8).
3. Exact section membership (steps 1–3 field lists) — human confirms at the UI demo gate.
4. `needId`/`otherOccupiedMinutes` excluded from the wizard (stay in the
   study-profile form) — acceptable?
