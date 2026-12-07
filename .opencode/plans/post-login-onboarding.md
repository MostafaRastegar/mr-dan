# Plan: post-login-onboarding (rev 6 — ExamsNudgeBanner gated on profile completeness)

Skills loaded: `mro-project-stack`, `mro-data-model`, `mr-dan-frontend`,
`mr-dan-feature-workflow` (carried from rev 4: `mr-dan-persistence`,
`mr-dan-architecture`).
Effort: **full** (schema/migration + shared action semantics trigger).
Stage: UI mock implemented + demo approved 2026-12-05 («عالی شده»); rev 6
adds the profile-completeness gate to `ExamsNudgeBanner` and keeps the backend
stage unblocked.

Rev 5 basis: rev 4 (4-step wizard, physical removed) implemented at Stage UI
mock level and demoed. Human re-demo feedback round 2 = three new requirements
(full study/school parity, weekly school-program step, exam/transcript as
banner+link). Rev 6 adds one more (2026-12-05): the exams/transcript nudge
must NOT render while the 5 profile steps are incomplete; it renders only
after the profile is fully complete, then nudges toward exam/transcript entry.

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
3. Completing the last onboarding step — anywhere (wizard or the normal profile
   forms) — sets a stored flag exactly once; after that, no nudging and no
   pull-back, ever.
4. Admin tracks un-onboarded students: `/admin/users` gains an «وضعیت آنبوردینگ»
   filter (همه / onboard-شده / onboard-نشده) plus an `onboardedAt` column.
5. Counselors see only onboarded students (roster, assign pool, detail).
6. (rev 5) Counselors receive the data they need to plan: the wizard collects
   the **complete** study profile and the student's weekly school schedule, and
   a nudge banner pushes students toward exam/transcript entry.
7. (rev 6) The exams/transcript nudge is suppressed entirely while the profile
   is incomplete; it appears only after `onboardedAt` is set, and disappears
   once both exams and grades are filled. It never affects the flag.

## Approach

### Decision 1 — role→surface map (unchanged from rev 3)

`dashboardHrefForRole(role)` in `src/modules/advising/presentation/route-map.ts`;
`loginAction`/`registerAction` use it: `student && onboardedAt === null →
"/onboarding"`, else the role map. `redirect()` outside `runAction`. No change.

### Decision 2 (rev 5) — stored flag; completeness = exactly the 4 wizard sections

`User.onboardedAt DateTime?` — backend stage only (UI-first gate).

- **fields → progress**: «X از ۴ گام کامل شد» stays derived
  (`computeOnboardingStatus`, pure — Decision 3).
- **flag → nag gating**: every nag/redirect condition reads ONLY
  `onboardedAt === null`. Editing profile fields later never re-triggers the nag.
- **Flag completeness = exactly the 4 wizard sections
  (`school|study|program|sleep`)**. The goal type is a normal profile field, the
  physical profile is NOT part of it (unchanged from rev 4). **Exam/transcript
  data is NOT part of it either** (Decision 9) — exams never gate `onboardedAt`.

### Decision 3 (rev 5) — wizard: 4 steps; study step reaches full profile parity; program step reuses the existing school-program actions

Verified field inventory (grep, not invented) — every field the existing
profile forms collect, and where it lives now:

| field | collected by | in wizard? | where |
|---|---|---|---|
| `goalType` | `updateProfileSchema` (`schemas.ts:124`) | no — normal profile field | `/profile` |
| `grade`, `fieldOfStudy`, `schoolName` | `updateProfileSchema` (`schemas.ts:122-125`) | yes | step 2 `school` |
| `fullName`, `email` | both schemas | prefilled hidden (identity, registration already collects them) | carried, not asked |
| `currentPassword`, `newPassword` | `updateProfileSchema` | **never** (security; stays profile-only) | `/profile` |
| `sleepTime`, `wakeTime` → `sleepMinutes`/`wakeMinutes` | `updateProfileSchema` (`schemas.ts:128-141`) | yes | step 4 `sleep` |
| `schoolMode` | `studyProfileSchema` (`advisor-schemas.ts:90`) | yes | step 3 `study` |
| `needId` | `studyProfileSchema` (`advisor-schemas.ts:91`) | **yes (rev 5)** | step 3 `study` |
| `takesMockExams` | `studyProfileSchema` (`advisor-schemas.ts:92-97`) | yes | step 3 `study` |
| `otherOccupied0..6` | `studyProfileSchema` (`advisor-schemas.ts:98-104`) | **yes (rev 5)** | step 3 `study` |
| `homeworkAverageHours` | `studyProfileSchema` (`advisor-schemas.ts:105-113`) | **yes (rev 5)** | step 3 `study` |
| weekly school schedule rows | **already exists**: `SchoolProgramEntry` (dayOfWeek, subject, minutes) via `addSchoolProgramEntryAction`/`deleteSchoolProgramEntryAction` (`schedule/school-program.actions.ts`; student-only `program:write`, `capabilities.test.ts:37`) | **yes (rev 5, new step)** | step 4 `program` |
| exam results (`taraz` per exam), school grades (کارنامه) | `examResultSchema` / grades actions | **no — banner+link (Decision 9)** | `/exams`, `/grades` |

Final step table:

