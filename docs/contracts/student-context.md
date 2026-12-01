# Contract: student-context

review_level: full · source: `.opencode/plans/student-context.md` ·
behaviour: `docs/behaviors/counselor-student-snapshot.md`

## Signature

`GetStudentContextUseCase.execute({ actor, studentId, dayKey? }) → StudentContextView`
(throws `ForbiddenError`; `dayKey` defaults to today's Iran day key).

`StudentContextView = { canWrite, goalType, plan, exams, grades, weeklyHistory,
homework, nutrition, freeTime, examContexts }`; every block except `plan` is
`SnapshotBlock<T>` (`{status:"ok",data}` | `{status:"failed"}`). `plan` is the
anchor: its read failure throws like today's page error.

## Invariants

1. No block read precedes the rail (only the `users.findById` owner lookup does).
   Allowed: counselor-of-record (`plan:write` ∧ `owner.counselorId === actor.id`)
   or a `supervise:read` holder (admin, read-only). Everyone else gets
   `ForbiddenError` with zero block reads. Admin `canWrite === false`.
   — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t ownership`
2. After the rail, every read is `studentId`-scoped; no other student's rows in
   any block, `examContexts` included (only this student's karname exam ids).
   — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t self_scoped`
3. Per-block failure is distinguishable from an empty block: failed is
   `{status:"failed"}`, empty is `{status:"ok",data:[]}`; the read-failed UI keeps
   working.
   — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t block_failure`
4. `plan` failure propagates (page error), never a failed-block placeholder.
   — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t plan_anchor`
5. `application/student-context.ts` imports neither `infrastructure` nor
   `@prisma/client` (case-insensitive).
   — verify: `! grep -rniE "modules/advising/infrastructure|@prisma/client" src/modules/advising/application/student-context.ts`
6. No mutation: no Server Action, no write use case, no adapter write method.
   — verify: `git diff --name-only`
7. Empty student → valid empties for every block, never a throw.
   — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t context_empty`
8. Empty `examIds` → `listForExams` returns `[]` without a query.
   — verify: `pnpm vitest run test/advising/student-context-integration.test.ts`

## Deletion rule

`GetStudentSnapshotUseCase` is absorbed and deleted; the container wires exactly
one student read use case (`getStudentContext`).
— verify: `! grep -rn "GetStudentSnapshotUseCase\|getStudentSnapshot" src/ test/`

## Compatibility

`StudentDetailData` keeps `{view, canWrite, supervision, snapshot}`; no
`_components/`, `view.tsx`, `vm.tsx` or `page.tsx` changes. `StudentSnapshotView`
survives as a `Pick` alias (plus a type-only re-export at the old path) so the
signed-off 5.7 views compile untouched.
