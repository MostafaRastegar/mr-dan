# Changelog

## 2026-12-09 — ticket-assignment (ارجاع تیکت پشتیبانی)

### Added
- ادمین/اپراتور (`user:support`) از صفحهٔ جزئیات تیکت به مشاور ارجاع می‌دهد: «مشاور دانش‌آموز» با دکمهٔ یک‌کلیکی ارجاع، `Select` مشاوران فعال برای «ارجاع به مشاور دیگر»، «ارجاع‌شده به» و «لغو ارجاع» (روی تیکت بسته پنهان). ارجاع تیکت را «در حال بررسی» و `handledBy` را ادمین می‌کند؛ لغو ارجاع وضعیت را دست‌نخورده نگه می‌دارد و ارجاع پس از بسته‌شدن به‌عنوان تاریخچه می‌ماند.
- مشاورِ ارجاع‌شده روی `/support` تب «ارجاع‌شده به من» (`?assigned=1`) می‌بیند، ترد را می‌خواند و پاسخ می‌دهد؛ پاسخ او تیکت را «پاسخ داده‌شده» می‌کند و دانش‌آموز همان را می‌بیند. تیکت غیرخودش برای مشاور `NotFoundError` است (بدون لو رفتن وجود).
- مدل: `SupportTicket.assignedCounselorId` (FK `SetNull`) + `assignedAt` + index و back-relation؛ migration `20261209125733_add_ticket_assignment`.

### Evidence
- Gate green: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` 0 (711 tests) · `pnpm exec prisma migrate status` 0.
- Paths: plan `.opencode/plans/ticket-assignment.md` (۱۲/۱۲ معیار تأیید)، review `.opencode/reviews/ticket-assignment.md` (round 2: همهٔ یافته‌های کد رفع شد)، behavior doc `docs/behaviors/support-ticketing.md`.

## 2026-12-09 — support-ticketing (تیکت پشتیبانی)

### Added
- کانال پشتیبانی درون‌برنامه‌ای برای دانش‌آموز و مشاور (`ticket:write`): `/support` با جدول تیکت‌های خودِ کاربر و `/support/[ticketId]` با رشتهٔ پیام و پاسخ؛ فرم «تیکت جدید» با «موضوع پشتیبانی» الزامی از فهرست موضوع‌های فعال.
- داشبورد پشتیبانی برای ادمین و اپراتور (`user:support`): `/admin/support` با چهار کارت آمار (بدون پاسخ / در حال بررسی / پاسخ داده‌شده / بسته)، جدول همهٔ تیکت‌ها و فیلترهای `status`/`q`/`page` در URL (rows و total هم‌زمان)، `/admin/support/[ticketId]` با پاسخ و گذار «شروع بررسی»/«بستن تیکت»، و `/admin/support/categories` برای مدیریت موضوع‌ها با الگوی بازنشانی (retire/reactivate، بدون حذف).
- چرخهٔ وضعیت `open → (in_review | answered) → closed` با گارد `from` در همان تراکنش پیام؛ `closed` پایانی است.
- مدل‌های `SupportTicket` / `SupportTicketMessage` / `TicketCategory` و migration `20261208144944_add_support_tickets`؛ seed موضوع‌های اولیه با `seedTicketCategories()` در `scripts/seed-advising.ts`.

### Evidence
- Gate green: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` 0 (703 tests) · `pnpm exec prisma migrate status` 0.
- Paths: plan `.opencode/plans/support-ticketing.md` (۱۸/۱۹ معیار تأیید)، review `.opencode/reviews/support-ticketing.md` (round 2 PASS)، behavior doc `docs/behaviors/support-ticketing.md`.

## 2026-12-07 — post-login-onboarding (آنبوردینگ پس از ورود)

### Added
- Post-login role-based landing: student → `/dashboard`, counselor → `/counselor`, admin → `/admin/dashboard`, operator → `/profile`; a student with a null onboarding flag is pulled back to `/onboarding` on every login until they finish or skip for the session.
- 4-step onboarding wizard (school → study with the full study-profile and mock-exam sub-forms → weekly school program → sleep), each step saving independently through the real Server Actions with sequential access; progress reads «X از ۴».
- `User.onboardedAt` set exactly once on completion of the last section, whether via the wizard or the normal profile forms; skip is session-only and never writes the flag.
- Single onboarding progress nag while the flag is null, suppressed on `/onboarding` itself; exams/transcript nudge banner appears only after profile completion, linking `/exams` and `/grades` for the missing source.
- Admin `/admin/users` «وضعیت آنبوردینگ» filter plus an `onboardedAt` column.
- Migration `20261207094149_add_user_onboarded_at` (single `ADD COLUMN`).

### Changed
- Counselor roster, student detail, and assign flows are restricted to onboarded students; an un-onboarded student is redirected with an honest Persian notice.
- `/schedule`: the plan review-request form is hidden until a weekly study plan exists; an honest notice says no plan yet and the counselor is analyzing the student's academic status. The existing requests list and submit path are unchanged.

### Fixed
- Advising layout resolves the container once and logs a warn with context when the exam/grade count reads fail, instead of silently swallowing the error.

### Evidence
- Gate green: `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm test` 0 (93 files, 691 tests) · `pnpm build` 0 · `prisma migrate status` 0 · gated onboarding e2e 6/6 (last full run).
- Paths: plan `.opencode/plans/post-login-onboarding.md`, review `.opencode/reviews/post-login-onboarding.md`, behavior doc `docs/behaviors/profile-onboarding.md`, contract `docs/contracts/post-login-onboarding.md`.

## 2026-12-04 — table-filters (فیلترهای جدول‌ها)

### Added
- Quick-access filters on every table, rendered label-above-field (vertical rhythm, RTL and mobile included): knowledge (`fileType`, `filename`), schedule (`subject`, `day` — totals computed from the full set), exams (`title` q + «وضعیت» via child-row presence), grades (`subject` + «قبول»/«مردود» at the boundary `score × 2 ≥ maxScore`), homework/requests (existing args via URL), counselor roster (`q`, partition-safe), and the eight admin catalog pages (`q` + `active`, `count` and slice agree).
- Empty, loading, error and success states covered for every filter surface.