| step key | label | fields | persists via | done condition |
|---|---|---|---|---|
| 1 `school` | مدرسه و پایه | `grade`, `fieldOfStudy`, `schoolName` (optional) | `updateProfileAction` | `grade !== null && fieldOfStudy !== null` |
| 2 `study` | مشخصات تحصیلی (کامل) | `schoolMode`, `needId`, `takesMockExams`, `otherOccupied0..6`, `homeworkAverageHours` | `updateStudyProfileAction` (`studyProfileSchema`) | `schoolMode !== null && takesMockExams !== null && needId !== null` |
| 3 `program` | برنامهٔ هفتگی مدرسه | rows of `{dayOfWeek 0..6 شنبه…جمعه, subject (catalog slug), hours}` | **existing** `addSchoolProgramEntryAction` / `deleteSchoolProgramEntryAction` — NO schema change | ≥ 1 `SchoolProgramEntry` row for the student |
| 4 `sleep` | ساعت خواب | `sleepTime`, `wakeTime` | `updateProfileAction` | `sleepMinutes !== null && wakeMinutes !== null` |

- N = 4 — within the human's original 3–5 range; step 3 is the counselor-required weekly schedule.
- The `study` step is now **literally the same field set as the
  `/profile/study-profile` form** (same `studyProfileSchema`, same action) —
  requirement #1 satisfied for the study section by parity, not by a subset.
- The `school` step already covers the full school subset of
  `updateProfileSchema`; only passwords/identity stay out.
- Weekly schedule: **no new Prisma model** — `SchoolProgramEntry` +
  `SchoolProgramRepositoryPort` + student-only `program:write` use cases
  (`application/school-program.ts`) already exist and the counselor reads the
  result today (`SchoolProgramAccordionView` in counselor student detail).
  Wizard `program` step = an adapter reuse. No `WeeklySchedule` involvement
  (that is the counselor-authored study-plan timetable, not the school's).
- Out of scope, unchanged: passwords stay in `/profile`; `fullName`/`email`
  stay prefilled hidden.

### Decision 3b (rev 4, amended rev 5) — partial-submit safety: absent field = keep stored value

Verified hazard: `UpdateProfileUseCase` (`application/profile.ts:74`) currently
**replaces** — `normalizeOptional(undefined) → null`, `sleepMinutes ?? null` —
and `updateStudyProfileAction` (`study-profile.actions.ts:28`) coerces absent
occupied hours to `0`.

- `updateProfileAction` presence-keep for
  `grade | fieldOfStudy | goalType | schoolName | sleepTime | wakeTime` —
  **unchanged from rev 4** and still needed: steps 1/2/5 each submit a subset
  of `updateProfileSchema`.
- **rev 5 amendment**: the `study` step now submits the **complete**
  `studyProfileSchema` field set (all seven occupied fields +
  `homeworkAverageHours` + the three typed fields), so the
  absent-occupied-hours hazard no longer applies to the wizard path — but the
  keep-when-all-absent semantics in `updateStudyProfileAction` stay in place
  as defense in depth (a future caller may send a true subset).
- Wizard step forms still carry the two schema-required identity fields
  (`fullName`, `email`) prefilled hidden.

### Decision 4 (rev 5) — one flag-setting helper, both paths (shape unchanged, 4 sections)

`completeOnboardingIfNeeded(userId)` in
`src/modules/advising/application/profile-onboarding.ts`: recompute the **4**
sections from stored fields; `program.done` reads
`SchoolProgramRepositoryPort.listByStudent(userId).length > 0` (new
constructor dependency). If all done && `onboardedAt === null` →
`updateMany({ where: { id, onboardedAt: null } })` (idempotent). Called from
the success paths of `UpdateProfileUseCase`, `UpdateStudyProfileUseCase`, and
**`AddSchoolProgramEntryUseCase`** (new caller — the first program row
completes step 4). Port: `UserRepositoryPort.markOnboardedOnce(userId)`.
`GetOnboardingStatusUseCase` gains the same program-read dependency.

### Decision 5 — skip + persistent pull-back (unchanged from rev 3)

Skip → `/dashboard`, flag stays null, next login → `/onboarding` again.
Onboarded student opening `/onboarding` → redirect `/dashboard`.

### Decision 6 — nag surfaces, one component (unchanged from rev 3)

`OnboardingNag` at advising-layout level (the single progress surface per page);
the dashboard callout and profile banner are suppressed so they never co-render
with it. Callout text becomes «X از ۴».

### Decision 7 — admin follow-up filter (unchanged from rev 3)

`onboarded: "all" | "onboarded" | "pending"` through `ListUsersUseCase` →
adapter, one WHERE for slice+count; `AdminUserRow.onboardedAt` column.

### Decision 8 — counselor scope excludes un-onboarded students (unchanged from rev 3)

Adapter WHERE `onboardedAt: { not: null }` on `listStudentsPaged` (both
scopes) + `listAssignableStudents`; `StudentNotOnboardedError` in
`readStudentDetail`/`assignToGroup`; detail redirect + roster notice.

### Decision 9 (rev 5) — exam/transcript: banner + link, NOT a wizard step

**Decision: banner + link.** Rationale:

- The wizard is already 4 steps; a 5th (exam picker + taraz entry + per-term
  grade rows) needs the `Exam` catalog (dates, publishers, volumes) and term
  selection — heavy, counselor-curated-adjacent data that fits a form flow,
  not a quick onboarding step.
- The human's own lean is the banner («اگر مشکلی در تجربه کاربری ایجاد می‌کند
  می‌شود لینک داد»). Choosing the banner keeps onboarding short and the exam
  forms already exist and work (`/exams`, `/grades`) — a wizard step would
  duplicate their UI for no data-model gain.
