---
last_verified: 2026-12-04
source_files: src/modules/advising/application/student-context.ts, src/modules/advising/application/student-context.test.ts, src/app/(advising)/counselor/students/[studentId]/student-detail.read.test.ts, src/modules/advising/domain/models.ts, src/modules/advising/domain/ports.ts, src/modules/advising/infrastructure/prisma-exam-entry-repository.ts, src/modules/advising/infrastructure/prisma-exam-budget-repository.ts, test/advising/student-context-integration.test.ts, src/app/(advising)/counselor/students/[studentId]/student-detail.read.ts, src/app/(advising)/counselor/students/[studentId]/counselor-student.view.tsx, src/app/(advising)/counselor/students/[studentId]/_components/supervision-sections.view.tsx, src/app/(advising)/counselor/students/[studentId]/_components/exam-history-section.view.tsx, src/app/(advising)/counselor/students/[studentId]/_components/grades-section.view.tsx, src/app/(advising)/counselor/students/[studentId]/_components/weekly-history-section.view.tsx, src/server/container.ts, src/server/container.test.ts, src/constants/test-ids.ts
---

# Counselor student snapshot

## What users can do now

A counselor opens one student's detail page and sees the full recorded picture:
goal type, school program, study plan and adherence, homework, nutrition,
free-time budget, the last twelve weeks of study history, the exam karname with
taraz first and per-subject rows, and term grades. An admin sees the same page
read-only from `/admin/users`. Students, operators, and counselors who do not own
the student get no data.

## How it behaves

- When the counselor of record opens `/counselor/students/{id}`, the page renders the header goal tag (`هدف: کنکور | ترمیم | کنکور و ترمیم`), the read-only homework, nutrition and free-time blocks, the study-plan editor, and one collapsible group with «سابقهٔ هفتگی»، «کارنامهٔ آزمون‌ها» and «نمرات ترمیم» — all open by default.
- When an admin opens the same URL, `canWrite` is `false`, the «نمایش نظارتی · فقط خواندنی» tag shows, and no write control (plan header/entry forms, schedule editor) renders; the read blocks are the same ones the counselor sees.
- When the counselor of record opens the page, the homework/nutrition/free-time blocks come from the same `assertPlanRead`-guarded read use cases; writing stays limited to plan data, so those three blocks never offer a control.
- When a counselor who is not the student's counselor requests the URL, `GetStudentContextUseCase` throws `ForbiddenError` before any block read and the page redirects to `/profile`.
- When a student or operator requests the URL, the page gate (`group:manage`) redirects to `/profile` first; the use case also rejects both roles.
- When the karname block has rows, each exam is a collapsible panel whose label leads with `تراز <n>`, then the exam label and its date («بدون تاریخ» for a legacy occurrence); the panel lists subject, percent, wrong/total/blank, time status, error type and weak chapters as title chips.
- When a weak chapter was retired or deleted, its chip shows the raw chapter id instead of crashing.
- When exams, grades or weekly rows are missing, each block shows its own Persian empty state («هنوز کارنامه‌ای …»، «هنوز نمرهٔ ترمیمی …»، «هنوز سابقهٔ هفتگی …»); an empty block is never an error. Homework with no rows shows «تکلیفی ثبت نشده است» and an incomplete body profile shows «پروفایل بدنی دانش‌آموز کامل نیست».
- When a block's read fails, only that block shows its read-failed state («خواندن … ممکن نشد») and the other blocks still render; no `.catch(() => [])` hides it.
- When one of the homework/nutrition/free-time reads fails, that block alone shows its read-failed state (`admin-supervision-*-read-failed`) and the other two plus the rest of the page still render.
- When exams are listed, newest `examDate` wins and a legacy exam with no date sorts last; term grades are grouped per term, newest-updated term first; weekly history is the last 12 Iran weeks, newest first.
- When a counselor opens the karname, all reads are scoped to the requested `studentId` after the ownership rail, so no other student's rows can appear.
- Reading now lives in one `GetStudentContextUseCase` call: it returns the plan anchor, the homework/nutrition/free-time blocks, the karname/grades/weekly history and each karname exam's budgets/weights; `student-detail.read.ts` only maps that view into the unchanged page shape. The plan is the anchor (its failure is a page error); every other block fails independently and maps to `null`.