### Changed
- ALL filtering is URL-param → use case → adapter; zero client-side filtering, so filters compose with pagination and survive reload.
- Adapter-level scoping: the grade pass/fail boundary applies in-adapter on the student-scoped set; no schema change, no migration.

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` (oxlint) 0 · architecture 16/16 · `pnpm test` 0 (655/655) · `E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts` 0 (7/7) · manual smoke human-approved.
- Paths: plan `.opencode/plans/table-filters.md`, review `.opencode/reviews/table-filters.md`, behavior doc `docs/behaviors/table-filters.md`.

## 2026-12-03 — advisor-plan-entry-tests (phase 5.11 amendment)

### Added
- AI-generated weekly plans now fill the per-row «هدف تست» column and store the topic/pages/kind note in the DB (`StudyPlanEntry.note`); the plan header carries the generation's test total, so the weekly totals line «هدف تست هفته» sums the rows correctly. `chapterIds` stays `[]` (deferred chapter binding).
- Machine JSON contract extended: each session carries `tests` plus optional `topic`/`pagesFrom`/`pagesTo`/`kind`, and per-day `dayTotals` (minutes and tests) is mandatory. The parser composes the Persian `note` deterministically (`[kind — ]topic، ص from–to`) and normalizes Persian/Arabic digits.

### Changed
- Goal-aware hard rule M10 and the budget-block «نوع» column (بودجه | پایه) shipped the same day in commit `1555aa6`: termim takes foundation rows first, konkur follows M1 as-is, both splits dedicated sessions between foundation rows on weak karname chapters and budget rows.

### Fixed
- Apply-time validation rejects plans that do not cover all seven Iran week days, or whose per-day session sums disagree with `dayTotals` (minutes or tests). The model is re-prompted up to `LLM_RETRY_ATTEMPTS`; a final failure records a `failed` proposal with the exact Persian message and writes zero plan rows. This closes the live bug where a 1-day plan replaced a correct full week.

### Evidence
- Gate green: `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm test` 0 (88 files / 625 tests) · `pnpm build` 0 · `prisma migrate status` unchanged (11 migrations).
- AC-10 live demo: real model generation returned 31 rows across 7 days, header sum 550 = Σ row tests, UI totals line «هدف تست هفته: ۵۵۰».
- Review `.opencode/reviews/advisor-plan-entry-tests.md`: round 1 C0/H1/M1/L4 all fixed, round 2 sign-off 0/0/0/0.
- Paths: plan `.opencode/plans/advisor-plan-entry-tests.md`, review `.opencode/reviews/advisor-plan-entry-tests.md`, test log `.opencode/reviews/advisor-plan-entry-tests.tests.log`, behavior doc `docs/behaviors/ai-advisor.md`, contract `docs/contracts/ai-advisor.md`.

## 2026-12-03 — ai-advisor (phase 5.11)

### Added
- AI weekly-plan generation for eligible students, counselor-owned only: one synchronous Server Action per click, batch of at most 10 eligible own students in chunks of 5 with per-student failure isolation, plus a single-student «تولید برنامه با هوش مصنوعی» button on `/counselor/students/[studentId]` (rendered only when the page is writable). Apply is one full-replace transaction; only that step writes `StudyPlan*`; regeneration appends an audit row and never mutates earlier ones.
- `StudyPlanProposal` append-only audit (raw model output, missing blocks, `appliedAt`); a failed generation writes a `failed` row and zero plan rows.
- Plan review requests: a student submits one with a required description from `/schedule`; lifecycle `open → in_review → resolved` (resolve requires a response; a resolved row is immutable); counselor queue at `/counselor/requests` with URL-driven status/page state and a link from the student view; read-only review stats on the admin dashboard and «باز / این هفته» (Iran week) stats on both dashboards.
- Reference student `ref-student` («آرمان مرجع») seeded idempotently by `scripts/seed-advising.ts`: target exam `qalamchi-12tajrobi-1405-azar13` with 13 budget rows and 9 weights, a 9-subject karname, and a full free-time week, for repeatable live advisor runs.

### Changed
- Prompt system rebuilt on `@langchain/core` `ChatPromptTemplate` (`@langchain/core` is now also allowed inside `src/modules/advising`; AGENTS.md updated). Machine output is JSON validated by zod with Persian/Arabic digit normalization, catalog-bound subjects and duplicate collapse; a validation rejection is re-prompted with an English+Persian validator message up to `LLM_RETRY_ATTEMPTS` attempts (`plan generation retry` at warn). Requests carry an explicit `max_tokens`.
- Contract fix: missing blocks are informational (stated conservative defaults) and the complete machine plan JSON is always produced. Block [۸] test speed is derived from the karname (answered = total − blank, recorded percent); blocks [۵][۷] stay honestly missing until their features exist.
- `plan:write` removed from the admin capability set (admin is not a counselor); a fail-closed guard in the review-request repository rejects a student scope with a mismatched `studentId` via `ForbiddenError`.
- Observability: pino log lines on stdout with `service: "ai-advisor"` — `plan generation start/succeeded/failed`, `plan generation batch start/done`, `plan generation retry`. Prompt text and keys are never logged.
- Fixed en route: ZWNJ day-key normalization (`سه‌شنبه` days never parsed) and `toActionError` ordering that lost specific Persian messages.

### Deferred
- Blocks [۵] «موقعیت فعلی کتاب‌ها» and [۷] «کلاس‌های آنلاین» remain declared-missing until their sources exist.
- New env key `LLM_MAX_TOKENS` (default 4096) ships with a safe default, so no `.env` edit is required.

### Docs
- Behavior docs `docs/behaviors/ai-advisor.md` and `docs/behaviors/plan-review-requests.md` (`last_verified: 2026-12-03`); contract `docs/contracts/ai-advisor.md`; plan `.opencode/plans/ai-advisor.md` (16/16 AC confirmed).

### Evidence
- Gate green: `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm test:unit` 0 (66 files / 479 tests) · `pnpm test` 0 (88 files / 613 tests) · `pnpm build` 0 · architecture 16 tests · `prisma migrate status` (11 migrations) · e2e 4 · `mro-doctor` 0 · `secret-audit` clean.
- AC-16 real-backend smoke executed live: real OpenRouter call → JSON → zod → apply 25 entries in one transaction → `applied` audit row.
- Review `.opencode/reviews/ai-advisor.md`: round 1 C0/H1/M2/L5 all fixed; round 2 C0/H0 with one MEDIUM front-matter fix applied.
- Paths: plan `.opencode/plans/ai-advisor.md`, review `.opencode/reviews/ai-advisor.md`, test log `.opencode/reviews/ai-advisor.tests.log`, behavior docs `docs/behaviors/ai-advisor.md` + `docs/behaviors/plan-review-requests.md`, contract `docs/contracts/ai-advisor.md`.

## 2026-12-02 — admin-monitoring-dashboard (phase 5.10)

### Added
- `/admin/dashboard` read-only supervisory dashboard behind the existing `user:read` gate (admin + operator; student/counselor redirect to `/profile`): users per role, student coverage (exam results / school grades / test records, each counted per distinct student, student-role rows only), failed ingestion runs (total + 5 most recent), and RAG/cache stats reused from the existing `AdminStatsUseCase`.
- «پوشش نظارتی مشاوره» section (human-requested): students without a counselor, students with a counselor but no study plan, counselors with zero students, and one row per counselor (own students, students without a plan, has-overdue-homework flag) sorted most-planless-first — built on bounded aggregates, zero per-student context reads.
- The counselor supervision table has pagination (10/page, pager hidden on a single page) and a client-side filter (name search AND «همه / دارای تکلیف عقب‌افتاده / دارای دانش‌آموز بدون پلن / بدون دانش‌آموز»), matching the admin users-table idiom.
- Per-block isolation: one failing source renders its block as «خواندن ناموفق» and the other blocks stay; empty DB shows honest «بدون داده» states. Cache health is honest counts only (`MemoryCache.size()` — no hit-rate exists in code).

### Facts worth noting
- No schema change, no migration, no Server Action, no new dependency, no `echarts`, no auto-refresh in v1, no chart.
- Phase 5.8's shim deletion and 5.9's dashboard patterns were reused (triad, `UI_MOCK` fake modes, `ResponsiveTable`, stat cards).
- The plan was amended once mid-flight (human smoke reply added the supervision section as AC-11..AC-14); the AC-13 verify path names `admin-metrics-integration.test.ts` but the cases live in the existing `test/advising/admin-dashboard-integration.test.ts` (Orchestrator-ordered deviation, documented).

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm test` 0 (82 files / 569 tests) · `pnpm build` 0
- e2e `admin dashboard` group: 4 passed on real Postgres; integration `test/advising/admin-dashboard-integration.test.ts`: 4 passed (real Postgres, graceful skip)
- Review: round 1 (C1 = human smoke signature, M1 vacuous verify selector — fixed, L2 coverage denominator — fixed); round 2 narrow re-review: **C0/H0/M0/L0, technical sign-off**
- Paths: plan `.opencode/plans/admin-monitoring-dashboard.md`, review `.opencode/reviews/admin-monitoring-dashboard.md`, test log `.opencode/reviews/admin-monitoring-dashboard.tests.log`, behavior doc `docs/behaviors/admin-dashboard.md`.