- Exam data is important for **counseling quality**, not for identity — it is
  the wrong gate for `onboardedAt`.

Semantics:

- New `ExamsNudgeBanner` (`src/components/advising/exams-nudge-banner.view.tsx`,
  same visual family as `OnboardingNag`, separate component and condition) in
  `(advising)/layout.tsx` next to `OnboardingNag`, student-only.
- Condition is **derived, stateless, never stored**: student has zero
  `StudentExamResult` rows OR zero `SchoolGrade` rows → banner text
  «آزمون و کارنامه برای مشاورهٔ تحصیلی لازم است — همین حالا تکمیل کن» with
  links to `/exams` and `/grades`. Both empty → both links; one filled → link
  to the missing one only. Filled → banner disappears. No dismiss state, no
  flag, no migration.
- **Exams do NOT gate `onboardedAt`** — they gate nothing in this phase (no
  new field; a future counselor-readiness indicator may consume the same
  derived condition, out of scope).
- NOT part of the wizard; no step, no test-id under `onboarding-*`.
- Test-ids: `exams-nudge-banner`, `exams-nudge-link-exams`,
  `exams-nudge-link-grades`.

### Decision 10 (rev 6) — ExamsNudgeBanner gating = profile completeness

Human re-demo approval (2026-12-05, «عالی شده») plus one new requirement: the
exams/transcript nudge must not compete with the profile wizard.

- The banner renders iff `onboardedAt !== null` (all 5 profile sections done)
  AND (`examCount === 0` OR `gradeCount === 0`). While the profile is
  incomplete the banner is suppressed entirely — the wizard and its own nag
  are the only surfaces.
- After completion, if both exams and grades are filled, the banner disappears
  (existing derived condition, unchanged).
- **Flag semantics are untouched.** Exams still never gate `onboardedAt`
  (Decision 9). The new gating is banner-only: the banner *reads* `onboardedAt`
  (via a `profileComplete` prop) to know the profile is complete, but never
  writes it and never affects flag-setting. Do not confuse banner gating with
  flag gating.
- Implementation: add `profileComplete?: boolean` (default `true` for backward
  compat) to `ExamsNudgeBanner`; render gate `if (!profileComplete) return null`
  before computing links. Add pure helper
  `examsNudgeVisible(profileComplete, hasExams, hasGrades)` in
  `profile-onboarding.ts`. Layout passes
  `profileComplete={onboarding?.onboardedAt !== null}` and only needs exam/grade
  reads when the profile is complete (optimisation, optional).
- No new model, no migration, no flag change. Test-ids unchanged
  (`exams-nudge-banner`, `exams-nudge-link-exams`, `exams-nudge-link-grades`).
- The component never references `onboardedAt` directly (it takes
  `profileComplete`), so `grep onboardedAt src/components/advising/exams-nudge-banner.view.tsx`
  stays 0.

## Stage UI (mock) — rev 5 is a RESHAPE of the implemented 4-step mock

Existing implemented state (grep-verified rev 4): `/onboarding` triad with
`_components/{goal,school,study,sleep}-step.{vm,view}.tsx` +
`mock-step-action.ts` (shared 400 ms ok mock), `ONBOARDING_SECTIONS`/
`computeOnboardingStatus`/`GetOnboardingStatusUseCase` in
`src/modules/advising/application/profile-onboarding.ts` (4 sections,
profile-only), `test/fakes/onboarding.ts`, parameterized test-ids
(`onboarding-step-${key}`, `onboarding-submit-${key}`).

Reshape, enumerated:

- **Expand `study-step`**: fields grow from `{schoolMode, takesMockExams}` to
  the full `studyProfileSchema` set — `schoolMode` select, `needId` select
  (Need catalog), `takesMockExams` radio, seven `otherOccupied<i>` hour
  inputs, `homeworkAverageHours` number. Reference implementation:
  `src/app/(advising)/profile/_components/study-profile-form.{vm,view}.tsx`
  (same fields, same labels — copy the layout, keep the wizard's one-card
  shell). Mock via `mock-step-action.ts` unchanged.
- **Create `program-step.{vm,view}.tsx`**: weekly school schedule rows —
  dayOfWeek select (۰=شنبه…۶=جمعه), subject select (catalog subjects passed
  as prop), hours number; add-row / delete-row; mock store in
  `test/fakes/onboarding.ts` (in-memory `SchoolProgramEntry`-shaped rows) so
  the demo shows rows persisting across step navigation without a real
  action. Reference implementation:
  `src/app/(advising)/schedule/_components/school-program-form.{vm,view}.tsx`.
- **Step order**: `school → study → program → sleep`; `onboarding.vm.tsx`
  gains the `program` branch (initialValues + rows prop) and
  `onboarding.view.tsx` renders 4 RTL `Steps` labels; per-step submit («ذخیره
  و ادامه»), success advances to the next incomplete step; future incomplete
  steps are disabled (sequential access); final success →
  «پروفایل شما کامل شد».
- **`ONBOARDING_SECTIONS` / `computeOnboardingStatus`** become the 4-key
  list; `program.done` = rows.length > 0 in the mock read.
- **`test/fakes/onboarding.ts`**: 4-section list; default demo 1/4 (school done
  → opens on `study`); `UI_MOCK_ONBOARDED=1` flips the flag with all four
  done; `empty` → 0/4.
