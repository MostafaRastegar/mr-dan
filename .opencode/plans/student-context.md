# Plan: student-context (roadmap ۵.۸ — `StudentContext` aggregator)

Feature: one application-layer read model that returns the whole recorded picture of a student
in a single call — the 5.7 snapshot facts (exams, grades, weekly history, `canWrite`, `goalType`)
plus the plan/adherence view, the three supervision blocks (homework, nutrition, free time) and
the exam `ExamSubjectBudget`/`ExamSubjectWeight` capacity/weights — so the 5.11 AI prompt mapper
can consume one typed view.
Phases.md anchor: ۵.۸ (`advising-roadmap-5x.md`). Effort: `full`. `review_level: full`.
Stack pinned per `mro-project-stack` — unchanged.

**Explicitly NOT in this phase:** no UI change (no markup, no view/vm/page/test-id edit),
no schema change, no migration, no new mutation, no new capability, no prompt mapper (5.11),
no block cache. Pure application refactor of the read path, behavior identical.

Prior findings: `.opencode/reviews/counselor-student-snapshot.md` — HIGH: the three planning
blocks (homework/nutrition/free time) are composed in `student-detail.read.ts:39-43` via
`Promise.allSettled`, the page consumes `StudentDetailData` (not a snapshot-only type), and 5.8
is therefore allowed to re-wire that file — carried as a constraint; MEDIUM: the old verify grep
was case-sensitive (`grep -rni` is required so a lowercase module path cannot slip through) —
carried into AC-5 below.

Skills loaded: `mro-project-stack`, `mro-data-model`, `mr-dan-architecture`,
`mr-dan-feature-workflow`, `mr-dan-testing-parity`.

## Baseline (verified)

- `GetStudentSnapshotUseCase` (`application/student-snapshot.ts:92`) returns
  `{canWrite, goalType, exams, grades, weeklyHistory}` with `SnapshotBlock<T>` failure semantics;
  rail = `plan:write` ∧ counselor-of-record, or `supervise:read` (read-only); rail runs before
  (`ForbiddenError` before any block read; only the owner lookup precedes it).
- The three supervision blocks are read in `student-detail.read.ts` via
  `listHomework` (`Page<HomeworkItem>`), `getNutritionOverview` (`NutritionOverview`),
  `getDayBudget` (`DayBudget`, needs `dayKey`) — each `assertPlanRead`-guarded; a failed block
  becomes `null` (`SupervisionSections`), rendered as an honest read-failed state.
- `StudentDetailData = {view: StudentStudyPlanView, canWrite, supervision, snapshot}`;
  `view` comes from `GetStudentStudyPlanUseCase` and is the page's anchor (its failure = page
  error today — must stay that way).
- `ExamBudgetRepositoryPort.getForExam(examId)` exists but is per-exam only; `ExamBudgetRow`/
  `ExamWeight` are exam-keyed occurrence data, not student-keyed (schema: per-occurrence rows).
- Wiring: `container.ts:220,372,459` (`getStudentSnapshot`), `:416,420,424,458`
  (`listHomework`, `getDayBudget`, `getNutritionOverview`, `getStudentStudyPlan`).

## Design decisions & trade-offs

1. **Output shape: one nested object (default, OQ-1).**
   `StudentContextView = {canWrite, goalType, plan, exams, grades, weeklyHistory, homework,
   nutrition, freeTime, examContexts}`. Nested reuses the existing block types verbatim
   (`StudentStudyPlanView`, `Page<HomeworkItem>`, `NutritionOverview`, `DayBudget`,
   `SnapshotBlock<…>`); flat would force renamed parallel types and churn in `read.ts`/tests for
   zero benefit. Cost of flat: ~40 lines of type duplication + mapper confusion; cost of nested:
   a slightly deeper access path in 5.11 (cosmetic).
2. **Capacity/weights: included now (default, OQ-2).** Roadmap 5.8's goal text names them
   ("همان واقعیت‌های ۵.۷ + ظرفیت/وزن‌ها") and its draft AC says one call returns them; deferring
   to 5.11 would re-open this file there anyway. They arrive as a separate top-level block
   `examContexts: SnapshotBlock<ExamContextRow[]>` (`ExamContextRow = {examId, budgets,
   weights}`), NOT nested under the karname block, so a failed budget read cannot hide karname
   data. The 5.11 mapper joins by `examId`. Cost of including: one port method + one adapter
   method + fake data (~60 lines). Cost of deferring: contradicts the roadmap AC and spreads the
   one-call contract across two phases.