## 2026-12-02 — counselor-dashboard (phase 5.9)

### Added
- `/counselor` read-only counselor dashboard: one table row per own student with five Persian-labelled alert columns (تکلیف سررسیدشده، کسری پلن، جلسات ثبت‌نشده، فاصلهٔ تست تا هدف، پلن مطالعه), derived in `GetCounselorDashboardUseCase` from recorded data (`deriveStudentAlerts`), never in a view.
- Overview cards (students / with any alert / without a plan / per-signal totals) that link into the same filters.
- Admin-style filter bar: پایه تحصیلی (options derived from the loaded rows) + وضعیت + name search, with «اعمال» and «ریست», and a mobile «فیلتر» drawer via the shared `FormSheet`.
- Per-column filter funnels on every alert column, keyboard reachable through a native focusable button.
- URL is the state for `q`, `status`, `grade`, `sort`, `order` and `page`; sorting is server-URL driven (`?sort=name&order=asc`), not local table state; filter/sort changes land on page 1.
- Auto-refresh every 3 minutes, a visible «آخرین بروزرسانی» time (`aria-live`) and a manual «بروزرسانی» button.
- Mobile under `md` renders the same rows as stacked cards through `ResponsiveTable`; `ResponsiveTable` itself gained the missing stateful split plus a controlled mobile pager.
- `GetStudentContextUseCase` now read with bounded concurrency (chunks of 5) so a 50-student roster does not serialize every 3 minutes.

### Changed
- Phase 5.8's type-only shim `src/modules/advising/application/student-snapshot.ts` is deleted; the five view files import `StudentSnapshotView` from `student-context`.
- `/dashboard` redirects counselors to `/counselor`; a «داشبورد مشاور» nav entry was added before «دانش‌آموزان من», with exact-match active-route handling so `/counselor` and `/counselor/students` never both highlight.
- Failed-read rows keep known counts and mark unknown cells «نامشخص» instead of hiding numbers the overview cards still sum.

### Deferred
- Nothing added: no `echarts`, no new dependency, no schema, no migration, no Server Action, no mutation.

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm test` 0 (79 files / 552 tests) · `pnpm build` 0
- e2e: `E2E_ENABLED=true pnpm test:e2e --workers=1` → 35 passed / 3 pre-existing skipped / 0 failed; the `counselor dashboard` group 4 passed against real Postgres.
- Review round 1: 1 CRITICAL (the human manual-smoke signature), 0 HIGH, 3 MEDIUM, 7 LOW. Every MEDIUM/LOW was fixed and re-gated; the CRITICAL was closed by the human's written approval and explicit instruction to close the task, and the round-2 review was waived by that same instruction.
- Paths: plan `.opencode/plans/counselor-dashboard.md`, review `.opencode/reviews/counselor-dashboard.md`, test log `.opencode/reviews/counselor-dashboard.tests.log`, behavior doc `docs/behaviors/counselor-dashboard.md`, contract `docs/contracts/counselor-dashboard.md`.

## 2026-12-01 — student-context (phase 5.8)

### Added
- One aggregation use case, `GetStudentContextUseCase` (`getStudentContext`), returns a student's whole recorded picture in a single call: the plan view (the anchor), the karname exams, school grades, the last twelve weeks of study history, homework, nutrition, free time, and each karname exam's budget rows and subject weights. Every block except the plan is a typed `SnapshotBlock`, so a failed read (`{status: "failed"}`) stays distinguishable from a real empty block (`{status: "ok", data: []}`); the plan's failure propagates as a page error, as before.
- `ExamContext` in the domain model and a batch `ExamBudgetRepositoryPort.listForExams`, so a student's exam budgets/weights are read with one query per table instead of one query per exam.

### Changed
- `GetStudentSnapshotUseCase` was absorbed and removed; the container wires exactly one student read use case (`getStudentContext`), and `student-detail.read.ts` only maps that one view into the unchanged `StudentDetailData` shape (`view`, `canWrite`, `supervision`, `snapshot`). A type-only re-export shim remains at `application/student-snapshot.ts` only because the signed-off 5.7 view components import these types from that path.
- `listForExams` returns exactly the requested exam ids, including an exam that has no budget or weight rows (`budgets: []`, `weights: []`), sorted by `examId`.
- No schema change, no migration, no seed change, no UI change, no new mutation or capability. Ownership rules are unchanged (counselor of record writable, `supervise:read` read-only, zero block reads before the rail).

### Deferred
- `application/student-snapshot.ts` (the type-only shim) is deleted when the view files may be edited (phase 5.9).
- `examContexts` is returned by the context but has no page consumer yet; the consumer arrives in phase 5.11.

### Docs
- `docs/behaviors/counselor-student-snapshot.md` updated (`source_files`, single-call reading, the returned-but-not-rendered `examContexts` note); `docs/contracts/student-context.md` added; `docs/plan/phases.md` fills ۵.۸.

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm test` 0 (77 files / 528 tests, 0 skipped) · `pnpm build` 0 · `E2E_ENABLED=true pnpm test:e2e --workers=1` 0 (31 passed / 3 skipped / 0 failed) · integration `student-context-integration` 2 passed live (0 skipped) · `mro-doctor` 0.
- Review `.opencode/reviews/student-context.md` round 2: CRITICAL 0 · HIGH 0 · MEDIUM 0 · LOW 1 — **SIGN-OFF**; the round-1 HIGH (rowless requested exam dropped by `listForExams`), MEDIUM (behavior-doc `source_files`) and three LOWs are CLOSED, each with its own test or doc line.
- Paths: plan `.opencode/plans/student-context.md`, test log `.opencode/reviews/student-context.tests.log`, review `.opencode/reviews/student-context.md`, behavior doc `docs/behaviors/counselor-student-snapshot.md`, contract `docs/contracts/student-context.md`.

## 2026-12-01 — counselor-student-snapshot (phase 5.7)

### Added
- Counselor student snapshot: `/counselor/students/{id}` shows one student's whole recorded picture — profile with goal type («هدف: کنکور | ترمیم | کنکور و ترمیم»), school program, study plan and adherence, the last twelve weeks of study history, the exam karname (taraz first, per-subject percent/wrong/total/blank/time/error type, weak-chapter titles with raw-id fallback), term grades, homework, nutrition and free time.
- `GetStudentSnapshotUseCase` (read-only, one typed view) with the counselor-of-record rail and `supervise:read` for admin; `ExamEntryRepositoryPort.listResultsWithRows` reads a karname plus its subject rows in one query.
- Per-block honest states: Persian empty states for missing exams, grades or weekly rows, and a read-failed state for a single failing block while the rest of the page still renders.