- **`ExamsNudgeBanner` mock**: `test/fakes/advising.ts` mock exam/grade reads
  return empty rows for the demo student → banner visible with both links;
  add a fake variant with one filled to demo the single-link state. Rendered
  in `(advising)/layout.tsx` beside `OnboardingNag` behind the same `UI_MOCK`
  wiring in `container.ts`.
- **ExamsNudgeBanner gate (rev 6)**: the mock banner now also takes
  `profileComplete` from the onboarding mock (`onboardedAt !== null`); while
  the profile is incomplete (default/empty fakes) the banner is suppressed,
  and it shows only in the `onboarded` fake variant when exams/grades are
  empty. Update `test/fakes/onboarding.ts` to expose `profileComplete` on the
  mock read and add `examsNudgeVisible` cases to `onboarding.test.ts`.
- **Unchanged**: `school-step`, `sleep-step`,
  `mock-step-action.ts`, skip button, loading/error, callout/profile-banner
  components (text «X از ۴»).
- Test-ids: `onboarding-step-school|study|program|sleep`,
  `onboarding-submit-<key>`, `exams-nudge-banner`.

Reference implementations: study-step = `profile/_components/study-profile-form.*`;
program-step = `schedule/_components/school-program-form.*`; triad/states per
`mr-dan-frontend`.

### Demo gate (human — approved 2026-12-05)

`pnpm dev` with `UI_MOCK=1`: 4-step wizard incl. the full study form and the
weekly schedule step, each step saved independently, progress «X از ۴»,
prefill on revisit, skip, callout, layout banner, profile banner,
`exams-nudge-banner` with both links, mobile 360px. **Approved by human
2026-12-05 («عالی شده»).** Rev 6's profile-completeness gate is a small
reshape within this approved UI stage and is verified by AC-20 / its fakes
test; no new demo gate blocks the backend stage.

## Stage Backend

- `prisma/schema.prisma`: **only** `onboardedAt DateTime?` on `User` +
  migration `pnpm prisma migrate dev --name add_user_onboarded_at` (committed;
  no `db push`). **No schema change for the weekly school schedule or exams**
  — both reuse existing models (`SchoolProgramEntry`, `StudentExamResult`,
  `SchoolGrade`).
- `route-map.ts` helper + login decision in both auth actions (`loginUser`
  returns `onboardedAt` — additive).
- `getOnboardingStatus` (4-section read; program read via
  `SchoolProgramRepositoryPort.listByStudent`), `completeOnboardingIfNeeded`
  (4-section completeness, callers: profile + study-profile +
  **add-school-program** success paths), `markOnboardedOnce` port + Prisma
  adapter (error wrap with `cause`) + fake in `test/fakes/`; wired only in
  `container.ts`.
- `program` step wires the **existing** `AddSchoolProgramEntryUseCase` /
  `DeleteSchoolProgramEntryUseCase` through `addSchoolProgramEntryAction` /
  `deleteSchoolProgramEntryAction` (student-only `program:write` guard
  already in `assertPlanWrite`); `/onboarding` page reads the student's rows
  via `listSchoolProgram` for prefill and `program.done`.
- Decision 3b: presence-based keep semantics in `UpdateProfileUseCase` +
  `updateProfileAction`; absent-occupied-hours keep stays in
  `updateStudyProfileAction` (defense in depth; the wizard now sends the full
  set).
- `ExamsNudgeBanner`: real reads = `listStudentExamResults` /
  `listSchoolGrades` (existing student-scoped use cases) + `onboardedAt` from
  the onboarding read as the profile-completeness gate; condition purely
  derived; reads `onboardedAt` but never writes it; no write path.
- `OnboardingNag` in `(advising)/layout.tsx` + `ExamsNudgeBanner`; the dashboard
  callout and profile banner are suppressed so only the layout nag renders
  («X از ۴»).
- Admin filter + counselor scope as Decisions 7–8 (unchanged).

## Batches

1. **UI reshape (mock)** — 4 steps (full study form, program step), fakes
   updated, `exams-nudge-banner` mock + profile-completeness gate; grep predicates only.
2. **Demo gate** — human approval received 2026-12-05 («عالی شده»); rev 6
   reshape verified by AC-20 + fakes test (no separate gate).
3. **Backend wiring** — onboardedAt migration, redirect map, 4-section flag
   helper (program reader + new caller), partial-submit semantics, exams
   banner real reads + profile gate, admin filter, counselor scope, unit tests.
4. **Docs + e2e** — README, behavior doc, contract file, gated e2e.

**Q1 resolution (human, 2026-12):** all data is test-only; legacy flag-null
students may be dropped (`prisma migrate reset` in dev) — no legacy
special-casing; the flag-only invariant stands.

## Files

Create:
- `prisma/migrations/<timestamp>_add_user_onboarded_at/migration.sql` (via `prisma migrate dev`)
- `src/modules/advising/presentation/route-map.ts`
- `src/app/(advising)/onboarding/_components/program-step.{vm,view}.tsx` (rev 5)
- `src/modules/advising/application/profile-onboarding.ts` (+ `profile-onboarding.test.ts`)
- `src/components/advising/onboarding-nag.view.tsx` (banner, flag-gated)
- `src/components/advising/exams-nudge-banner.view.tsx` (rev 5, derived-only, rev 6 + `profileComplete` prop)
- `docs/behaviors/profile-onboarding.md`, `docs/contracts/post-login-onboarding.md`
- `tests/e2e/onboarding.spec.ts` (gated `E2E_ENABLED=true`)