## What it does NOT do

- No mutation on this page: no karname or grade write, no new Server Action, no `revalidatePath`; homework, nutrition and free time are read-only here even for the counselor.
- No print or export affordance (deferred to the AI-assistant phase).
- No chart for the snapshot blocks; tables only.
- No tabs or sub-pages; sections are collapsible on one page.
- No 5.11 AI prompt mapper yet; the context is one typed view but is not fed to the assistant in this phase.
- `examContexts` (per-exam budgets/weights) is returned by the context but has no page consumer yet; the consumer arrives in phase 5.11.
- No block cache; every page read re-queries.
- No new capability; it reuses `plan:write` (counselor-of-record) and `supervise:read` (admin).

## Files touched

- `src/modules/advising/domain/models.ts` — `ExamResultDetail`.
- `src/modules/advising/domain/ports.ts` — `ExamEntryRepositoryPort.listResultsWithRows`.
- `src/modules/advising/application/student-context.ts` — the aggregating use case and view types.
- `src/modules/advising/application/student-snapshot.ts` — deleted in 5.9; the five view files (`weekly-history`, `exam-history`, `grades`, `counselor-student.view`, `counselor-student.vm`) import the same types from `student-context.ts`.
- `src/modules/advising/infrastructure/prisma-exam-entry-repository.ts` — read-only adapter with explicit select and typed status mapping.
- `src/modules/advising/infrastructure/prisma-exam-budget-repository.ts` — batch `listForExams` for the karname budgets/weights.
- `src/app/(advising)/counselor/students/[studentId]/student-detail.read.ts` — one context call mapped into the unchanged page shape.
- `src/app/(advising)/counselor/students/[studentId]/_components/supervision-sections.view.tsx` — the three shared blocks plus their read-failed states.
- `src/app/(advising)/counselor/students/[studentId]/counselor-student.view.tsx` — goal tag and the three-section collapse.
- `src/app/(advising)/counselor/students/[studentId]/_components/exam-history-section.view.tsx`, `grades-section.view.tsx`, `weekly-history-section.view.tsx`.
- `src/server/container.ts` — real wiring plus the dev-only `UI_MOCK=1` snapshot branch (`UI_MOCK_EMPTY=1` / `UI_MOCK_FAIL=1` demo states).
- `src/server/container.test.ts` — asserts `UI_MOCK=1` is ignored when `NODE_ENV === "production"` (real Prisma adapter, fake store never constructed).
- `src/constants/test-ids.ts` — `SNAPSHOT` ids.
- `test/fakes/in-memory-student-snapshot.ts`, `test/fakes/in-memory-exam-data.ts` — fakes.
- `src/modules/advising/application/student-context.test.ts`, `src/app/(advising)/counselor/students/[studentId]/student-detail.read.test.ts`, `test/advising/student-snapshot-integration.test.ts`, `test/advising/student-context-integration.test.ts`, `tests/e2e/access-control.spec.ts`.
- `README.md`, `docs/contracts/counselor-student-snapshot.md`.

## Verification

- `pnpm typecheck` — exit 0.
- `pnpm lint` — exit 0 (pre-existing warnings only).
- `pnpm test` — 76 files / 524 tests passed, exit 0, including the Postgres-backed adapter test, the widened `readStudentDetail` unit test and the `UI_MOCK` production guard test.
- `E2E_ENABLED=true pnpm test:e2e --workers=1` — exit 0, 31 passed / 3 skipped, no failures; the counselor-of-record scenario asserts the three read blocks, the karname and the empty grades/weekly states, and the admin scenario asserts read-only with zero write controls.
- UI gate demo: human approved 2026-12-01T00:10Z after `UI_MOCK=1 pnpm dev`; empty and read-failed states checked live.

## README

`README.md` supervision paragraph now lists the snapshot blocks, and the dev
section documents `UI_MOCK=1` as the dev-only mock flag.