### Changed
- Homework, nutrition and free time widened from admin-only supervision to the counselor-of-record as well: both roles now see the same three read-only blocks through the `assertPlanRead`-guarded use cases, each read settling independently (`admin-supervision-*-read-failed` when one fails). Writing stays limited to plan data for the counselor; admin stays read-only (`canWrite === false`) with no write control rendered.
- Karname subject rows order deterministically (`subject`, then `volume`); exams order newest `examDate` first with legacy undated exams last.
- Scope kept read-only: no schema change, no migration, no seed change, no new Server Action or write path. `UI_MOCK=1` stays the dev-only seam (fakes behind the real ports/types, `UI_MOCK_EMPTY=1` / `UI_MOCK_FAIL=1` demo states) and its `NODE_ENV !== "production"` guard is now pinned by `src/server/container.test.ts`.

### Docs
- New `docs/behaviors/counselor-student-snapshot.md`; `docs/behaviors/roles-and-access.md`, `docs/contracts/counselor-student-snapshot.md`, `README.md` (supervision paragraph) and `docs/plan/phases.md` (۵.۷) updated to the widened truth.

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm test` 0 (76 files / 524 tests) · `pnpm build` 0 · `E2E_ENABLED=true pnpm test:e2e --workers=1` 0 (31 passed / 3 skipped / 0 failed) · `mro-doctor` 0.
- Review `.opencode/reviews/counselor-student-snapshot.md` round 2: CRITICAL 0 · HIGH 0 · MEDIUM 0 · LOW 1 (non-blocking verify nit) — **SIGN-OFF**; round-1 findings 5/5 CLOSED.
- Paths: plan `.opencode/plans/counselor-student-snapshot.md`, test log `.opencode/reviews/counselor-student-snapshot.tests.log`, behavior doc `docs/behaviors/counselor-student-snapshot.md`, contract `docs/contracts/counselor-student-snapshot.md`.

## 2026-11-30 — phase-5.6-debt-cleanup

### Fixed
- Desktop sidebar had no logout control (regression from `2a749fc`); added a server-action logout to the rail with a distinct test id, mobile header copy unchanged.

### Changed
- Five stale e2e specs corrected to current UI: profile success text, `FormSheet`-based free-time/plan forms, `nav-budget` asserted absent, and knowledge-flow admin provisioning via `scripts/create-user.ts`. No assertion weakened and no test skipped. Full e2e now 28 passed / 3 skipped / 0 failed, the 3 skips being pre-existing documented `test.fixme` entries.

### Docs
- `README.md` test section and a new «بدهی behavior doc» policy paragraph; `docs/usage-phase-5-1.md` text corrected; three touched behavior docs refreshed to `last_verified: 2026-11-30`; new `docs/behaviors/advising-debt-cleanup.md`.

### Housekeeping
- `advisor-program` and `lite-edition` workflow states archived with reasons and commit SHAs (unverified ACs explicitly not claimed); stale dev server on port 3000 documented as a prerequisite to the e2e run.

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm test` 0 (505) · `pnpm build` 0 · `E2E_ENABLED=true pnpm test:e2e --workers=1` 0 · `mro-doctor` 0.
- `mro-doctor --docs` reports 77 pre-existing stale docs (was 103).
- Paths: plan `.opencode/plans/advising-roadmap-5x.md` (§۵.۶), review `.opencode/reviews/advising-debt-cleanup.md`, log `.opencode/plans/advising-debt-cleanup.log.jsonl`.

## 2026-11-30 — exam-data-foundation

### Added
- Exam data foundation: `Exam` occurrences (grade, field, examDate, publisher, volume), `ExamSubjectBudget`, `ExamSubjectWeight`, `StudentExamSubjectResult`, `SchoolGrade`, and the `Term` catalog; migration `20261130064644_exam_data_foundation`. `User.goalType` is now reachable from the profile.
- Seeded قلم‌چی ۱۲ تجربی پاییز ۱۴۰۵: 8 occurrences × (13 budget rows + 9 weights) and 2 terms. The seed CSV is now tracked so a fresh clone can seed.
- Admin surfaces: occurrence create/edit, budget/weights editor, and `/admin/catalog/terms`.
- Student surfaces: `/exams` (karname entry, «کارنامه‌های ثبت‌شده» history, edit/cancel/reset, mobile bottom sheet) and `/grades` (term-scoped grades, history, edit) with self-scoped reads and no delete path.
- `docs/behaviors/exam-data.md`.

### Changed
- Exam and grade history tables render as card lists below `md` and as tables at `md` and up; both entry forms open in the shared mobile bottom sheet on small screens and stay inline on desktop.

