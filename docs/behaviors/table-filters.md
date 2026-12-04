---
last_verified: 2026-12-04
source_files: src/app/_components/table-filter.tsx, src/constants/test-ids.ts, src/modules/rag/application/list-documents.ts, src/modules/rag/domain/ports.ts, src/modules/rag/infrastructure/prisma-document-repository.ts, test/fakes/rag-documents.ts, src/app/api/documents/route.ts, src/app/admin/knowledge/page.tsx, src/app/admin/knowledge/knowledge-page.vm.tsx, src/app/admin/knowledge/knowledge-page.view.tsx, src/modules/advising/application/study-plan.ts, src/modules/advising/domain/ports.ts, src/modules/advising/infrastructure/prisma-study-plan-repository.ts, test/fakes/advisor-program.ts, src/app/(advising)/schedule/page.tsx, src/app/(advising)/schedule/schedule-week.vm.tsx, src/app/(advising)/schedule/schedule-week.view.tsx, src/modules/advising/application/exam-entry.ts, src/modules/advising/infrastructure/prisma-exam-entry-repository.ts, test/fakes/in-memory-exam-data.ts, src/app/(advising)/exams/page.tsx, src/app/(advising)/exams/exam-entry.vm.tsx, src/app/(advising)/exams/exam-entry.view.tsx, src/modules/advising/application/school-grade.ts, src/modules/advising/infrastructure/prisma-school-grade-repository.ts, src/app/(advising)/grades/page.tsx, src/app/(advising)/grades/grades.vm.tsx, src/app/(advising)/grades/grades.view.tsx, src/modules/advising/application/groups.ts, src/modules/advising/infrastructure/prisma-user-repository.ts, test/fakes/advising.ts, src/app/(advising)/counselor/students/page.tsx, src/app/(advising)/counselor/students/counselor-roster.vm.tsx, src/app/(advising)/counselor/students/counselor-roster.view.tsx, src/modules/advising/application/catalog-admin.ts, src/modules/advising/application/term-catalog.ts, src/modules/advising/infrastructure/prisma-catalog-admin-repository.ts, src/modules/advising/infrastructure/prisma-term-repository.ts, test/fakes/catalog-admin.ts, test/fakes/admin-catalog.ts, src/app/admin/_read.ts, src/app/admin/_components/catalog-manager.vm.tsx, src/app/admin/_components/catalog-manager.view.tsx, src/app/admin/catalog/fields/page.tsx, src/app/admin/catalog/grades/page.tsx, src/app/admin/catalog/needs/page.tsx, src/app/admin/catalog/subjects/page.tsx, src/app/admin/catalog/books/page.tsx, src/app/admin/catalog/chapters/page.tsx, src/app/admin/catalog/terms/page.tsx, src/app/admin/catalog/exams/page.tsx, tests/e2e/table-filters.spec.ts, src/app/(advising)/counselor/counselor-dashboard.vm.tsx, src/app/(advising)/counselor/counselor-dashboard.view.tsx, src/app/(advising)/counselor/counselor-dashboard.server.tsx, src/modules/advising/presentation/counselor-dashboard-table.ts, src/modules/advising/application/counselor-dashboard.test.ts, test/fakes/counselor-dashboard.ts, test/fakes/advising-reads.ts, src/app/(advising)/homework/homework-board.vm.tsx, src/app/(advising)/homework/homework-board.view.tsx, src/app/(advising)/homework/page.tsx, src/app/(advising)/counselor/requests/requests.view.tsx, src/app/admin/_components/users-table.view.tsx, src/app/admin/dashboard/_components/supervision-table.view.tsx, src/app/(advising)/budget/budget-day.vm.tsx, src/app/(advising)/profile/_components/study-profile-form.view.tsx, src/app/admin/catalog/exams/[examId]/_components/budget-rows-editor.view.tsx, src/modules/advising/application/exam-admin.test.ts, README.md
---

# Table filters

## What users can do now

Every table list has a filter row whose labels sit above their fields. A user can
type a search fragment, pick a status or an entity-specific value, and the table
and its pager total narrow to the matching rows. The choice lives in the page
URL, so a refresh keeps it and clearing the control removes it.

## How it behaves

