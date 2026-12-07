# Contract — post-login-onboarding

Review level: full. Behavior: [`docs/behaviors/profile-onboarding.md`](../behaviors/profile-onboarding.md).

## Landing map

`dashboardHrefForRole(role: string): string` in
`src/modules/advising/presentation/route-map.ts` — student → `/dashboard`,
counselor → `/counselor`, admin → `/admin/dashboard`, else → `/profile`.
`postLoginHref({ role, onboardedAt })` adds the pull-back: a student with
`onboardedAt === null` → `/onboarding`. `loginAction` and `registerAction` call
it and `redirect()` outside `runAction`. Invariant: a logged-in user is never
dropped on a surface their role cannot render.

## Stored flag

`User.onboardedAt DateTime?` (migration `add_user_onboarded_at`). The nag/redirect
condition reads ONLY this flag. It is set **exactly once** by
`UserRepositoryPort.markOnboardedOnce`, implemented as
`updateMany({ where: { id, onboardedAt: null }, data: { onboardedAt: now } })`
(idempotent, never overwrites, never cleared). Its completeness condition is
exactly the four wizard sections `school|study|program|sleep`; goal type, the
physical profile and exam/transcript data are never part of it.

## Onboarding read

`GetOnboardingStatusUseCase.execute({ actor })` →
`{ sections: [{ key, label, done }] (4 keys), doneCount, nextStep: 1..4|null,
onboardedAt }`. Student-only; a non-student gets `{ sections: [], doneCount: 0,
nextStep: null, onboardedAt: null }`. Read-only. `program.done ⇔
SchoolProgramRepositoryPort.listByStudent(studentId).length > 0`.

## Flag writer

`completeOnboardingIfNeeded({ userId, users, program })` recomputes the five
sections from stored fields and calls `markOnboardedOnce` only when all are done
and the flag is null. Callers: `UpdateProfileUseCase`,
`UpdateStudyProfileUseCase`, `AddSchoolProgramEntryUseCase` success paths.

## Weekly schedule

The `program` step reuses `AddSchoolProgramEntryUseCase` /
`DeleteSchoolProgramEntryUseCase` through `addSchoolProgramEntryAction` /
`deleteSchoolProgramEntryAction` (student-only `program:write`). No new Prisma
model, no migration beyond `onboardedAt`. The counselor reads the same rows in
student detail.

## Partial-submit safety

A wizard step submit that omits a sibling optional field never erases it.
`UpdateProfileUseCase` keeps stored `grade|fieldOfStudy|goalType|schoolName|sleep/
wake` for absent fields; `updateStudyProfileAction` keeps stored occupied minutes
when all seven occupied fields are absent. A present-but-empty field still
clears. `/profile` full-form behavior is unchanged.

## Exams nudge

`ExamsNudgeBanner` visibility is derived ONLY from profile completeness
(`onboardedAt !== null`, passed in as `profileComplete`; default `true`) AND the
student's `StudentExamResult`/`SchoolGrade` row counts. It is stateless, never
writes `onboardedAt`, never affects flag-setting, and is suppressed entirely while
the profile is incomplete. Students only.
`grep -rn "onboardedAt" src/components/advising/exams-nudge-banner.view.tsx`
returns 0 (it takes `profileComplete`, not the flag).

## Admin filter

`AdminUserListQuery.onboarded?: "all" | "onboarded" | "pending"` flows through
`ListUsersUseCase` to the Prisma adapter, which applies ONE WHERE to both the row
slice and the total count (no default narrowing). `AdminUserRow.onboardedAt:
string | null` renders as a date or «—».

## Counselor scope

`listStudentsPaged` (mine + unassigned, any filter/page) and
`listAssignableStudents` ALWAYS carry `onboardedAt != null`. `readStudentDetail`
throws `StudentNotOnboardedError` (a `ForbiddenError`) before the context read
when the loaded student is un-onboarded; the detail page redirects to
`/counselor/students?notice=not-onboarded` and the roster shows «این دانش‌آموز
پروفایل خود را کامل نکرده است و قابل مشاوره نیست». `assignToGroup` re-checks
server-side with the same error.

## Verification

- `pnpm test src/modules/advising/presentation/route-map.test.ts`
- `pnpm test src/modules/advising/application/profile-onboarding.test.ts`
- `pnpm test src/modules/advising/application/profile.test.ts src/modules/advising/application/study-profile.test.ts`
- `pnpm test src/modules/advising/application/admin-users.test.ts`
- `pnpm test src/modules/advising/application/groups.test.ts`
- `pnpm test src/modules/advising/application/school-program.test.ts`
- `grep -rn "onboardedAt" src/components/advising/exams-nudge-banner.view.tsx | wc -l` = 0
- `pnpm exec prisma migrate status` exit 0
- Gated e2e: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/onboarding.spec.ts`