### Known limitations
- Full e2e run: 23 passed / 3 skipped / 5 failed; all five failures are pre-existing stale specs documented in `README.md`.

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm test` 0 (505 tests) · `pnpm build` 0 · `pnpm exec prisma migrate status` 0.
- `E2E_ENABLED=true pnpm exec playwright test tests/e2e/access-control.spec.ts -g "exam surfaces" --workers=1` 0 (4 passed).
- Paths: plan `.opencode/plans/exam-data-foundation.md`, review `.opencode/reviews/exam-data-foundation.md`, test log `.opencode/reviews/exam-data-foundation.tests.log`, behavior doc `docs/behaviors/exam-data.md`.

## 2026-11-27 — study-plan-execution

### Added
- `StudyPlanEntry.testsTarget` (migration `20261127071630_add_study_plan_entry_tests_target`) and counselor form/table columns for a per-row weekly test target; adding a row rejects subject totals above the week target.
- Student execution on `/schedule`: per-row study-minutes logging (`${dayKey}:${entryId}:${minutes}`), exact per-subject weekly test counts, week navigation (previous/current only), and week totals (planned/studied minutes, target/done tests).
- `SetStudyMinutesUseCase` and `SetSubjectTestsUseCase`; `WeeklyGoalRepositoryPort.setSubjectTests` recomputes `WeeklyGoal.testsDone` from the `TestRecord` sum in one transaction (set, lower, or clear).
- Dashboard quick log for today: minutes per plan row, exact tests per counselor-scheduled subject, and a link to the full week.

### Changed
- `/schedule` is the main execution surface; the dashboard is a today-only shortcut. Test logging is scoped to subjects the counselor actually scheduled (was every catalog subject), and the `+10` button is replaced by an exact count.
- Dashboard/study-plan reads use `loggedMinutesByEntry`; stale keys for deleted rows are ignored.

### Removed
- Fabricated proportional test distribution and the `+10` add flow.

## 2026-11-27 — rbac-feature-gating

### Added
- Role×feature enforcement: capability map is the single source of truth; `schedule:write` removed entirely, schedule authoring = `plan:write` + counselor-of-record (`assertCounselorOfStudent`). New capabilities: `goal:write`, `program:write` (student-only), `supervise:read` (admin-only, read-only supervision).
- Counselor student detail page: schedule editor (`schedule-editor.{vm,view}.tsx`) for authoring a student's weekly schedule; admin supervision view reuses the same surface read-only via `supervise:read`.
- Nav↔capability sync test in `test/architecture.test.ts` locks the matrix to the UI.
- `docs/behaviors/rbac-feature-gating.md` behavior doc.

### Changed
- `assertPlanRead` gains a final `supervise:read` branch (admin read-only).
- `GetStudentStudyPlanUseCase`: `canWrite` = counselor-of-record; `canSupervise` = `supervise:read`; admin write → `ForbiddenError`.
- Schedule Create/Update/Delete: load-first → `NotFoundError` → authorize against `existing.studentId` → mutate; conflict check after authorization.
- `weekly-goal.ts` → `goal:write`; `school-program.ts` → `program:write` (self-writes).
- `/dashboard`: counselor → `/counselor/students`, operator → `/profile`.
- `/schedule` (student surface): weekly grid read-only; school-program editor stays usable. Counselor/admin direct nav to student self-pages → `/profile`.
- `README.md` §«دسترسی و نقش‌ها»: weekly schedule is counselor-authored per student; homework/nutrition/budget/leisure are student-only; admin supervises read-only.
- `docs/behaviors/roles-and-access.md` capability table updated.

### Fixed
- Counselors could access `/schedule`, `/homework`, `/nutrition`, `/budget`, `/leisure` (self-surfaces) and write weekly schedules for themselves.
- Admin had demo access to student self-pages; replaced with read-only supervision via `/admin/users`.

## 2026-11-26 — admin-panel-catalog

### Added
- Database-backed catalogs: Prisma models `Field`, `Grade`, `Subject` (now with `gradeLabels`), `Book`; migration `20261126075452_add_catalog_tables`; idempotent seed in `scripts/seed-advising.ts` (4 fields / 4 grades / 28 subjects / 8 books).
- Admin panel: `/admin` (redirects to `/admin/users`), a paginated user directory, and seven `/admin/catalog/<entity>` pages (`fields`, `grades`, `subjects`, `books`, `needs`, `exams`, `chapters`) with create/edit/retire (retire = `active=false`, no hard delete) behind `catalog:manage`.
- User directory support surface: contact/profile edits and one-time password reset for `user:support`; role changes for `user:manage` with self-change and last-admin rails.
- Quick filter bar on `/admin/users`: role (server-whitelisted), counselor, and a `q` search over username/full name, driven by URL params and composable with pagination; the counselor column links to the same filter; a failed counselor read shows a Persian notice instead of a misleadingly empty dropdown.
- `scripts/create-user.ts` (from `scripts/create-admin.ts`, `git mv`) with `--role student|counselor|admin|operator`.

### Changed
- Catalog literals moved from static code to the DB with zero drift; the deleted `domain/subjects.ts` / `domain/books.ts` constants are seeded, and the DB is the source of truth for student/counselor option lists.
- Every admin action now passes through a server-side guard before parsing (`runCatalogAction`); pagination is uniform (`Page<T>`, `skip/take`, 1-based page, pageSize 20 default / 100 max) and applied to both `count` and the slice.
- `test/architecture.test.ts`: page-triad detection resolves `@/app/…` and same-directory relative imports (21 pages, was 13), plus a rule requiring `await params` / `await searchParams` in every `src/app/**` page and route.

### Fixed
- Pre-existing crash: `counselor/students/[studentId]` read Next 16 async `params` without awaiting, so `findById(undefined)` reached Prisma. Params are awaited, a blank id calls `notFound()`, and `findById("")` / `findProfileById("")` return `null` without touching Prisma.

### Docs
- README admin/roles/catalog sections and `docs/behaviors/admin-panel-catalog.md`; removed `/study` rows that pointed at a non-existent route.

### Known limitations
- Deferred LOW from review: the `/admin/users` filter Select/Input controls sit outside a `Form.Item` (explicit props, no submit path, no form-state risk).

### Evidence
- `prisma migrate status` 0 · `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm test` 0 (65 files / 449 tests) · `pnpm build` 0 · e2e `tests/e2e/access-control.spec.ts` 0.
- Review `.opencode/reviews/admin-panel-catalog.md`: round 1 → round 2 PASS, 0 code CRITICAL/HIGH; two MEDIUMs fixed (silent counselor-read `.catch`, stale static-catalog README paragraph).
- Human smoke approved: a subject created in the panel appears on `/schedule`; retiring it removes it from the select while old rows keep their label; grade↔subject assignment persists across reload; counselor column and `?counselor=` filter verified on real data.
- Paths: plan `.opencode/plans/admin-panel-catalog.md` (17 ACs), review `.opencode/reviews/admin-panel-catalog.md`, behavior doc `docs/behaviors/admin-panel-catalog.md`. One migration; no new dependency.

## 2026-11-26 — counselor-roster-separation

### Added
- Two separate roster sections on `/counselor/students`: «بدون گروه» (assignable, `counselorId === null`) and «دانش‌آموزان من» — never one mixed table; `StudentSummary` gains `counselorId`.

### Changed
- `CounselorRosterUseCase` returns `{ groups, myStudents, unassigned }` from one pass over a single `listAssignableStudents` call, disjoint by construction.
- Assignment exclusivity stays enforced by the repository query (`counselorId = me OR null`) and is now covered by a regression test rather than new code: assigning a student owned by another counselor still fails with `forbidden`, and no ownership transfer exists.
- `test/architecture.test.ts` adds a rule requiring awaited `params` in `src/app/**` pages.

### Fixed
- Defensive blank-id hardening: `findById` / `findProfileById` return `null` without calling Prisma, and the student page calls `notFound()` for a blank id.

### Docs
- README roster sentences; new `docs/behaviors/counselor-roster-separation.md` (`last_verified: 2026-11-26`).

### Known limitations
- Deferred LOW from review: a cosmetic guard-comment clause.

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm test` 0 · `pnpm build` 0.
- Review `.opencode/reviews/counselor-roster-separation.md`: round 1 → round 2 PASS, 0 CRITICAL / 0 HIGH / 0 MEDIUM / 1 LOW (deferred).
- Human confirmed both roster sections render separately.
- Paths: plan `.opencode/plans/counselor-roster-separation.md` (5 ACs), review `.opencode/reviews/counselor-roster-separation.md`, behavior doc `docs/behaviors/counselor-roster-separation.md`. No migration, no new dependency.

## 2026-11-26 — roles-and-access

### Added
- Fourth role `operator`: an independent login for limited support. It holds `profile:read`, `profile:write`, `user:read` and `user:support`; it never holds `user:manage` or `rag:manage`, and registration cannot mint it.
- Capabilities `user:read` (list/view the user directory) and `user:support` (edit profile/contact fields, reset credentials) in `src/modules/advising/domain/capabilities.ts`, with explicit rows: operator gets the two support capabilities, admin gets them plus `user:manage` and the full counselor set.
- `test/architecture.test.ts`: an exact page-gate matrix covering every `src/app/**/page.tsx` (public / auth-redirect / session / capability:<x>), a bidirectional check so a new page or a stale entry fails CI, and a ban on `getSessionContext` in every `*.actions.ts`.
- `docs/behaviors/roles-and-access.md`: the published contract (four roles, capability table, canonical rule, page-gate matrix, denial style, operator semantics).

### Changed
- `Role` and `toRole` in `src/modules/advising/domain/models.ts` gain `"operator"`; unknown role strings still degrade to `"student"`.
- `Actor = { id, role }` now has a single source in `application/planning-access.ts`; `groups.ts` imports it instead of redeclaring it.
- The redundant `actor.role !== "counselor" && !== "admin"` check in `planning-access.ts` is deleted; the `plan:write` capability is the only role gate and ownership still gates the row.
- All 10 `src/app/(advising)/**/*.actions.ts` files now resolve the session with `requireSessionUser()` instead of `getSessionContext()` plus an inline redirect; semantics are unchanged (`NEXT_REDIRECT` still fires before `runAction`).
- Capability checks for `operator` are deny-by-default: the operator sees only `/profile` in the `(advising)` nav, and the future operator-support pages are classified under `capability:user:read` for the admin panel to implement.
- `README.md`: four roles with one line each, the canonical rule ("capabilities gate the verb; ownership gates the row"), an operator column in the access matrix, and a link to the new behavior doc.
- `prisma/schema.prisma`: the `role` column comment lists `"operator"`; the column stays `String`, no migration and no type change.

### Fixed
- `docs/behaviors/access-control-baseline.md`: stale `/study` page rows and the retired `study:write` capability reference removed from the matrix, `source_files` and the planning paragraph; the doc points to `roles-and-access.md` for the four-role model.

### Docs
- New `docs/behaviors/roles-and-access.md` (`last_verified: 2026-11-26`), README sections above, and the pruned baseline doc. No `docs/contracts/` file: `review_level` stayed `reviewed`.

### Known limitations
- No operator provisioning script: `scripts/create-admin.ts` hard-codes `admin`, and generalizing it to `--role` (or adding a dedicated script) is deferred to the admin-panel feature. Creating an operator today needs a direct DB edit in dev.
- No user-management UI: `user:read`, `user:support` and `user:manage` are declared and deny-tested only; the admin panel consumes them.
- Admin can pass every counselor capability but is still not a counselor-of-record, so opening a foreign student's plan redirects to `/profile`; an admin oversight read is an open question, default no.
- RAG data routes stay session-gated (200 for any logged-in role, including operator) by pre-existing design.
- Deferred LOW from review: the behavior doc's "Files touched" list omits `prisma/schema.prisma` (comment-only change).

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 (pre-existing warnings only) · `pnpm test` 0 (61 files / 400 tests) · `pnpm build` 0 · `pnpm vitest run test/architecture.test.ts` 0 (12 tests) · `pnpm vitest run src/modules/advising/application/planning-access.test.ts` 0 (11 tests) · `pnpm vitest run src/modules/advising/domain/{capabilities,models}.test.ts` 0 · `pnpm vitest run src/modules/advising/presentation/schemas.test.ts` 0 · `E2E_ENABLED=true pnpm exec playwright test tests/e2e/access-control.spec.ts -g "student counselor pages"` 0 (1 passed) · AC-2/6/8/9 grep checks 0 · `secret-audit` no findings.
- Human manual smoke approved: an admin opening a foreign student's plan lands on `/profile`; that student's own counselor sees the plan.
- Review: `.opencode/reviews/roles-and-access.md` round 1 → round 2 PASS; 0 code CRITICAL/HIGH, MEDIUM findings fixed.
- Paths: plan `.opencode/plans/roles-and-access.md`, review `.opencode/reviews/roles-and-access.md`, behavior doc `docs/behaviors/roles-and-access.md`. No dependency added, no migration.

## 2026-11-26 — rag-module-consolidation

### Changed
- `persian-tokenizer` (`persianPreprocess`) moved from `src/modules/rag/application/` to `src/modules/rag/domain/`, test included, via `git mv`. It is pure, dependency-free and parity-critical (oracle-matched letter mappings), so `domain` is its home and `infrastructure` may import it without a reverse layer edge. `hybrid-retriever.ts` now imports `@/modules/rag/domain/persian-tokenizer`.
- `test/architecture.test.ts`: `FORBIDDEN.infrastructure` gains `"application"`, so any infrastructure→application import fails `pnpm test` in every module (today the repo has zero such edges).
- `test/architecture.test.ts`: `resolveInternal(specifier, fromPath)` resolves relative specifiers to project-relative paths (a same-directory relative import still returns `null`), closing a test-tooling gap that let the layer rules be evaded by `../application/x`. One in-test block asserts the cross-layer, same-directory and `@/` branches.
- `.opencode/skills/mr-dan-ingestion/SKILL.md`: loader-home line corrected from `infrastructure/document-loaders/` to the actual `application/document-loaders.ts`.

### Docs
- `README.md`: no change — its structure section already describes `modules/<domain>/{domain,application,infrastructure,presentation}` (target == current).
- No behavior doc: structural refactor, no user-facing behavior change.
- No behavior, threshold, dependency or schema change; `src/shared/env.ts` and `src/server/container.ts` are byte-identical to HEAD.

### Known limitations
- The architecture scanner resolves paths textually: it does not follow re-exports, and only `@/` and `./`/`../` specifiers are checked.
- `document-loaders.ts`, `text-splitter.ts` and `text-normalizer.ts` deliberately stay in `application/` (stdlib-pure, consumed by the use case); moving them to `infrastructure/` would force `application → infrastructure` imports.

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 (5 pre-existing warnings, 0 new) · `pnpm test` 0 (60 files / 382 tests) · `pnpm build` 0 · `pnpm test --run test/architecture.test.ts -t "external"` 0 · `-t "layer direction"` 0 · `-t "relative"` 0 · `git diff --exit-code -- src/shared/env.ts src/server/container.ts` 0 · AC-3 file/grep check 0 · `secret-audit` no findings.
- Paths: plan `.opencode/plans/rag-module-consolidation.md`, review `.opencode/reviews/rag-module-consolidation.md`, test log `.opencode/reviews/rag-module-consolidation.tests.log`. No behavior doc (structural refactor).

## 2026-11-23 — phase-5-3-nutrition-leisure

### Added
- `MealPlan` model plus six nullable physical columns on `User` (`age`, `gender`, `heightCm`, `weightKg`, `activityLevel`, `dietGoal`) in one additive migration `20261123123032_add_advising_nutrition_leisure`.
- `/nutrition`: the six-field physical-profile form, BMR/TDEE from Mifflin-St Jeor (five activity multipliers, diet goals `0.85`/`1.0`/`1.1`, a 1200 kcal floor), and a one-row-per-day meal plan split `25/35/30/remainder` that sums exactly to the target.
- `/leisure`: five ordered leisure rules (critical fatigue, heavy workload, overloaded week, balanced week, low activity) measured from study rows and pending homework, plus a deterministic pick from a typed in-domain book catalog.
- The `nutrition:read`, `nutrition:write` and `leisure:read` capabilities on student/counselor/admin; `CONTAINER_VERSION` bumped to `3` so a cached dev-server container cannot serve the old shape.

### Fixed
- The physical-profile form called `form.resetFields()` on success, which blanked the six saved values under the success banner: rc-field-form applies `initialValues` only at mount, so the refreshed profile prop could not re-seed the store. Removed; an e2e assertion now proves the saved values survive the save.

### Removed
- The exam/quiz sub-area (`Question`, `QuizAttempt`, konkoor grading, `/exam`) was dropped from this phase and from the roadmap at the user's request before implementation started; `docs/plan/phases.md` §۵.۳ no longer lists it.

### Docs
- `README.md`: new `## تغذیه و اوقات فراغت` section (both routes, the six fields on `/nutrition` rather than `/profile`, the energy formula and multipliers, the 1200 floor, the meal split, the five leisure branches, the fixed book catalog), plus rows in `## صفحات`, `## دسترسی و نقش‌ها`, `## محدودیت‌ها`, `## وضعیت`.
- `docs/behaviors/phase-5-3-nutrition-leisure.md` and `docs/contracts/phase-5-3-nutrition-leisure.md` created (`review_level: full`); `docs/behaviors/access-control-baseline.md` gained the three capabilities and two routes; `docs/behaviors/phase-5-2-schedule-homework-study.md` refreshed for the files this phase changed; `docs/plan/phases.md` §۵.۳ ticked and linked to the plan.