Modify:
- `prisma/schema.prisma` (`User.onboardedAt DateTime?`)
- `src/app/(auth)/auth.actions.ts` (login decision)
- `src/modules/advising/application/{profile.ts,study-profile.ts,profile-onboarding.ts,school-program.ts}` (presence keep; helper; 4 sections; program caller; `examsNudgeVisible`)
- `src/app/(advising)/advising.actions.ts`, `src/app/(advising)/profile/study-profile.actions.ts`, `src/app/(advising)/schedule/school-program.actions.ts` (presence plumbing / helper caller)
- `src/modules/advising/domain/{models.ts,ports.ts}` (`onboardedAt` view, `markOnboardedOnce`, `onboarded` filter, `AdminUserRow.onboardedAt`) + prisma adapters
- `src/modules/advising/infrastructure/*` (counselor-scope WHERE; `listUsers` filter)
- `src/app/admin/users/page.tsx`, `src/app/admin/_components/users-table.{vm,view}.tsx`
- `src/app/(advising)/counselor/students/[studentId]/page.tsx` + `counselor-roster.view.tsx` (notice)
- `src/server/container.ts` (wiring, `UI_MOCK` fakes, program-read dependency, exams-banner selector)
- `src/app/(advising)/layout.tsx`, `src/app/(advising)/dashboard/{page,dashboard.vm,dashboard.view}.tsx`, `src/app/(advising)/profile/{page,profile-form.view}.tsx` (single nag surface: dashboard callout and profile banner removed)
- `src/app/(advising)/onboarding/{page.tsx,onboarding.vm.tsx,onboarding.view.tsx}` (4 steps, program rows read)
- `src/app/(advising)/onboarding/_components/study-step.{vm,view}.tsx` (full field set)
- `test/fakes/{onboarding,advising,admin-users}.ts`, `README.md`

## Contract: post-login-onboarding

- `dashboardHrefForRole(role: string): string` — student→`/dashboard`,
  counselor→`/counselor`, admin→`/admin/dashboard`, else→`/profile`.
  Invariant: a logged-in user is never dropped on a surface their role cannot render.
  — verify: `pnpm test src/modules/advising/presentation/route-map.test.ts`
- Login decision — invariant: the nag/redirect condition reads ONLY the stored
  flag (`onboardedAt === null` for students → `/onboarding`); the flag is set
  **exactly once** (idempotent `updateMany` on `onboardedAt: null`), never
  cleared, and its completeness condition is **exactly the 4 wizard sections
  (`school|study|program|sleep`) — the goal type is a normal profile field, and
  the physical profile and the exam/transcript data are never part of it**.
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- `GetOnboardingStatusUseCase.execute({actor})` →
  `{ sections: [{key,label,done}] (4 keys), doneCount, nextStep: 1|2|3|4|null, onboardedAt }`
  (student-only; non-student → `{ complete, sections: [] }`; read-only).
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- Weekly schedule invariant: the `program` step persists through the
  **existing** `AddSchoolProgramEntryUseCase`/`DeleteSchoolProgramEntryUseCase`
  (student-only `program:write`); no new Prisma model, no migration beyond
  `onboardedAt`; `program.done ⇔ listByStudent(studentId).length > 0`; the
  counselor continues to read the same rows in student detail.
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts src/modules/advising/application/school-program.test.ts`
- Partial-submit invariant: a wizard step submit that omits a sibling optional
  field NEVER erases it — `UpdateProfileUseCase` keeps stored values for
  absent fields (`grade|fieldOfStudy|goalType|schoolName|sleep/wake`), and
  `updateStudyProfileAction` keeps stored occupied minutes when all seven
  occupied fields are absent (the wizard `study` step sends the full set;
  the `/profile` form behavior is unchanged); present-but-empty still clears.
  — verify: `pnpm test src/modules/advising/application/profile.test.ts src/modules/advising/application/study-profile.test.ts`
- Exams nudge invariant: `ExamsNudgeBanner` visibility is derived ONLY from
  (a) profile completeness (`onboardedAt !== null`, passed in as
  `profileComplete`) AND (b) the student's `StudentExamResult`/`SchoolGrade`
  row counts; it is stateless, never writes `onboardedAt`, never affects
  flag-setting, and is suppressed entirely while the profile is incomplete.
  Renders for students only.
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts` (derived-selector cases incl. suppression) + `grep -rn "onboardedAt" src/components/advising/exams-nudge-banner.view.tsx | wc -l` = 0
- Edge: fresh register → flag null, 0/4, nextStep = step 1 (`school`).
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- Edge: partially complete step (`schoolMode` filled, `needId` null) →
  `study.done = false`; typed fields persist and the step re-opens prefilled.
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- Edge: skip → `/dashboard`, flag stays null, next login → `/onboarding`.
  — verify: `pnpm test tests/e2e/onboarding.spec.ts -g "skip"` (gated)
- Edge: onboarded student opens `/onboarding` directly → redirect `/dashboard`,
  no wizard markup; non-student → own dashboard.
  — verify: `pnpm test tests/e2e/onboarding.spec.ts -g "redirect"` (gated)
- Edge: completing the last section via the normal profile form, the study
  form, or by adding the first school-program row on `/schedule` sets the
  flag on that update path too.
  — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- Admin filter — invariant: the «وضعیت آنبوردینگ» filter (`all | onboarded |
  pending`) is one WHERE on BOTH row slice and total count; admin sees both states.
  — verify: `pnpm test src/modules/advising/application/admin-users.test.ts`
