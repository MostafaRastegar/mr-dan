---
last_verified: 2026-12-04
source_files: src/modules/advising/domain/ports.ts, src/modules/advising/application/admin-dashboard.ts, src/modules/advising/application/admin-dashboard.test.ts, src/modules/advising/infrastructure/prisma-admin-metrics.ts, src/modules/advising/presentation/admin-dashboard-table.ts, src/modules/advising/presentation/admin-dashboard-table.test.ts, src/server/container.ts, test/fakes/admin-dashboard.ts, test/advising/admin-dashboard-integration.test.ts, test/architecture.test.ts, src/app/admin/dashboard/page.tsx, src/app/admin/dashboard/loading.tsx, src/app/admin/dashboard/admin-dashboard.server.tsx, src/app/admin/dashboard/admin-dashboard.vm.tsx, src/app/admin/dashboard/admin-dashboard.view.tsx, src/app/admin/dashboard/_components/supervision-table.vm.tsx, src/app/admin/dashboard/_components/supervision-table.view.tsx, src/constants/test-ids.ts, src/app/admin/layout.tsx, tests/e2e/access-control.spec.ts, README.md, docs/plan/phases.md, docs/behaviors/admin-dashboard.md
---

# Admin monitoring dashboard

## What users can do now

An admin or operator opens `/admin/dashboard` from the nav entry «داشبورد
نظارتی» and sees four read-only sections:

1. **کاربران به تفکیک نقش** — one count per role (`student`, `counselor`,
   `admin`, `operator`).
2. **پوشش کارنامه و نمره** — students, plus three progress bars: students with
   at least one exam result, one school grade, one test record.
3. **ingestionهای ناموفق** — total failed `IngestionRun` count and the five
   most recent failed runs (`وضعیت`, `خطا`, `شروع`, `سند`), rendered as a table
   on desktop and stacked cards on mobile.
4. **دانش RAG و سلامت کش** — documents, chunks, conversations, exact and
   semantic cache entry counts, and upstream probe status labels.
5. **پوشش نظارتی مشاوره** — three gap counters (students without a counselor,
   students with a counselor but no study plan, counselors without students)
   plus one row per counselor (name, own-student count, students without plan,
   overdue-homework flag). Sorted most students-without-plan first. Filter and
   page are URL query params (`counselorQ`, `counselorStatus` with همه / دارای
   تکلیف عقب‌افتاده / دارای دانش‌آموز بدون پلن / بدون دانش‌آموز, and
   `counselorPage`) applied by the use case and adapter, not the client: the
   name search is DB-level, the page holds 10 rows, the pager hides on a single
   page, and a filter change resets to page 1. The three gap counters stay
   computed over the whole student population and never follow the table
   filter.

The page has no buttons, no form, no export and no mutation of any kind.

## How it behaves

- The page guard is the existing `requireCapability("user:read")`. An anonymous
  visitor goes to `/login`; a student or counselor session goes to `/profile`;
  admin and operator render the page (operator visibility is the approved v1
  default).
- `GetAdminDashboardUseCase` runs its five sources in one top-level
  `Promise.all`: `countUsersByRole`, `countStudentCoverage`,
  `failedIngestionRuns(5)`, the existing `AdminStatsUseCase` (structural
  `RagStatsReader` dependency, no cross-module import), and
  `readSupervisionSnapshot`.
- Each block is independently wrapped as `{status:"ok",data}` or
  `{status:"failed"}`. When one source rejects, only that section shows
  «خواندن ناموفق»; the other three still render. Nothing is retried.
- An empty database is not an error: role counts render zeros, the coverage and
  ingestion sections show «بدون داده» (their empty states), and the RAG section
  shows «بدون داده» when every RAG/cache counter is zero.
- Ingestion rows are the adapter's recent five failed runs ordered by
  `startedAt desc`; non-failed runs are excluded by the query, not by the view.
- Cache health is counts plus upstream probe status only. There is no hit-rate
  and no per-entry TTL reporting in the cache port, so the page does not claim
  any.
- Supervision semantics: «بدون مشاور» = a `role="student"` user with
  `counselorId = null`; «بدون پلن» follows the counselor dashboard's S5
  definition (no `StudyPlan` row for that student); «با مشاور، بدون پلن» counts
  students that have a counselor, so an unassigned student is counted once, in
  the first gap only. «تکلیف عقب‌افتاده» = pending homework whose deadline is
  before the start of the current Iran day.
- Every supervision count filters `role="student"`, and the counselor list is
  `role="counselor"`; a non-student row with a stale `counselorId` never counts
  or appears. Table order is `studentsWithoutPlan desc, studentCount desc,
  fullName asc` (contract sort, applied by the use case). The name search
  narrows the counselor `findMany` DB-level; status, sort and page are applied
  by the use case over those aggregate rows (Prisma cannot order by a filtered
  relation count), and an out-of-range `counselorPage` clamps to the last page.
- The supervision snapshot is four bounded reads per render (three
  role-filtered `user.groupBy` — one with a `homework: { some: … }` relation
  filter — plus one `user.findMany` over counselors). `Homework.deadline` is
  unindexed, so the overdue filter scans each student's pending-homework
  subset; acceptable at advising scale, reported rather than hidden. The page
  never calls `GetStudentContextUseCase` per student.
- The supervision section's empty state is honest: when every gap counter is
  zero and no counselor exists it shows «بدون داده»; when students exist but no
  counselor does, the cards render and the table shows «مشاوری ثبت نشده است»;
  when a filter matches nothing the table shows «مشاوری با این فیلتر پیدا نشد».
  A failed supervision source shows «خواندن ناموفق» in that section only.
- Aggregates are three indexed reads: `user.groupBy(role)`, distinct
  `studentId` `groupBy` over exam results / school grades / test records, and a
  counted + limited `ingestionRun` query. No per-row reads, no N+1.
- The RAG section reports Chroma unavailability as `chunks: 0` with
  `upstream.chroma = "unavailable"` (existing `AdminStatsUseCase` behaviour,
  passed through unchanged).
- No auto-refresh and no chart in v1 (approved defaults); the route has a
  `loading.tsx` skeleton for navigation.

## Verification

- Unit: `src/modules/advising/application/admin-dashboard.test.ts` (aggregation,
  rag passthrough, `limit`/count of failed runs, one failed block, empty DB,
  supervision gap counts, counselor-table join/sort/flag, supervision failure
  isolation, status/name filters and paging with page clamping, gap counters
  unaffected by the table filter) and
  `src/modules/advising/presentation/admin-dashboard-table.test.ts` (URL state
  parsing with unknown-value degrade, URL builder emitting only non-defaults).
- Integration: `test/advising/admin-dashboard-integration.test.ts` (real
  Postgres: role counts, failed-run ordering `startedAt desc`, limit, status
  filter, non-student exclusion for coverage and supervision, counselor
  with/without plan, unassigned student, overdue flag; namespaced cleanup).
- e2e: `tests/e2e/access-control.spec.ts` group `admin dashboard` — admin sees
  the five sections (including supervision) and the nav entry, the name filter
  lands `counselorQ` in the URL and the server-narrowed table shows the honest
  no-match text, student and counselor redirect to `/profile`, operator
  renders the page.
- Architecture: the page is classified as `capability:user:read` in
  `test/architecture.test.ts`.

## Known limits

- Static server render: numbers are a snapshot of request time; refresh means
  reloading the page.
- System-level metrics only; no per-student data (that stays in supervision).
- `failedIngestionRuns` exposes raw provider error strings from the run row.