### Known limitations
- A meal plan is generated and saved per day, not hand-edited; only today's plan is shown and there is no plan history.
- Calorie figures are estimates and not medical advice.
- The book catalog is fixed in code; there is no per-user book history and no search.
- Physical fields live on `/nutrition` only, not on `/profile`.
- No question bank or exam UI: the exam area is out of scope, not a pending gap.

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 (2 pre-existing `no-control-regex` warnings in `src/modules/rag/application/text-normalizer.ts`) · `pnpm test` 0 (47 files / 233 tests) · `pnpm test --run test/architecture.test.ts` 0 (9/9) · `pnpm build` 0 (emits `/nutrition` and `/leisure`) · `pnpm exec prisma migrate status` 0 · `pnpm exec prisma validate` 0 · `git status --porcelain package.json pnpm-lock.yaml` empty · `E2E_ENABLED=true pnpm test:e2e tests/e2e/advising-nutrition-leisure.spec.ts` 0 (3 executed, 0 skipped, 0 failed).
- Review: final PASS, `C0 H0 M0 L1` (one LOW deferred). Paths: plan `.opencode/plans/phase-5-3-nutrition-leisure.md`, review `.opencode/reviews/phase-5-3-nutrition-leisure.md`, test log `.opencode/reviews/phase-5-3-nutrition-leisure.tests.log`, contract `docs/contracts/phase-5-3-nutrition-leisure.md`, behavior doc `docs/behaviors/phase-5-3-nutrition-leisure.md`.

