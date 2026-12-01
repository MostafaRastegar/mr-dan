# Plan: counselor-student-snapshot

Feature: counselor sees the complete picture of their own student on one page — profile (incl.
`goalType`), school program, study plan + adherence, homework, nutrition, free time, weekly
study history, exam karname history (taraz + per-subject rows) and school grades per term.
Read-only; no mutation, no schema change.
Phases.md anchor: فاز ۵.۷ (`advising-roadmap-5x.md`). Stack pinned per `mro-project-stack` — unchanged.

Prior findings: none (grep of `.opencode/reviews/` for counselor-student/karname/تراز matches
only unrelated files — a fixture name and the 5.5 seed-CSV HIGH, both not applicable here).

Constraints carried in:
- PF-2 (from 5.5 review): never swallow a page read with `.catch(() => [])`; use the
  readFailed / honest-error pattern for every new data block.
- Roadmap invariant: this phase is read-only; no new mutation, no schema/migration, no new
  analytical computation — display recorded data only.
- Roadmap: section split to a sub-page only if the page triad grows past ~40 lines of `page.tsx`.

## Baseline (verified)

- `readStudentDetail` (`student-detail.read.ts`) already returns plan + adherence
  (`StudentStudyPlanView`: planned vs logged minutes, tests target vs done, school program,
  weekly schedule) and supervision (homework, nutrition, free-time budget) — **kept as-is**.
- Ownership rail: `assertCounselorOfStudent` (`application/planning-access.ts`) requires
  `plan:write` + counselor-of-record; admin holds `supervise:read` (read-only) — same
  authorization shape as `GetStudentStudyPlanUseCase`. Reused, never widened.
- Ports are already `studentId`-parameterized (not actor-scoped): `ExamEntryRepositoryPort`,
  `SchoolGradeRepositoryPort`, `WeeklyGoalRepositoryPort`, `ChapterRepositoryPort`. The new
  counselor-scoped read calls them after the rail — `ListExamResultsUseCase` /
  `ListSchoolGradesUseCase` stay self-scoped and untouched.
- Schema reality check: **no `StudySession` model exists**. «جلسات مطالعه/زمان» data = recorded
  `WeeklyGoal` rows (`testsDone`, `completedBlocks[]`) + `StudyPlanEntry.minutes` +
  `TestRecord`. The plan maps the roadmap wording to these models (see OQ-4).
- `StudentExamSubjectResult.weakChapterIds` → titles resolved via `ChapterRepositoryPort`.

## Design decisions & trade-offs