3. **Batch read, no N+1 (default, OQ-3).** Additive
   `ExamBudgetRepositoryPort.listForExams(examIds): Promise<{examId, budgets, weights}[]>`
   (one `findMany` where `examId in ids`) in the existing `prisma-exam-budget-repository`
   adapter. Looping `getForExam` per exam would be the N+1 the data-model rules ban; a student
   with 40 karname exams would fire 81 queries. Cost: one more adapter method to test.
4. **Absorb, do not parallel (delete-or-absorb rule).** `GetStudentSnapshotUseCase` is redundant
   once `StudentContext` exists: `application/student-snapshot.ts` becomes
   `application/student-context.ts` — the rail, the exams/grades/weekly/chapters logic and the
   `SnapshotBlock` types move into `GetStudentContextUseCase`, which additionally composes the
   four existing authorized read use cases (`getStudentStudyPlan`, `listHomework`,
   `getNutritionOverview`, `getDayBudget`) as blocks. One near-identical read use case, not two.
   The old file and its test file are deleted (renamed), `getStudentSnapshot` leaves the
   container, `StudentSnapshotView` survives only as a `Pick` alias so views keep compiling.
5. **Plan is the anchor block, not a `SnapshotBlock`.** Today a `getStudentStudyPlan` failure is
   a page error; a homework failure is `null`. Keep both semantics exactly: `plan` throws
   through, the other five blocks fail independently. Behavior-identical, honest.
6. **`StudentDetailData` keeps its current shape (default, OQ-4).** `read.ts` maps the one
   context view into the same `{view, canWrite, supervision, snapshot}` fields — so no
   `_components/*` view, `vm`, `page.tsx` or test-id diff is needed and "no UI change" is
   structural, not aspirational. The 5.11 mapper consumes `StudentContextView` from the
   container, not from `StudentDetailData`, so the later shape change is deferred to whoever
   first needs it (5.9 dashboard).
7. **`dayKey`:** input field on `execute({actor, studentId, dayKey?})`, default
   `iranDayKey(new Date())` — explicit, so unit tests are deterministic.

## Stage Backend — files

There is no UI gate in this phase: behavior is unchanged and the 5.7 UI gate is already signed
off; only the composition moves, so a mock-build/demo cycle would show exactly today's page.
Stage UI does not exist here by design.

- `src/modules/advising/domain/ports.ts` — additive
  `listForExams(examIds: readonly string[]): Promise<ExamContext[]>` on
  `ExamBudgetRepositoryPort` (port addition only; `ExamContext = {examId, budgets, weights}`
  type in `domain/models.ts`).
- `src/modules/advising/domain/models.ts` — `ExamContext` (exported, port-shaped).
- `src/modules/advising/application/student-context.ts` — **new**, absorbs
  `student-snapshot.ts`: rail first (`ForbiddenError` before any block read), then
  `Promise.all` of five `SnapshotBlock`s (homework, nutrition, freeTime, exams, grades,
  weeklyHistory) + `examContexts` block; `plan` read throws through (anchor). Deps: the five
  existing ports (`users`, `exams`, `grades`, `weekly`, `chapters`, `examBudgets`) + the four
  existing read use cases. Exports `StudentContextView`, `SnapshotBlock`, the snapshot types,
  and `StudentSnapshotView` = `Pick<StudentContextView, "canWrite"|"goalType"|"exams"|"grades"|
  "weeklyHistory">`.
- `src/modules/advising/application/student-snapshot.ts` — **deleted** (absorbed; its test file
  renamed with it).
- `src/modules/advising/infrastructure/prisma-exam-budget-repository.ts` — implement
  `listForExams` (single `findMany({where: {examId: {in: ids}}}`, explicit select, row→domain
  mapping, error wrap with `cause`; empty ids → `[]`, no query).
- `src/server/container.ts` — wire `getStudentContext` in the real branch; remove
  `getStudentSnapshot`; the `UI_MOCK=1` dev branch builds the same context from the existing
  fakes; `container.test.ts` production-guard test updated if it names the old key.
- `test/fakes/in-memory-student-snapshot.ts` — extended with budget/weight rows per fake exam
  (fakes stay; no new fake file unless the context needs a store it lacks).
- `src/app/(advising)/counselor/students/[studentId]/student-detail.read.ts` — body becomes:
  one `getStudentContext.execute({actor, studentId, dayKey})`, then map to the unchanged
  `StudentDetailData` (`plan`→`view`, `canWrite`, blocks→`supervision` via
  `status === "ok" ? value : null`, snapshot subset→`snapshot`). The `Promise.allSettled` over
  three use cases disappears — failure semantics now live in `SnapshotBlock`.
- Tests (below). No `page.tsx`/`vm.tsx`/`view.tsx`/`test-ids.ts`/`schema.prisma` change.

## Contract: student-context