## 2026-11-23 — phase-5-2-schedule-homework-study

### Added
- Three advising areas with their own route triads under `src/app/(advising)/`: `/schedule` (weekly schedule), `/homework` (homework board), `/study` (Pomodoro timer + time analysis); three `"use server"` action files alongside them.
- Data layer: `WeeklySchedule`, `Homework`, `StudySession` models in `prisma/schema.prisma` with a single migration `20261123080240_add_advising_schedule_homework_study`; `@@unique([studentId, dayOfWeek, startMinute])` plus three indexes; `ON DELETE CASCADE`; `subject` stores a catalog slug.
- Domain: `src/modules/advising/domain/subjects.ts` — a static, dependency-free catalog of 28 subjects in 5 groups (9 عمومی + 6 ریاضی فیزیک + 1 علوم تجربی + 8 علوم انسانی + 4 فنی حرفه‌ای) with Persian labels and `subjectsForField()`; `domain/schedule.ts` (`clockToMinutes`, `minutesToClock`, half-open `overlaps`); `ScheduleConflictError` (409); six capabilities (`schedule|homework|study` × `read|write`) on student/counselor/admin.
- Application: `application/planning-access.ts` (capability AND row ownership; a counselor writes only their own rows and gets 403 on any other row including their own students'), then `application/schedule.ts`, `homework.ts`, `study.ts`, `study-metrics.ts`.
- Infrastructure: three Prisma repositories under `src/modules/advising/infrastructure/`; `P2002` → `ScheduleConflictError` and `P2025` → `NotFoundError`, both keeping `cause`.
- Presentation: three Zod schema modules (`schedule-schemas.ts`, `homework-schemas.ts`, `study-schemas.ts`), `presentation/pomodoro-timer.ts` (pure reducer, display derived from `endsAt` so a backgrounded tab cannot drift), `presentation/planning-format.ts`, and a `schedule_conflict` message.

### Fixed
- `getContainer()` cached the composition root on `globalThis` with no invalidation, so a dev server that started before `container.ts` gained keys kept the old shape and every new page threw `Cannot read properties of undefined (reading 'execute')`. Now guarded by `CONTAINER_VERSION` (`src/server/container.ts`).
- The schedule and homework create forms never called `router.refresh()` after a successful `useActionState` result, so the success banner appeared while the server-rendered list stayed empty until a manual reload.
- Both forms kept their values after success, so a second click re-submitted the same payload — a duplicate homework row on the homework page (no unique constraint there). Now `form.resetFields()` on success.
- `src/app/(advising)/schedule/_components/schedule-controls.view.tsx` carried a Cyrillic word inside user-facing Persian copy (`програма`) and its icon-only delete button had no accessible name; both fixed.
- The gated e2e spec `tests/e2e/advising-planning.spec.ts` had never been executed and did not work: antd 6 virtualizes `Select` options so `getByRole("option")` could not see them, the study form only exists in the timer's `review` phase, and the two cases collided on the same `Date.now()` username. All three fixed; the spec now runs.

### Docs
- `README.md`: new `## برنامه هفتگی، تکالیف و تایمر مطالعه` section (three pages, Pomodoro semantics, `productivityRate` with a zero denominator returning 0, fixed UTC+03:30 day boundary, calendar-day deadlines, the 28-subject catalog), plus rows in `## دسترسی و نقش‌ها`, `## محدودیت‌ها`, `## ساختار کد`, `## وضعیت`.
- `docs/behaviors/phase-5-2-schedule-homework-study.md` and `docs/contracts/phase-5-2-schedule-homework-study.md` created (`review_level: full`); `docs/behaviors/access-control-baseline.md` and `docs/behaviors/phase-5-1-identity-profile.md` re-verified; `docs/plan/phases.md` §۵.۲ ticked; two stale `src/server/*-actions.ts` lines in `docs/plan/frontend-conventions.md` corrected.

### Known limitations
- Timer state is not persisted and there is no reminder or scheduler: a finished focus interval is saved only on explicit submit, and a reload loses an in-flight interval.
- Deadlines are calendar days at Iran midnight — no due time-of-day, no notification.
- The day boundary is a fixed UTC+03:30 with no per-user timezone.
- No charts until 5.4; a counselor can read a student's rows in the use case but has no UI for it until 5.4.
- `tests/e2e/advising-planning.spec.ts` is gated behind `E2E_ENABLED=true` and is not part of the default gate; the round-3 review capped at 3 rounds, so its two MEDIUM test-quality findings were closed by executed evidence rather than a fourth review.

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 (0 `no-unused-vars`; 2 intentional `no-control-regex` in `src/modules/rag/application/text-normalizer.ts`) · `pnpm test` 0 (40 files / 212 tests, architecture included) · `pnpm build` 0 · `pnpm exec prisma migrate status` 0 · `pnpm exec prisma validate` 0 · `git diff --exit-code package.json pnpm-lock.yaml` 0 (no new dependency) · `mro-doctor --docs` 0 (0 stale behavior docs) · `E2E_ENABLED=true pnpm test:e2e tests/e2e/advising-planning.spec.ts` 0 (3 passed) · all 16 per-criterion `-t` patterns matched at least one test.
- Review: 3 rounds, final PASS — round 1 `C0 H1 M1 L1`, round 2 `0/0/0/0`, round 3 `C0 H0 M2 L3` (all closed). Paths: plan `.opencode/plans/phase-5-2-schedule-homework-study.md`, review `.opencode/reviews/phase-5-2-schedule-homework-study.md`, contract `docs/contracts/phase-5-2-schedule-homework-study.md`, behavior doc `docs/behaviors/phase-5-2-schedule-homework-study.md`.

## 2026-11-23 — frontend-layout-alignment

### Changed
- Every route page now has a colocated triad under `src/app/**` (`page.tsx` + `<x>.vm.tsx` + `<x>.view.tsx`); route-private components in `src/app/(advising)/counselor/students/_components/`; `src/components/` reduced to `providers.tsx` (the three unreferenced `ui/` stubs were deleted in the same change).
- Server actions split per area into three `"use server"` files — `src/app/(auth)/auth.actions.ts`, `src/app/(advising)/advising.actions.ts`, `src/app/(advising)/counselor/students/students.actions.ts`; `src/server/advising-actions.ts` deleted.
- Choke points moved to `src/utils/app-error.ts`, `src/utils/server-action.ts`, `src/utils/use-form-action.ts`; `ActionResult` renamed `ActionState`; `src/shared/action-result.ts`, `src/lib/form/`, `src/modules/advising/presentation/run-action.{ts,test.ts}` removed.
- `test/architecture.test.ts` — the 80-line client-component assertion now covers `src/app/**` as well; two assertions added (page triad with an exact count of 7; every page ≤40 lines). A negative probe (an 81-line `"use client"` file in `src/app/chat/`) was proven to fail the suite naming that file.

### Docs
- `AGENTS.md` `## معماری` (two bullets); the three skills (`mr-dan-architecture`, `mr-dan-frontend`, `mr-dan-feature-workflow`) describe the new layout; `docs/contracts/frontend-layout-alignment.md` created; README `## ساختار کد` added; `docs/plan/{architecture,frontend-conventions}.md` and `docs/behaviors/phase-5-1-identity-profile.md` updated.

### Known limitations
- AC-18 deferred — the e2e spec asserts `/register` navigation and profile persistence but not a field-level Persian validation message; verified manually only. Unused imports introduced by the move (46 warnings) were removed in a follow-up commit.

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 (0 unused vars) · `pnpm build` 0 · `pnpm test` 0 (28 files / 152 tests) · `pnpm vitest run test/architecture.test.ts` 0 (9 tests) · `E2E_ENABLED=true pnpm exec playwright test tests/e2e/advising-auth.spec.ts` 0 (2 passed). Paths: plan `.opencode/plans/frontend-layout-alignment.md`, review `.opencode/reviews/frontend-layout-alignment.md`, contract `docs/contracts/frontend-layout-alignment.md`.

## 2026-11-23 — access-control-baseline

### Added
- `admin` role; `toRole()` moved to the domain and round-trips `"admin"` (previously anything that was not `"counselor"` became `"student"`); `CAPABILITIES.admin` = the counselor set plus `rag:manage` and `user:manage`.
- `requireApiSession()` / `requireApiCapability()` guards; 9 data routes are session-gated and 6 admin routes are gated (`/api/admin/**` ×5 plus `/api/openapi`).
- `/chat`, `/admin/knowledge` and `/api-docs` require a session; `GET /api/health` and `GET /api/metrics` stay public.
- `scripts/create-admin.ts` — admins are system-created only, it refuses to run with `NODE_ENV=production`, it is idempotent and never rewrites an existing password hash, and it prints the generated password once. Registration can never mint an admin. No admin UI.

### Fixed
- `src/app/api/upload/route.ts` wrote the uploaded file to disk before the auth guard ran; the guard is now the first statement in the handler.

### Docs
- `docs/behaviors/access-control-baseline.md`, `docs/contracts/access-control-baseline.md`, README `## دسترسی و نقشها`, OpenAPI `cookieAuth` scheme, `docs/plan/architecture.md` §2.1.

### Known limitations
- Three e2e cases (counselor → 403, admin → 200, student → `/profile`) are `test.fixme` because there is no dev-seeded session helper; they are covered by static + unit evidence instead. Live knowledge-flow e2e is deferred (`OPENROUTER_API_KEY`).

### Evidence
- `pnpm typecheck` 0 · `pnpm lint` 0 · `pnpm build` 0 · `pnpm test` 0 (28 files / 150 tests at the time) · `architecture.test.ts` 0 (7 tests) · `E2E_ENABLED=true pnpm exec playwright test tests/e2e/access-control.spec.ts tests/e2e/advising-auth.spec.ts` 0 (5 passed, 3 fixme) · `secret-audit` clean. Paths: plan `.opencode/plans/access-control-baseline.md`, review `.opencode/reviews/access-control-baseline.md`, behavior doc `docs/behaviors/access-control-baseline.md`.

## 2026-11-23 — architecture-alignment

### Changed
- Seven client components split into `*.vm.tsx` (state/hooks) + `*.view.tsx` (markup): `knowledge-page`, `chat-page`, `profile-form`, `register-form`, `assign-student-form`, `counselor-roster`, `group-create-form`. All four forms were rewritten from native `useActionState`/`<form action>` to the antd `Form` + `useFormAction`/`useServerFormErrors` bridge; behavior preserved, e2e green.
- Test fake `src/test/health-probe.ts` → `test/fakes/health-probe.ts`; `src/test/` removed.
- Two assertions added to `test/architecture.test.ts`: (a) a `"use client"` component over 80 lines must have a `.vm.tsx` + `.view.tsx` pair; (b) test doubles live under `test/fakes/` (non-vacuous, positive match).

### Fixed
- The test-doubles assertion originally walked only `src/` (vacuous) and used a backwards `toBeGreaterThan(0)`; both corrected.

### Docs
- `docs/plan/architecture.md` §9 (D3/D4/D5), `docs/contracts/architecture-alignment.md` created, `docs/behaviors/phase-5-1-identity-profile.md` `source_files`, one README line under `## وضعیت`.

### Known limitations
- Deferred: AC-10 (`/admin/knowledge` manual) and AC-11 (`/chat` streaming manual) need `OPENROUTER_API_KEY`.

### Evidence
- `pnpm typecheck` exit 0 · `pnpm lint` exit 0 · `pnpm build` exit 0 · `pnpm test` exit 0 (25 files / 135 tests) · `E2E_ENABLED=true pnpm exec playwright test tests/e2e/advising-auth.spec.ts` exit 0 (2 passed, 0 skipped).

### Paths
- plan `.opencode/plans/architecture-alignment.md` · review `.opencode/reviews/architecture-alignment.md` · behavior doc `docs/behaviors/phase-5-1-identity-profile.md`.
