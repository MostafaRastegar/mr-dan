# Contract: counselor-student-snapshot

review_level: full · source: `.opencode/plans/counselor-student-snapshot.md`

## Signatures

- `GetStudentSnapshotUseCase.execute({ actor, studentId }) → StudentSnapshotView` (throws `ForbiddenError`)
- `readStudentDetail(actor, studentId) → StudentDetailData` with `snapshot` populated for authorized actors, `null` otherwise.

## Invariants

1. **Ownership rail on every read** — counselor-of-record (`plan:write` ∧ `owner.counselorId === actor.id`) or a `supervise:read` holder (read-only); any other actor → `ForbiddenError`, no data.
   — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
2. **No cross-student leakage** — a counselor never receives rows for a student outside their group, even when another counselor's student id is passed.
   — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
3. **No mutation this phase** — zero write/use-case/db-write files in the diff.
   — verify: manual: `git diff --name-only` shows only read paths, views, fakes, tests.
4. **Admin read-only** — admin is read-only through the same surface and never gets `canWrite=true`.
   — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
5. **One read surface for both roles** — counselor-of-record and `supervise:read` both receive the read-only homework/nutrition/free-time blocks, built from `assertPlanRead`-guarded read use cases; only plan data stays writable, and only for the counselor.
   — verify: `pnpm vitest run "src/app/(advising)/counselor/students/[studentId]/student-detail.read.test.ts"`

## Shipped notes

- The production path always wires `GetStudentSnapshotUseCase` to the Prisma adapters; `UI_MOCK=1` remains the project's dev-only seam (fakes in `test/fakes/`, states via `UI_MOCK_EMPTY=1` / `UI_MOCK_FAIL=1`) and is documented once in the README. The seam is guarded by `env.UI_MOCK && env.NODE_ENV !== "production"` and that guard is asserted by `src/server/container.test.ts`.
- `readStudentDetail` composes the study-plan read, the snapshot use case and the three planning reads; each planning read settles independently, so one failing block is `null` (honest read-failed state) while the others render.
- `listResultsWithRows` selects explicit columns, maps `timeStatus`/`errorType` to the domain unions (unknown value throws), orders subject rows by `subject, volume` and results by `updatedAt desc`; the use case then orders exams by `examDate desc` with a null date last.
- No schema change, no migration, no seed change, no write path.

## Edges

- No exams / no grades / no goal → empty arrays, honest Persian empty states, never an error, never fabricated rows.
  — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts -t snapshot_empty`
- A failed read propagates as the honest error state for that block — never `.catch(() => [])`.
  — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
- `weakChapterIds` pointing at a deleted/retired chapter → raw-id fallback chip, no crash.
  — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
- Karname newest `examDate` first; legacy exam (`examDate: null`) sorts last.
  — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
- 5.8 hook: no port or repository is imported anywhere in the route directory; reads go through `getContainer()` use cases, with the student view assembled in `student-detail.read.ts`, so `StudentContext` re-wires that file beside the page instead of rewriting the views. The three planning blocks are composed there too, not inside `GetStudentSnapshotUseCase`.
  — verify: `! grep -rniE "domain/ports|repositor" "src/app/(advising)/counselor/students/[studentId]/"`