- When any filter renders, its label is block-stacked above its control (`space-y-1.5` inside `TableFilter`); a label beside its field is a defect.
- When a filter changes, the page pushes a query param and the server (use case → port → adapter `WHERE`) returns the narrowed slice. No `useMemo` or client row filtering exists on any of these pages.
- When a page has no filter value (absent, blank, or an unknown enum), the adapter receives no filter and returns exactly the unfiltered list.
- `/admin/knowledge`: `type` (file type equality) and `q` (case-insensitive contains on filename/original filename); both slice and total narrow.
- `/schedule`: `subject` (equality on plan-entry subject) and `day` (`0..6`, equality). The table rows come from a dedicated `listEntries` query; header targets (`plan.testsTarget`, Σ-entry study minutes), `rows`, `totals`, and `hasAnyRows` stay computed from the FULL entry set, so a filtered week never changes the totals.
- `/exams`: `q` (case-insensitive contains on `Exam.label` over the join) and `status`. «دارای دروس» means at least one child `StudentExamSubjectResult` row exists; «فقط تراز» means none. The read stays fully loaded and student-scoped.
- `/grades`: `subject` (equality) and `status`. «قبول» means `score*2 >= maxScore` (a score exactly half of the maximum counts as قبول); «مردود» is the complement. Prisma 7 cannot express field arithmetic in a `where` without raw SQL, so the status predicate runs in the adapter on the already student-scoped result set; the subject filter is a true DB `where`. `goalType` and the subject/term option lists are never filtered.
- `/homework`: `filter` (existing `HomeworkFilter` arg); `/counselor/requests`: `status` (existing use-case arg). Both were already server-side.
- `/counselor` dashboard: `q`, `status` (any / none / a signal), `grade`, `sort`, `order`, `page` are URL state. The derived alert rows are narrowed and sorted on the server (in the route's server component, over the full `students` the use case returns); the stat cards, grade options and signal counters stay on the FULL list, so filtering never self-narrows the options. There is no client-side row filtering or antd column filter on this table.
- `/counselor/students`: `q` matches full name or username, case-insensitively, and is passed to BOTH paged reads. The `mine` (`counselorId = actor.id`) and `unassigned` (`counselorId = null`) partition stays server-side: `q` narrows inside each scope and never mixes them or surfaces another counselor's student. A new needle resets both pagers; changing a page keeps `q`.
- The 8 catalog pages (`fields`, `grades`, `needs`, `subjects`, `books`, `exams`, `chapters`, `terms`): `q` (case-insensitive contains on `label`, or `title` for books/chapters) and `active` (`active`/`inactive`, empty = all). The same `where` runs on the slice and the count, so the pager total matches. The exams catalog page is the 8th page: it is not in the plan's 7-page list, but it shares `CatalogManagerWrapper`, so it renders the same filter row and is wired rather than left inert.
- When a filter yields nothing, the table shows an honest filtered empty state (distinct text where implemented) rather than a "no data" message.
- When a read fails, the page's normal read-failed state renders; filters never hide errors.
- `UI_MOCK=1`: the read fakes apply the same filter args, except the fixed `/schedule` mock, which ignores them (static demo read); the real Prisma path filters.

## What it does NOT do

- No client-side row filtering in any `.vm`.
- No new schema, migration, dependency, config, or env key; no index for the `contains` scans (bounded seed data; escalate if review measures a slow query).
- No filters on `/admin/catalog/exams/[examId]` child tables or the `/counselor/students/[id]` child tables (deferred: bounded parent-scoped lists).
- No filter on a column that does not exist: status filters are derived from existing rows/columns.
- No change to authorization scoping: every read stays studentId/counselorId scoped; filters never widen scope.

## Files touched

- Batch F (shared UI): `src/app/_components/table-filter.tsx`, `src/constants/test-ids.ts` (`TABLE_FILTER(page, field)`), and the exams/grades/knowledge/schedule vms/views (client `useMemo` filtering removed; label placement fixed, including budget/profile/exam-budget spots).
- S1 knowledge: `src/modules/rag/{application/list-documents.ts,domain/ports.ts,infrastructure/prisma-document-repository.ts}`, `test/fakes/rag-documents.ts`, `src/app/api/documents/route.ts`, `src/app/admin/knowledge/{page.tsx,knowledge-page.vm.tsx,knowledge-page.view.tsx}`.
- S2 schedule: `src/modules/advising/{application/study-plan.ts,domain/ports.ts,infrastructure/prisma-study-plan-repository.ts}`, `test/fakes/advisor-program.ts`, `src/app/(advising)/schedule/{page.tsx,schedule-week.vm.tsx,schedule-week.view.tsx}`.
- S3 exams: `src/modules/advising/{application/exam-entry.ts,infrastructure/prisma-exam-entry-repository.ts}`, `test/fakes/in-memory-exam-data.ts`, `src/app/(advising)/exams/{page.tsx,exam-entry.vm.tsx,exam-entry.view.tsx}`.
- S4 grades: `src/modules/advising/{application/school-grade.ts,infrastructure/prisma-school-grade-repository.ts}`, `src/app/(advising)/grades/{page.tsx,grades.vm.tsx,grades.view.tsx}`.
- S5 roster: `src/modules/advising/{application/groups.ts,infrastructure/prisma-user-repository.ts}`, `test/fakes/advising.ts`, `src/app/(advising)/counselor/students/{page.tsx,counselor-roster.vm.tsx,counselor-roster.view.tsx}`.
- S6 catalog: `src/modules/advising/{application/catalog-admin.ts,application/term-catalog.ts,infrastructure/prisma-catalog-admin-repository.ts,infrastructure/prisma-term-repository.ts}`, `test/fakes/{catalog-admin.ts,admin-catalog.ts}`, `src/app/admin/_read.ts`, `src/app/admin/_components/{catalog-manager.vm.tsx,catalog-manager.view.tsx}`, the 8 `src/app/admin/catalog/*/page.tsx`.
- Docs and e2e: `README.md`, `docs/behaviors/table-filters.md`, `tests/e2e/table-filters.spec.ts`.

## Verification

- `pnpm typecheck` — exit 0.
- `pnpm exec oxlint src test` — exit 0 (only pre-existing unused-var warnings).
- `pnpm test architecture` — exit 0 (pages ≤ 40 lines, triad, layer borders).
- `pnpm test` — exit 0 (89 files, 655 tests).
- Per-batch servers: `pnpm test src/modules/rag/application/list-documents.test.ts`, `.../study-plan.test.ts`, `.../exam-entry.test.ts`, `.../school-grade.test.ts`, `pnpm test groups`, `pnpm test catalog-admin` — all exit 0.
- AC-1, AC-6, AC-9 (UI/e2e): `E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts` — exit 0, all tests passed.
- AC-11 (manual smoke) and the dev-server walk-through remain manual; not claimed as automated.
- `node .opencode/scripts/mro-doctor.mjs --docs` — behavior-doc freshness check; result recorded in the batch log.