- Signature: `GetStudentContextUseCase.execute({actor, studentId, dayKey?}) → StudentContextView`
  (throws `ForbiddenError`; `dayKey` defaults to today's Iran day key).
- Invariant 1: no block read precedes the rail (the only earlier read is the `users.findById`
  owner lookup) — counselor-of-record (`plan:write` ∧
  `owner.counselorId === actor.id`) or `supervise:read` holder; everyone else gets
  `ForbiddenError` with zero block reads. Rules identical to 5.7; admin `canWrite === false`.
  — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t ownership`
- Invariant 2: after the rail, every read is `studentId`-scoped; no other student's rows can
  appear in any block (incl. `examContexts`, which are exam-keyed but only for this student's
  karname exams). — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t self_scoped`
- Invariant 3: per-block failure is distinguishable from an empty block — a failed block is
  `{status: "failed"}`, an empty one `{status: "ok", data: []}` (or the empty domain value);
  the read-failed UI keeps working. — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t block_failure`
- Invariant 4: `plan` is the anchor — a plan-read failure propagates (page error), never a
  failed-block placeholder. — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t plan_anchor`
- Invariant 5: no `infrastructure`/`@prisma/client` import anywhere in
  `application/student-context.ts`; the case-insensitive check (per prior-review nit).
  — verify: `! grep -rniE "modules/advising/infrastructure|@prisma/client" src/modules/advising/application/student-context.ts`
- Invariant 6: no mutation — the diff adds no Server Action, no write use case, no adapter
  write method. — verify: manual: `git diff --name-only` shows only the read-path files listed above
- Edge: student with no data at all (no plan, no homework, no meals, no budget, no karname,
  no grades, no weeks) → `StudentContextView` with valid empties (`plan.plan === null`, empty
  arrays), never a throw, never fabricated rows.
  — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t context_empty`
- Edge: one block's read throws → only that block is `failed`; every other block still `ok`
  (incl. karname when `examContexts` fails, and vice versa).
  — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t block_failure`
- Edge: empty `examIds` → `listForExams` returns `[]` without hitting the DB.
  — verify: `pnpm vitest run test/advising/student-context-integration.test.ts`
- Edge: `page.tsx` behavior unchanged — same sections, same empty/read-failed/forbidden states.
  — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/access-control.spec.ts -g "student snapshot"`
- review_level: full (authz-bearing backend refactor; human confirms at plan gate).

## Manual Smoke Test Scenario

Real backend (`docker compose up -d && pnpm dev`): login counselor A (owner of student S) →
`/counselor/students/{S.id}` → the page is byte-for-byte today's: goal tag, plan editor,
homework/nutrition/free-time blocks, weekly history, karname, grades. Login counselor B
(non-owner) → ownership error/redirect. Login admin → read-only. — verify: manual: human runs
the three logins and confirms no visible change (AC-8)

## Tests

- `src/modules/advising/application/student-context.test.ts` (fakes; renamed from
  `student-snapshot.test.ts`): ownership matrix (owner ok; foreign counselor `ForbiddenError`;
  student/operator rejected; admin read-only `canWrite === false`), self-scoping (no cross-student
  rows in any block), empty student → valid empties, one failing block → `failed` while others
  `ok`, plan-anchor throw, exam contexts joined per examId.
- `src/app/(advising)/counselor/students/[studentId]/student-detail.read.test.ts` — existing
  suite, adapted: mapping from one context view; one failing supervision block stays `null`
  while the others render; `StudentDetailData` shape unchanged.
- `test/advising/student-context-integration.test.ts` — new, existing integration style
  (graceful skip without Postgres): real adapters — context assembles all blocks for a seeded
  student, `studentId` scoping, `listForExams` batch read + empty-ids short-circuit.
- `test/architecture.test.ts` — stays green, no matrix edit (no new page, no new route).
- e2e: none added; the existing `-g "student snapshot"` group must pass untouched (it IS the
  no-UI-change check).

## Documentation impact

- `docs/behaviors/counselor-student-snapshot.md` — update `source_files`
  (`student-context.ts` replaces `student-snapshot.ts`; add
  `prisma-exam-budget-repository.ts` and the integration test) + one line in "How it behaves":
  where the reading lives now (single `GetStudentContextUseCase` call; `read.ts` only maps).
- `docs/behaviors/roles-and-access.md` — no change needed: the rail does not move (same
  `plan:write`/`supervise:read` rules); state this in the PR description instead.
- `docs/plan/phases.md` — fill the ۵.۸ entry (goal, gates, link to this plan) at completion.
- `README.md` — none: no dependency, command, route, env or config number changes.
- CHANGELOG draft (written only after final approval): «مسیر خواندن صفحهٔ دانش‌آموز به یک use
  case تجمیعی (`StudentContext`) منتقل شد؛ رفتار UI بدون تغییر».

## Acceptance Criteria

- [x] AC-1: When an authorized actor calls `getStudentContext.execute({actor, studentId})`, the returned view carries all blocks in one call — plan view, exams (karname), grades, weekly history, homework, nutrition, free time, exam contexts — no per-block port calls by the page. — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t whole_picture` evidence: exit 0, 1 passed
- [x] AC-2: When a student has no data, the context returns valid empties for every block and never throws. — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t context_empty` evidence: exit 0, 1 passed
- [x] AC-3: When one block's read fails, that block is `{status: "failed"}` and every other block stays `ok` (empty stays `ok []`, distinct from failed). — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t block_failure` evidence: exit 0, 3 passed
- [x] AC-4: When a foreign counselor, a student or an operator requests the context, the system throws `ForbiddenError` before any block read; an admin gets the full context read-only with `canWrite === false`. — verify: `pnpm vitest run src/modules/advising/application/student-context.test.ts -t ownership` evidence: exit 0, 2 passed
- [x] AC-5: When `student-context.ts` is read, it imports neither `infrastructure` nor `@prisma/client` (case-insensitive check, per prior-review nit). — verify: `! grep -rniE "modules/advising/infrastructure|@prisma/client" src/modules/advising/application/student-context.ts` evidence: exit 0, no matches
- [x] AC-6: When the refactor lands, `GetStudentSnapshotUseCase` no longer exists anywhere and the container wires exactly one student read use case (`getStudentContext`) — no duplicate near-identical reader. — verify: `! grep -rn "GetStudentSnapshotUseCase\|getStudentSnapshot" src/ test/` evidence: exit 0, no matches
- [x] AC-7: When the counselor-of-record opens the student detail page on the real backend, the page renders exactly as shipped in 5.7 (same sections, empty, read-failed and forbidden states; foreign counselor forbidden; admin read-only). — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/access-control.spec.ts -g "student snapshot"` evidence: exit 0, 3 passed
- [x] AC-8 [manual]: Human smoke per the Manual Smoke Test Scenario (three logins, no visible change). — verify: manual: three-logins smoke per the scenario section (owner sees today's page, non-owner redirected, admin read-only) evidence: human confirmed the three-role smoke (owner counselor / foreign counselor / admin) with no visible change versus phase 5.7 at 2026-12-01T14:05:00Z (recorded in `.opencode/plans/student-context.orchestrator.json` -> `approvals.manual_smoke`); `tests/e2e/access-control.spec.ts -g "student snapshot"` 3 passed, full e2e suite 31 passed / 3 skipped / 0 failed
- [x] AC-9: When `readStudentDetail` runs, `StudentDetailData` has the same four fields as before, a failing supervision block maps to `null`, and no `_components/`, `view.tsx`, `vm.tsx` or `page.tsx` file changes. — verify: `pnpm vitest run "src/app/(advising)/counselor/students/[studentId]/student-detail.read.test.ts"` evidence: exit 0, 4 passed; `git diff --name-only` shows no `_components/`, `vm.tsx`, `view.tsx` or `page.tsx`
- [x] AC-10: When the Postgres-backed integration suite runs, the context assembles real data across adapters for one student only and `listForExams` returns rows for exactly the requested ids (empty ids → `[]`, no query). — verify: `pnpm vitest run test/advising/student-context-integration.test.ts` evidence: exit 0, 2 passed against live Postgres
- [x] AC-11: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` all exit 0 (architecture test included). — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` evidence: typecheck=0 lint=0 test=0 (77 files, 528 tests) build=0

## Open questions (plan proceeds on stated defaults)

1. **Output shape** — default: one nested `StudentContextView` (reuses every existing block
   type; flat = duplicated parallel types + churn). Flat only if the human prefers it.
2. **Capacity/weights now vs 5.11** — default: included now (roadmap 5.8 names them in the
   one-call contract). Cost of deferring: 5.11 re-opens this use case; cost of including:
   ~60 lines (port method + adapter + fake).
3. **Batch `listForExams` vs per-exam `getForExam` loop** — default: batch (the N+1 the
   data-model rules ban). If the human prefers zero adapter changes, the loop version is the
   fallback and must carry a written N+1 note.
4. **`StudentDetailData` stays `{view, canWrite, supervision, snapshot}` vs becomes
   `{context}`** — default: keep current shape (zero view churn, structural no-UI-change);
   reshape deferred to 5.9/5.11.
5. **Test file rename** — default: `student-snapshot.test.ts` → `student-context.test.ts`
   (the absorbed use case's own suite); history stays in git.