1. **One new application use case, not page assembly.**
   `GetStudentSnapshotUseCase` (`application/student-snapshot.ts`) authorizes
   (counselor-of-record or `supervise:read` read-only), then batches: exam history with rows,
   grades grouped by term, weekly-goal history, weak-chapter titles. `readStudentDetail` calls
   it after the existing plan/supervision reads and returns `snapshot: StudentSnapshotView | null`
   (null when the actor lacks both rails — same shape as today's `supervision: null`).
2. **Additive port extension.** `ExamEntryRepositoryPort.listResultsWithRows(studentId)`
   (one query incl. subject rows) — avoids the N+1 of `listResults` + per-exam `findResult`.
   `listResults` stays untouched (student /exams page uses it).
3. **Mock mechanism (UI gate):** same as 5.5 — `UI_MOCK=1` branch in `src/server/container.ts`
   wires the snapshot use case to in-memory fakes in `test/fakes/`; fakes come through the real
   domain ports/types. Existing blocks keep their current real read. Fakes stay after the
   backend stage (unit tests use them); fixtures never rendered directly in a view.
4. **Page layout (default, OQ-1):** one page, new blocks as collapsible sections
   (`antd Collapse`) appended under the existing study-plan/supervision sections —
   `page.tsx` stays ≤40 lines because assembly lives in `student-detail.read.ts`.
5. **Study-session analytics (default, OQ-5):** a weekly history table of *recorded* values
   (weekKey, testsDone, logged-block count from the stored `completedBlocks` array length) —
   latest 12 weeks, newest first. No derived analytics, no chart (echarts = 5.9, OQ-5).
6. **Weak chapters:** resolved to `Chapter.title`; a missing/retained-inactive chapter id
   renders the raw id fallback (history is real; no crash, no silent drop) — OQ-6.
7. **No mutation of any kind is added in this phase** — the contract states it and the diff
   must show only read/view/use-case files.
8. **Post-review widening (human decision, 2026-12-01):** the counselor-of-record now gets the
   same read-only homework/nutrition/free-time blocks as the admin. `readStudentDetail` always
   fills `supervision` from the `assertPlanRead`-guarded read use cases (counselor-of-record or
   `supervise:read`), each block settles independently (`null` = honest read-failed state), and
   only plan data stays writable for the counselor. No new capability, no new mutation.

## Stage UI (mock) — files

- `src/modules/advising/domain/ports.ts` — additive `listResultsWithRows(studentId):
  Promise<ExamResultDetail[]>` on `ExamEntryRepositoryPort`.
- `src/modules/advising/domain/models.ts` — `ExamResultDetail` = `ExamResultSummary` +
  `note: string | null` + `rows: ExamSubjectResultRow[]`.
- `src/modules/advising/application/student-snapshot.ts` — `GetStudentSnapshotUseCase` +
  `StudentSnapshotView` type (deps: `UserRepositoryPort`, `ExamEntryRepositoryPort`,
  `SchoolGradeRepositoryPort`, `WeeklyGoalRepositoryPort`, `ChapterRepositoryPort`).
- `src/app/(advising)/counselor/students/[studentId]/student-detail.read.ts` — extend
  `StudentDetailData` with `snapshot: StudentSnapshotView | null`; call the snapshot use case.
- `_components/exam-history-section.vm.tsx/.view.tsx` — per-exam collapsible: exam label + date
  + taraz + note, subject rows table (subject/volume label, percent, wrong/total/blank,
  timeStatus, errorType, weak chapters as title chips).
- `_components/grades-section.vm.tsx/.view.tsx` — grades grouped per term (subject, score/
  maxScore), honest empty state when goalType is konkur-only or no grades.
- `_components/weekly-history-section.view.tsx` — weekly history table (pure markup, no vm
  needed unless interactions appear).
- `_components/supervision-sections.view.tsx` — extend the profile header with `goalType`
  (konkur | ترمیم | both, Persian label) — one line, no new file.
- `src/constants/test-ids.ts` — new TEST_IDS entries (snapshot section ids).
- `src/server/container.ts` — `UI_MOCK=1` branch: `buildStudentSnapshot(users)` fake wired to
  the use case; real wiring stays the default branch.
- `test/fakes/in-memory-student-snapshot.ts` — fake stores for exam results (with rows),
  grades, weekly goals, chapters; composes existing `InMemoryExamData` shapes.

All sections: empty / loading / error / populated states, Persian labels, RTL, `rowKey`,
`scroll={{ x }}`, testids from the registry, no fetch in components, no `revalidatePath`.

**Human demo checkpoint between stages (blocking):** `UI_MOCK=1 pnpm dev` → counselor-of-record
opens `/counselor/students/{id}` — all nine sections visible; empty-state student (no karname,
no grades) shows honest Persian empty states; screenshot + written approval before Stage
Backend. No DB writes, no migration, no `prisma/schema.prisma` change in this stage.

## Stage Backend — files

- `src/modules/advising/infrastructure/prisma-exam-entry-repository.ts` (existing adapter) —
  implement `listResultsWithRows` (single query, explicit `select` incl. `subjectResults`,
  newest `examDate` first; row → domain mapping; error wrap with `cause`).
- `src/server/container.ts` — real wiring of the snapshot use case; `UI_MOCK` branch retained
  (dev-only, documented once).
- No migration, no schema edit, no seed change (data enters via the shipped student pages).
- Fixtures deleted; fakes retained for unit tests.

## Contract: counselor-student-snapshot

- Signature: `GetStudentSnapshotUseCase.execute({ actor, studentId }) → StudentSnapshotView`
  (throws `ForbiddenError`); `readStudentDetail(actor, studentId) → StudentDetailData` with
  `snapshot` populated for authorized actors, `null` otherwise.
- Invariant 1: every snapshot read passes the ownership rail — counselor-of-record (`plan:write`
  ∧ `owner.counselorId === actor.id`) or a `supervise:read` holder (read-only); any other actor
  → `ForbiddenError`, no data.
  — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
- Invariant 2: a counselor never receives rows for a student outside their group, even when
  another counselor's student id is passed (no cross-student leakage in any block).
  — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
- Invariant 3: this phase adds no mutation — zero write/use-case/db-write files in the diff.
  — verify: manual: `git diff --name-only` shows only read paths, views, fakes, tests
- Invariant 4: admin is read-only through the same surface; admin never gets `canWrite=true`.
  — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
- Edge: student with no exams / no grades / no goal → empty arrays, honest Persian empty states,
  never an error, never fabricated rows.
  — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
- Edge: a failed read propagates as the honest error state (PF-2) — never `.catch(() => [])`.
  — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
- Edge: `weakChapterIds` pointing at a deleted/retired chapter → raw-id fallback chip, no crash.
  — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
- Edge: karname list is newest `examDate` first; a legacy exam (`examDate: null`) sorts last.
  — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts`
- 5.8 hook: the read path is one use case returning one typed view, so phase 5.8 can extract
  `StudentContext` from it (plus budget/weights) without rewriting the page — the page consumes
  `StudentSnapshotView` fields only, no per-block port calls.
- review_level: full (authz surface + new application/infrastructure logic; human confirms at
  plan gate).

## Manual Smoke Test Scenario

`UI_MOCK=1 pnpm dev` (Stage UI) then real DB (Stage Backend): login counselor A (owner of
student S) → `/counselor/students/{S.id}` → all nine sections render: profile with goalType,
plan adherence numbers, homework/nutrition/free-time, weekly history, karname list with taraz
and per-subject rows, grades per term. Login counselor B (not S's counselor) → same URL →
ownership error / redirect, no student data. Login admin → same URL → read-only view. —
verify: manual: human performs the three logins and checks states (AC-8)

## Tests

- `src/modules/advising/application/student-snapshot.test.ts` (fakes): authorization matrix
  (counselor-of-record ok; other counselor → ForbiddenError; student/operator → ForbiddenError;
  admin read-only ok), empty states, failed-read propagation, no cross-student leakage, exam
  ordering, weak-chapter fallback.
- `src/modules/advising/infrastructure/` adapter integration test (graceful-skip pattern):
  `listResultsWithRows` returns rows incl. subject rows, correct ordering.
- `tests/e2e/access-control.spec.ts` — extend the existing counselor group «student snapshot»:
  owner sees the snapshot sections with data; non-owner counselor gets the ownership error;
  behind `E2E_ENABLED=true`.
- `test/architecture.test.ts` — no new page; existing PAGE_GATES already cover this route
  (confirm green, no matrix edit expected).

## Documentation impact

- `README.md`: counselor pages section — add/extend the student-detail line: the page is the
  full student snapshot (plan + supervision + karname/تراز history + term grades + weekly
  history), read-only for counselors and admin.
- `docs/behaviors/counselor-student-snapshot.md` (new, `mro-behavior-docs`): observable
  behavior — nine sections, ownership rail outcome per role, empty/partial/read-failed states;
  `source_files` = the real touched paths; `last_verified` set at completion.
- `docs/behaviors/roles-and-access.md`: no new capability (reuses `plan:write` +
  `supervise:read`); update the counselor student-detail row description only.
- `docs/plan/phases.md`: fill the ۵.۷ entry (goal, gate, link to this plan) at completion.
- CHANGELOG draft (written after final approval, not now): «اسنپ‌شات کامل دانش‌آموز برای مشاور:
  کارنامهٔ آزمون‌ها با تراز و فصل‌های ضعیف، نمرات ترمیم، تاریخچهٔ هفتگی مطالعه — فقط خواندنی».

## Acceptance Criteria

- [x] AC-1 [ui]: When counselor-of-record A opens `/counselor/students/{id}` for their student S, all nine sections render with data: profile (goalType), school program, plan + adherence, homework, nutrition, free time, weekly history, karname history (taraz + per-subject rows + weak-chapter titles), grades per term. — verify: `pnpm exec vitest run "src/app/(advising)/counselor/students/[studentId]/student-detail.read.test.ts"` (e2e: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/access-control.spec.ts -g "student snapshot"`) — evidence: unit 4 passed, exit 0 (counselor-of-record receives homework/nutrition/budget; one failed block stays `null` while the others render; every read scoped to `studentId`; ownership rejection reads nothing). e2e subset 4 passed, exit 0; full e2e `E2E_ENABLED=true pnpm test:e2e --workers=1` exit 0, 31 passed / 3 skipped — owner scenario now asserts the three read blocks with real content («تکلیفی ثبت نشده است»، «پروفایل بدنی دانش‌آموز کامل نیست»، «سقف ثبت‌شده») plus goal tag، «تراز 5000»، subject row، grades/weekly empty states، plan editor; admin scenario asserts the read-only tag، the snapshot sections and zero write controls.
- [x] AC-2: When counselor B (not S's counselor) requests the same URL, the system shows the ownership error/redirect and never renders any of S's data. — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts -t ownership` — evidence: 4 passed / 6 skipped, exit 0; e2e «another counselor gets no student data» passed (lands on `/profile`, zero snapshot markup); full e2e `E2E_ENABLED=true pnpm test:e2e --workers=1` exit 0, 31 passed / 3 skipped, no failures.
- [x] AC-3: When an admin opens the page, they see the full snapshot read-only with `canWrite === false` and no write control rendered. — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts` — evidence: 10 passed, exit 0 (admin test asserts `canWrite === false`); e2e «admin sees the snapshot read-only without write controls» passed (read-only tag, snapshot sections, no header/entry/schedule controls).
- [x] AC-4: When a student has no karname results, the exam-history section shows the Persian empty state (not an error); same for no grades and no weekly rows. — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts -t snapshot_empty` — evidence: 1 passed / 9 skipped, exit 0; e2e asserts `GRADES_EMPTY` and `WEEKLY_EMPTY` for a data-less student; UI gate curl showed `counselor-snapshot-exams-empty` / `-grades-empty` / `-weekly-empty`.
- [x] AC-5: When a snapshot block's read fails, the page shows the honest error state for that block; no block silently renders empty. — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts` — evidence: 10 passed, exit 0 (failed block keeps the others); UI gate curl with `UI_MOCK_FAIL=1` showed `counselor-snapshot-exams-read-failed` while grades and weekly still rendered.
- [x] AC-6: When the snapshot view is built, no other student's exam/grade/weekly rows appear in it (only `studentId`-scoped port reads after the rail). — verify: `pnpm vitest run src/modules/advising/application/student-snapshot.test.ts` — evidence: 10 passed, exit 0 (`never returns another student's rows`); the Postgres adapter test filters by `studentId`; e2e uses two separate students.
- [x] AC-7: When phase 5.8 begins, the route directory imports no port or repository — reads go through `getContainer()` use cases, with the student view assembled in `student-detail.read.ts` — so `StudentContext` re-wires that file beside the page instead of rewriting the views. — verify: `! grep -rniE "domain/ports|repositor" "src/app/(advising)/counselor/students/[studentId]/"` — evidence: the case-insensitive command exited 0 (zero matches anywhere in the route directory, including `student-detail.read.ts`); the same pattern matches 60+ lines in `src/server/container.ts`, so it can fail. The pattern is word-scoped on purpose: a bare `grep -ri "Port"` would match `import`/`export` and go permanently red. Scope note: the three planning blocks are composed in `student-detail.read.ts:39-43`, not inside `GetStudentSnapshotUseCase`, so 5.8 touches that file and its typed props, not `_components/*`.
- [x] AC-8 [ui] [manual]: Human demo on the UI gate: `UI_MOCK=1 pnpm dev`, screenshots of populated + empty + error states, RTL and mobile check, written approval before Stage Backend. — verify: manual: demo per Stage UI checkpoint — evidence: human approved 2026-12-01T00:10:00Z (`.opencode/plans/counselor-student-snapshot.orchestrator.json` → `approvals.ui`); populated + empty (`UI_MOCK_EMPTY=1`) + read-failed (`UI_MOCK_FAIL=1`) states checked live, RTL page, mobile via `ResponsiveTable`.
- [x] AC-9: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` all exit 0. — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — evidence: typecheck 0, lint 0 (pre-existing warnings only), test 0 (76 files / 524 tests passed), build 0.

## Open questions (plan proceeds on stated defaults)

1. Collapsible sections on one page (default, roadmap-sanctioned) vs tabs vs a karname
   sub-page — human decides at the UI demo if the page feels overloaded.
2. Karname section as collapsible list of exams vs one flat table with an expand column —
   default: collapsible per exam (taraz first-class).
3. Print/export affordance for the AI-assistant use case — default: none this phase
   (5.11 consumes the structured view, not the page); add later if the human asks.
4. Roadmap wording «جلسات مطالعه (`StudySession`)» — no such model exists; mapped to recorded
   `WeeklyGoal` + `TestRecord` + `StudyPlanEntry`. Confirm acceptable, or rename the block
   «سابقهٔ هفتگی» in the UI.
5. Study-session analytics: table/numbers only (default); no chart now — echarts is reserved
   for 5.9.
6. Weak-chapter title fallback: raw-id chip (default) vs omitting the chip — confirm.
7. Weekly history window: latest 12 weeks (default) vs all weeks.