- Counselor scope — invariant: `listStudentsPaged` (mine + unassigned) and
  `listAssignableStudents` ALWAYS carry `onboardedAt != null`; an
  un-onboarded student is never listed, assignable, or renderable in detail.
  — verify: `pnpm test src/modules/advising/application/groups.test.ts`
- review_level: full (schema/migration + auth redirect + shared mutation
  semantics; `docs/contracts/post-login-onboarding.md` at implementation time).

## Acceptance Criteria — Stage UI (mock)

- [x] AC-1 [ui]: While `UI_MOCK=1`, the re-demo shows: a 4-step wizard (`school|study|program|sleep`) with no «اطلاعات بدنی» step, each step independently submittable (mock save advances to the next incomplete step and the step's values/rows are kept), progress «X از ۴» in steps, prefilled fields and school-program rows on revisit, working skip, layout banner keyed off the mock flag, and `exams-nudge-banner` in both fake variants (both-links and single-link). — verify: manual: pnpm dev + UI_MOCK=1, walk all 4 steps + skip + flag flip + exams-nudge variants evidence: human demo approved 2026-12-05 («عالی شده»); 4-step wizard + skip + flag flip + exams-nudge both/single-link variants observed
- [x] AC-2 [ui]: No physical step remains anywhere in the wizard; the physical form is untouched in `/profile/nutrition`. — verify: `grep -rn physical "src/app/(advising)/onboarding" | wc -l` evidence: 0
- [ ] AC-3 [ui]: The wizard renders exactly the 4 steps with stable test-ids `onboarding-step-school|study|program|sleep` and per-step submits `onboarding-submit-<key>`. — verify: `grep -rn 'ONBOARDING.STEP(' "src/app/(advising)/onboarding/_components"` lists exactly school, study, program, sleep and no `physical`/`goal`
- [x] AC-4 [ui]: While in the UI-mock stage, no schema/migration/real Server Action exists for this feature (AGENTS.md UI-first gate). — verify: `git diff HEAD --stat -- prisma/ | wc -l` and `grep -rl "use server" "src/app/(advising)/onboarding" | wc -l` evidence: both 0
- [x] AC-5 [ui]: Mock data reaches the views through the real ports/types (fake behind the same interface in `container.ts`), and the onboarding read no longer depends on the nutrition read. — verify: `grep -n "UI_MOCK" src/server/container.ts` and `grep -c nutrition src/modules/advising/application/profile-onboarding.ts` evidence: wiring present; 0
- [ ] AC-6 [ui]: The mock status fake derives progress from the new 4-section list with the same flag semantics (`empty` → 0/4, default → school done → opens on `study`). — verify: `pnpm test test/fakes/onboarding.test.ts`
- [ ] AC-18 [ui]: The `study` step form contains exactly the fields of `studyProfileSchema` — `schoolMode`, `needId`, `takesMockExams`, `otherOccupied0..6`, `homeworkAverageHours` — with Persian RTL labels matching the `/profile` study form. — verify: `grep -c "otherOccupied" "src/app/(advising)/onboarding/_components/study-step.view.tsx"` ≥ 7 and `grep -c "homeworkAverageHours\|needId" "src/app/(advising)/onboarding/_components/study-step.{vm,view}.tsx"` ≥ 2
- [ ] AC-19 [ui]: The `program` step adds/deletes weekly school-schedule rows (dayOfWeek شنبه…جمعه, subject from the catalog, hours) with test-ids `onboarding-step-program` / `onboarding-submit-program`, persisted in the mock store across step navigation (visual walkthrough is part of AC-1's demo). — verify: `pnpm test test/fakes/onboarding.test.ts` (row persists across step-navigation calls)
- [x] AC-20 [ui]: `exams-nudge-banner` renders only when the profile is complete (`onboardedAt !== null`) AND (exam count == 0 OR grade count == 0): suppressed entirely while the profile is incomplete, shows links to `/exams` and `/grades` (test-ids `exams-nudge-link-exams|grades`) for the missing sources only, and disappears when both are filled (both fake variants demoed under AC-1). — verify: `pnpm test test/fakes/onboarding.test.ts` evidence: pnpm test exit 0 (662 passed); examsNudgeVisible cases incl. suppression + profile-complete/both-filled pass; grep onboardedAt src/components/advising/exams-nudge-banner.view.tsx = 0

## Acceptance Criteria — Stage Backend

- [x] AC-7 [backend]: When an onboarded student logs in they land on `/dashboard`; counselor → `/counselor`; admin → `/admin/dashboard`; operator → `/profile`. — verify: `pnpm test src/modules/advising/presentation/route-map.test.ts` and gated `E2E_ENABLED=true pnpm exec playwright test tests/e2e/onboarding.spec.ts -g "role lands"` evidence: route-map.test.ts exit 0 (35 tests across 3 files); gated e2e `E2E_ENABLED=true pnpm exec playwright test tests/e2e/onboarding.spec.ts` exit 0 (6 passed), "role lands" passes.
- [x] AC-8 [backend]: When a student with `onboardedAt = null` logs in, they land on `/onboarding` — including after a prior skip. — verify: gated e2e `tests/e2e/onboarding.spec.ts -g "pull-back"` evidence: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/onboarding.spec.ts` exit 0 (6 passed), "pull-back" passes.
- [x] AC-9 [backend]: When a new user registers as a student, they land on `/onboarding`. — verify: gated e2e `tests/e2e/onboarding.spec.ts -g "register"` evidence: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/onboarding.spec.ts` exit 0 (6 passed), "register" passes.
- [x] AC-10 [backend]: While the flag is null, the nag renders on at least 2 surfaces with «پروفایلت را تکمیل کن تا مشاوره بگیری» and progress derived from fields; after the flag is set, none renders. — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts` + gated e2e `-g "nag"` evidence: profile-onboarding.test.ts part of the 35-test targeted run exit 0; gated e2e `E2E_ENABLED=true pnpm exec playwright test tests/e2e/onboarding.spec.ts` exit 0 (6 passed), "nag" passes.
- [x] AC-11 [backend]: When the last incomplete wizard step OR the last section via the normal profile/study/school-program forms is completed, the flag is set exactly once and the completeness condition counts exactly the 4 wizard sections (never the goal type, never the physical profile, never the exam data). — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts` evidence: pnpm test src/modules/advising/application/profile-onboarding.test.ts exit 0 (12 passed) — flag set once/idempotent, profile/study/add-school-program callers covered
- [x] AC-12 [backend]: When the flag is set, login lands on `/dashboard` and a direct `/onboarding` visit redirects away with no wizard markup. — verify: gated e2e `-g "onboarded redirects"` evidence: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/onboarding.spec.ts` exit 0 (6 passed), "onboarded redirects" passes.
- [x] AC-13 [backend]: When the migration runs, `User.onboardedAt DateTime?` exists, nullable, no drift; applied migrations are committed and never edited; no other schema change exists for this feature. — verify: `pnpm exec prisma migrate status` exit 0 and `grep -n "onboardedAt" prisma/schema.prisma` and `git diff HEAD -- prisma/schema.prisma | grep -E "^\+" | grep -v onboardedAt | wc -l` = 0 evidence: prisma migrate status exit 0 ("Database schema is up to date!"); schema.prisma:121 `onboardedAt DateTime?`; only diff addition is onboardedAt
- [x] AC-14 [backend]: When the admin applies the «وضعیت آنبوردینگ» filter on `/admin/users`, rows and total are narrowed by the same server-side WHERE, and the `onboardedAt` column shows the date or «—». — verify: `pnpm test src/modules/advising/application/admin-users.test.ts test/advising/integration.test.ts` evidence: exit 0 (32 tests). Fake tests assert `pending`/`onboarded`/`all` items+total and filter composition; the Prisma integration test asserts the real adapter's single WHERE narrows rows and count for `pending` (2) / `onboarded` (1) / `all` (3).
- [x] AC-15 [backend]: When a counselor lists students under any filter/page, no un-onboarded student is ever returned; direct detail access redirects with the honest notice and assignment fails with the same domain error. — verify: `pnpm test src/modules/advising/application/groups.test.ts` + gated e2e `-g "counselor scope"` evidence: groups.test.ts part of the 35-test targeted run exit 0; gated e2e `E2E_ENABLED=true pnpm exec playwright test tests/e2e/onboarding.spec.ts` exit 0 (6 passed), "counselor scope" provokes the real `/counselor/students/<id>` redirect.
- [x] AC-16 [backend]: When a wizard step submits alone, stored sibling fields survive: a sleep-only `updateProfileAction` submit keeps `grade`/`fieldOfStudy`/`goalType`; present-but-empty still clears; the `study` step submits the full `studyProfileSchema` so no occupied-hours data is lost. — verify: `pnpm test src/modules/advising/application/profile.test.ts src/modules/advising/application/study-profile.test.ts src/app/(advising)/profile/study-profile.actions.test.ts` evidence: exit 0 (20 tests). Covers sleep-only keep (`profile.test.ts`), present-but-empty clear (`profile.test.ts`), use-case occupied-hours keep (`study-profile.test.ts`), and action-level mapping that absent fields pass `otherOccupiedHours: undefined` (`study-profile.actions.test.ts`).
- [x] AC-21 [backend]: When the wizard `program` step saves a row, the row lands in `SchoolProgramEntry` via the existing student-only use cases (403-equivalent `ForbiddenError` for non-students preserved), the counselor student detail still lists it, and no new Prisma model/migration is created for the schedule. — verify: `pnpm test src/modules/advising/application/school-program.test.ts src/modules/advising/application/profile-onboarding.test.ts` evidence: both test files exit 0; migration set unchanged beyond onboardedAt
- [x] AC-22 [backend]: The exams nudge reads only `StudentExamResult`/`SchoolGrade` counts (student scope) plus the profile-completeness flag (read-only), never writes `onboardedAt`, sets no flag on any path, and is suppressed while the profile is incomplete. — verify: `pnpm test src/modules/advising/application/profile-onboarding.test.ts` (selector cases incl. suppression) and `grep -rn "onboardedAt" src/components/advising/exams-nudge-banner.view.tsx | wc -l` = 0 evidence: profile-onboarding.test.ts exit 0 (selector incl. suppression); grep = 0
- [x] AC-17 [backend]: Full gate green after implementation. — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` evidence: pnpm typecheck exit 0; pnpm lint exit 0; pnpm test exit 0 (92 files, 681 passed); pnpm build exit 0

## Manual Smoke Test Scenario

As a human on a fresh dev DB (`pnpm dev`, real backend):

1. Register a new student → landing on `/onboarding` («۰ از ۴», step «مدرسه و پایه»).
2. Save step 1 (مدرسه و پایه) only → logout → login again → `/onboarding` opens on
   step 2 («مشخصات تحصیلی») with step 1 counted done and its value prefilled.
3. Complete steps 2–3 (full study form incl. occupied hours and homework
   average) → step 3 «برنامهٔ هفتگی مدرسه»: add two rows (e.g. شنبه ریاضی ۲
   ساعت) → save; step counts done.
4. Click «رد کردن» on step 4 (ساعت خواب) → `/dashboard`; the layout banner
   «X از ۴» visible; `exams-nudge-banner` is NOT visible (profile incomplete);
   tour freely.
5. Logout → login → back on `/onboarding` (pull-back, flag still null).
6. Complete the remaining step (ساعت خواب; physical form is never asked for) →
   «پروفایل شما کامل شد» → dashboard, no onboarding nag anywhere; the exams
   nudge now appears (exams not filled) — it was suppressed until this point;
   `/exams` and `/grades` forms work as today; after entering one exam result
   the nudge narrows to the grades link, after a grade row it disappears.
7. As counselor, open that student → «برنامهٔ مدرسه» accordion shows the
   wizard-entered rows.
8. As admin on `/admin/users`: filter «وضعیت آنبوردینگ» → «onboard-نشده» shows
   only flag-null students with «—»; «onboard-شده» shows the date.

verify: manual: steps 1–8 observed in browser; covers AC-8/9/10/11/12/14/15/21/22 e2e.

## Documentation impact

- `README.md`: «پس از ورود» role→landing table + `/onboarding` wizard
  semantics updated to the 4 steps (`school|study|program|sleep` — مدرسه و پایه،
  مشخصات تحصیلی کامل، برنامهٔ هفتگی مدرسه، ساعت خواب),
  each saved independently and prefilled on return; the weekly school
  schedule reuses the same rows as `/schedule` (one source of truth,
  counselor-readable); physical info explicitly out of onboarding (stays in
  `/profile/nutrition`); exam/transcript explicitly out of onboarding — the
  `exams-nudge-banner` nudge with links to `/exams`+`/grades` while either is
  empty **and only after the profile is complete (`onboardedAt` set)**; it
  never affects the onboarding flag; skip = session-only; flag
  `onboardedAt` set when all 4 steps are done; nag surfaces while null;
  `/admin/users` filter row; counselor rule.
- New env: none (`UI_MOCK` already documented). New config keys: none.
- `docs/behaviors/profile-onboarding.md` — `source_files` must list
  `src/app/(auth)/auth.actions.ts`, `src/modules/advising/presentation/route-map.ts`,
  `src/modules/advising/application/{profile-onboarding.ts,profile.ts,school-program.ts}`,
  `src/app/(advising)/{advising.actions.ts,profile/study-profile.actions.ts,schedule/school-program.actions.ts}`,
  `prisma/schema.prisma`, `src/app/(advising)/onboarding/**`,
  `src/components/advising/{onboarding-nag.view.tsx,exams-nudge-banner.view.tsx}`,
  `src/app/(advising)/dashboard/dashboard.view.tsx`,
  `src/app/(advising)/profile/profile-form.view.tsx`,
  `src/app/admin/_components/users-table.view.tsx`,
  `src/modules/advising/infrastructure/` (counselor-scope WHERE),
  `src/app/(advising)/counselor/students/[studentId]/page.tsx`.
- `docs/contracts/post-login-onboarding.md` (review_level: full).
- CHANGELOG draft (write only after final approval): «ورود به داشبورد نقش هدایت می‌شود؛ دانش‌آموز تازه‌وارد تا تکمیل پروفایل در هر ورود به ویزارد چهارگامی برمی‌گردد (مدرسه و پایه، مشخصات تحصیلی کامل، برنامهٔ هفتگی مدرسه، ساعت خواب) که هر گام جداگانه ذخیره و در بازگشت پیش‌پر می‌شود و برنامهٔ مدرسه همان ردیف‌های /schedule است؛ اطلاعات بدنی و آزمون/کارنامه جزو آنبوردینگ نیستند و نوار یادآور آزمون/کارنامه فقط پس از تکمیل پروفایل (onboardedAt) و تا پر شدن داده‌ها با لینک به /exams و /grades نمایش داده می‌شود؛ تکمیل آخرین گام فلگ onboardedAt را یک‌بار برمی‌گرداند و همهٔ هشدارها خاموش می‌شوند؛ ادمین دانش‌آموزان onboard-نشده را در /admin/users فیلتر می‌کند و لیست مشاور فقط شامل دانش‌آموزان onboard-شده است.»

## Open questions

1. ~~Legacy students~~ — **CLOSED by human (2026-12):** all data test-only; no special-casing.
2. ~~Counselor nudge~~ — **CLOSED:** student-only nag (Decision 8).
3. Exact field membership confirmed by rev 5 field-mapping against
   `updateProfileSchema` + `studyProfileSchema` (grep, table above); the
   remaining re-demo-gate confirmations: (a) `schoolName` optional in step 2,
   (b) `study.done` = `schoolMode+needId+takesMockExams` (occupied hours and
   homework average may legitimately be 0/unset), (c) `program.done` = ≥1
   row — human confirms at the re-demo gate.
4. ~~Exam/transcript step vs. banner~~ — **DECIDED (Decision 9): banner +
   link, not a wizard step; exams never gate `onboardedAt`.** The human can
   veto at the re-demo gate; a veto means inserting a 6th step, not
   reopening the flag semantics.
5. ~~ExamsNudgeBanner gating (rev 6)~~ — **DECIDED (Decision 10): profile
   completeness (`onboardedAt !== null`); banner-only, never affects
   `onboardedAt`. Closed.**