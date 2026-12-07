---
last_verified: 2026-12-07
source_files: src/app/(auth)/auth.actions.ts, src/modules/advising/presentation/route-map.ts, src/modules/advising/presentation/route-map.test.ts, src/modules/advising/application/profile-onboarding.ts, src/modules/advising/application/profile-onboarding.test.ts, src/modules/advising/application/profile.ts, src/modules/advising/application/profile.test.ts, src/modules/advising/application/study-profile.ts, src/modules/advising/application/study-profile.test.ts, src/modules/advising/application/school-program.ts, src/modules/advising/application/admin-users.test.ts, src/modules/advising/application/groups.ts, src/modules/advising/domain/ports.ts, src/modules/advising/domain/models.ts, src/modules/advising/domain/errors.ts, src/app/(advising)/advising.actions.ts, src/app/(advising)/profile/study-profile.actions.ts, src/app/(advising)/profile/study-profile.actions.test.ts, src/app/(advising)/schedule/school-program.actions.ts, prisma/schema.prisma, prisma/migrations/20261207094149_add_user_onboarded_at/migration.sql, src/app/(advising)/onboarding/page.tsx, src/app/(advising)/onboarding/onboarding.vm.tsx, src/app/(advising)/onboarding/onboarding.view.tsx, src/app/(advising)/onboarding/_components/school-step.view.tsx, src/app/(advising)/onboarding/_components/study-step.view.tsx, src/app/(advising)/onboarding/_components/program-step.vm.tsx, src/app/(advising)/onboarding/_components/sleep-step.view.tsx, src/components/advising/onboarding-nag.view.tsx, src/components/advising/exams-nudge-banner.view.tsx, src/app/(advising)/layout.tsx, src/app/(advising)/dashboard/dashboard.view.tsx, src/app/(advising)/profile/profile-form.view.tsx, src/app/admin/_components/users-table.view.tsx, src/app/admin/_components/users-table.vm.tsx, src/app/admin/users/page.tsx, src/modules/advising/infrastructure/prisma-user-repository.ts, src/modules/advising/infrastructure/prisma-admin-users-repository.ts, src/app/(advising)/counselor/students/page.tsx, src/app/(advising)/counselor/students/counselor-roster.vm.tsx, src/app/(advising)/counselor/students/counselor-roster.view.tsx, src/app/(advising)/counselor/students/[studentId]/page.tsx, src/app/(advising)/counselor/students/[studentId]/student-detail.read.test.ts, test/advising/integration.test.ts, tests/e2e/onboarding.spec.ts, src/app/(advising)/counselor/students/[studentId]/student-detail.read.ts, test/fakes/advising.ts, test/fakes/onboarding.ts, test/fakes/onboarding.test.ts, playwright.config.ts
---

# Profile onboarding (post-login)

## What users can do now

Every user lands on the surface their role can render after logging in or
registering. A student whose onboarding flag is still null is pulled back to the
five-step wizard on every login until they finish or skip it for that session. A
counselor only ever sees students who finished onboarding.

## How it behaves

- When any user logs in or registers, `postLoginHref` decides the target: a
  student with `onboardedAt === null` goes to `/onboarding`; otherwise the role
  map sends counselor → `/counselor`, admin → `/admin/dashboard`, student →
  `/dashboard`, and any other role → `/profile`. The redirect runs outside
  `runAction`, so it is never swallowed.
- The wizard `/onboarding` has four steps: `school` (مدرسه و پایه → `grade`,
  `fieldOfStudy`, optional `schoolName`), `study` (مشخصات تحصیلی with the full
  `studyProfileSchema` field set), `program` (برنامهٔ هفتگی مدرسه), and `sleep`
  (ساعت خواب → sleep/wake minutes). The goal type is a normal profile field, not
  a wizard step. Progress reads «X از ۴». Steps are gated sequentially: a later
  step cannot be entered before its predecessors are complete.
- Every step saves independently through the real Server Actions
  (`updateProfileAction`, `updateStudyProfileAction`, the existing
  `addSchoolProgramEntryAction`/`deleteSchoolProgramEntryAction`). Returning to a
  step prefills what was stored. A step submit never erases sibling fields:
  absent fields keep their stored value (`UpdateProfileUseCase` presence-keep;
  `updateStudyProfileAction` keeps occupied minutes when all seven are absent),
  while a present-but-empty field still clears.
- The school-program step persists rows individually through the existing
  student-only use cases; `program.done` is true iff at least one
  `SchoolProgramEntry` row exists. No new Prisma model or migration is added for
  the schedule, and the counselor reads the same rows in student detail.
- The identity fields `fullName`/`email` ride along prefilled hidden on the
  profile-backed steps; the wizard is a card shell, not a second identity form.
- Skip («رد کردن، بعداً») navigates to `/dashboard` for the session only; the
  flag stays null and the next login pulls the student back.
- When the last of the four sections is completed — in the wizard, from the normal
  `/profile` or study-profile forms, or by adding the first school-program row on
  `/schedule` — `completeOnboardingIfNeeded` recomputes the four sections from
  stored fields and calls `UserRepositoryPort.markOnboardedOnce`. That write is an
  `updateMany` guarded by `onboardedAt: null`, so it lands exactly once, is
  idempotent, and is never cleared. Completeness is exactly
  `school|study|program|sleep`; goal type, the physical profile and
  exam/transcript data are never part of it.
- While the flag is null, `OnboardingNag` renders once per advising surface from
  the layout (suppressed on `/onboarding` itself) with derived progress and a CTA
  to `/onboarding`. No second banner co-renders on the dashboard or profile.
  After the flag is set, it does not render.
- An onboarded student who opens `/onboarding` directly is redirected to
  `/dashboard` with no wizard markup; a non-student is redirected to their own
  dashboard via the role map.
- `ExamsNudgeBanner` renders only when the profile is complete
  (`onboardedAt !== null`, passed in as `profileComplete`) AND the student has
  zero exam results or zero school grades. It links only to the missing source
  (`/exams`, `/grades`), disappears once both are filled, and is suppressed
  entirely while the profile is incomplete. It reads counts and the flag, never
  writes `onboardedAt`, and sets no flag on any path.
- On `/admin/users` the «وضعیت آنبوردینگ» filter uses the `onboarded` URL param
  (`all` | `onboarded` | `pending`) and applies one WHERE to both the row slice
  and the total count (no default narrowing). An `onboardedAt` column shows the
  date or «—».
- Counselor scope: `listStudentsPaged` (both the «mine» and «unassigned» scopes,
  under any filter/page) and `listAssignableStudents` always carry
  `onboardedAt != null`. Opening an un-onboarded student's detail throws
  `StudentNotOnboardedError` (a `ForbiddenError`) and the page redirects to
  `/counselor/students?notice=not-onboarded` with the roster notice «این
  دانش‌آموز پروفایل خود را کامل نکرده است و قابل مشاوره نیست»; `assignToGroup`
  re-checks on the server with the same error.

## What it does NOT do

- No exam/transcript wizard step; exams never gate `onboardedAt`.
- No physical-profile step; it stays in `/profile/nutrition`.
- No dismissal state for the exams nudge; it is purely derived.
- No flag clearing on any path; `onboardedAt` is write-once.
- No background job or scheduler; the flag flips only on a user-triggered save.
- No legacy special-casing: pre-existing flag-null rows are treated as un-onboarded.
