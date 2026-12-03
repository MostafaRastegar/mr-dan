# Plan: ۵.۱۰ — admin supervisory dashboard (`/admin/dashboard`)

Prior findings: `.opencode/reviews/counselor-dashboard.md` (no CRITICAL beyond process; HIGH none). Rules carried: aggregate blocks with `Promise.all`, never serial per-row reads (review MEDIUM-3); every interactive element gets a registry `data-testid` (LOW-7); vm owns hooks, view owns markup only (LOW-6).

Skills loaded: `mro-project-stack`, `mro-data-model`, `mr-dan-feature-workflow`, `mr-dan-architecture`.

## Amendment 2 (2026-12-02, human smoke-gate reply)

The round-1 human smoke reply approved the page **and introduced one scope extension**, verbatim:

> «من الان هیچ نظارتی روی مشاور نداریم. آیا وظایف خودش را انجام میدهد یا نه. از طرفی چه تعداد دانشآموز بدون برنامه و مشاور دارم مشخص نیست و نمیتوانم آنها را پیدا کنم تا فکری به حالشان کنم. وگرنه دانشآموز یا بدون مشاور میماند و یا مشاور دارد ولی برنامه نگرفته. و ادمین و پشتیبان متوجه این موضوع نمیشود که دانشآموز خدمات درستی دریافت نکرده.»

Result: a fifth read-only block «پوشش نظارتی مشاوره» on the same page, same `user:read` gate (admin + operator), **no new capability**. The smoke CRITICAL from round 1 remains **open** until the human approves or waives it; this section is recorded as the smoke gate's accepted-default answer.

## Goal

Read-only system metrics page for admins at `/admin/dashboard`, behind the existing capability gate. No mutation, no per-student data, no export, no new dependency, no chart.

## In scope (roadmap §۵.۱۰, quoted)

- «صفحهٔ `/admin/dashboard` پشت capability gate موجود (`rbac-feature-gating`)؛ read-only کامل»
- «سنجش‌ها: تعداد کاربر per role، پوشش کارنامه/نمره، تعداد سند/ingestionهای شکست (`IngestionRun.status`)، سلامت کش»
- «نمودار فقط با reuse همان `echarts` فاز ۵.۹» — **n/a**: 5.9 shipped without a chart and no dependency approval exists. Counters, small tables, antd `Progress` bars only.

**Out of scope (roadmap):** «هر mutation مدیریتی جدید؛ دیتای فردی دانش‌آموز؛ export/PDF». Also out: auto-refresh timer (5.9-style refresh is a separate decision; static RSC render), user-open decision (a) resolved as "no chart". The amendment adds the supervision block (counts + counselor table only); it stays aggregate-level, no per-student listing, no action to reassign/fix a student from this page.

## Investigation results (read, not guessed)

- `/admin/page.tsx` is a bare redirect to `/admin/users`; layout exists with capability-filtered nav — the dashboard is a **new route**, plus one nav link.
- Gate: `requireCapability("user:read")` (`src/server/advising-guards.ts:49`) redirects non-holders to `/profile`. `user:read` is held by `admin` + `operator`; student/counselor lack it. Matches the rest of `/admin/*` (roadmap's "non-admin" = student/counselor; operator question → Open Questions).
- `AdminStatsUseCase` (`src/modules/rag/application/admin-stats.ts`) **already produces** documents/chunks/conversations counts, `cache {exact, semantic}`, and `upstream` probes — reuse it; only wired to `/api/admin/stats` + health route today.
- Cache honesty: `MemoryCache.size()` gives exact/semantic entry counts only. There is **no hit-rate and no per-entry TTL reporting**, and the `CacheEntry` Postgres model is unused in `src` (in-memory cache only). Cache health = counts + upstream probe status. Do not invent hit-rate.
- `IngestionRun` fields: `status` (started|succeeded|failed), `error`, `startedAt`, `finishedAt`, `documentId`. Answerable: failed count + recent failed runs.
- Schema answers every metric with one cheap aggregate: `User.groupBy(role)`, `StudentExamResult`/`SchoolGrade`/`TestRecord` distinct-`userId` counts among students.
- `CONTAINER_VERSION = 17` in `src/server/container.ts:269` (handoff said 18 — confirmed 17; bump to 18 on registration).

## Investigation results — amendment (supervision, read, not guessed)

- **S5 ground truth** (`src/modules/advising/application/counselor-dashboard.ts:86,109-110`): `const hasPlan = context.plan.plan !== null; if (!hasPlan) push("S5", 1)` — «بدون پلن» means `StudyPlanRepositoryPort.findForStudent(studentId)` returns null.
- **Schema** (`prisma/schema.prisma:404-410`): `StudyPlan { studentId String @unique; counselorId String; createdAt }` — exactly one plan row per student, storing the authoring counselor. `User.studyPlan` one-to-one relation at `schema.prisma:114`. So system-wide «بدون پلن» = `role="student"` user with `studyPlan: null` — answerable with one `groupBy`, **no per-student context read**.
- **`User.counselorId`** (`schema.prisma:100-102`): nullable self-relation; a student with `counselorId == null` is «بدون مشاور».
- **S1 ground truth** (`counselor-dashboard.ts:73-75`): pending homework with `completedAt === null && iranDayKey(deadline) < todayKey` — system-level equivalent: `homework: { some: { completedAt: null, deadline: { lt: <current Iran day start> } } }` as a relation filter.
- `AdminMetricsPort` currently has 3 methods (`ports.ts:461-480`); `GetAdminDashboardUseCase` runs 4 blocks through `Promise.all` + per-block `block()` wrapper — the supervision block drops in as a 5th `Promise.all` arm.

## Decisions

| #   | Decision                                                                                                                                                                                                                                                                 | Why cheap/answerable                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Gate = existing `requireCapability("user:read")`, no new capability                                                                                                                                                                                                      | Same gate as `/admin/users`; zero domain change; operator visibility left as open question                                                                         |
| 2   | Metrics via new `AdminMetricsPort` (advising domain) + `PrismaAdminMetricsRepository` (3 methods, all `groupBy`/`count`)                                                                                                                                                 | One indexed `groupBy` per call, no N+1, no scan                                                                                                                    |
| 3   | RAG/documents/cache section reuses existing `container.adminStats` (`Pick<AdminStatsUseCase, "execute">` structural dependency, same pattern counselor-dashboard uses for `GetStudentContextUseCase`)                                                                    | No new rag use case; no cross-module import — structural type only                                                                                                 |
| 4   | One read use case `GetAdminDashboardUseCase`, four independent blocks, `Promise.all`, per-block failure state                                                                                                                                                            | Mirrors 5.9 `UI_MOCK_FAIL` demo; a failing block never blanks the page                                                                                             |
| 5   | No Server Action file at all — read-only page                                                                                                                                                                                                                            | Roadmap: read-only کامل; makes AC-3 trivially greppable                                                                                                            |
| 6   | No auto-refresh in v1                                                                                                                                                                                                                                                    | Roadmap does not demand it; adding a timer + TTFB concern is out of scope                                                                                          |
| 7   | Supervision (amendment) = one new `AdminMetricsPort.readSupervisionSnapshot()` read → 5th use-case block; per-counselor counts from `User.groupBy` / `StudyPlan` relation filters — **never** re-runs `GetStudentContextUseCase` per student (5.9 cost finding MEDIUM-3) | All aggregates over the `User` (role-filtered), `StudyPlan` and `Homework` tables; result bounded by counselors + distinct counselor ids, zero per-student fan-out |

**Metric list:** users-per-role · student coverage (with ≥1 exam result / ≥1 school grade / ≥1 test record) · documents · chunks · conversations · failed ingestion runs (count + recent 5: `status, error, startedAt, documentId`) · cache exact/semantic sizes · upstream probe statuses (chroma, …) · **[amendment]** students without counselor · students with counselor but no plan · counselors with zero assigned students · per-counselor row (name, own-student count, students without plan, any-overdue-homework flag).

## Files

| Path                                                                                                       | Action                                                                        |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `src/modules/advising/domain/ports.ts`                                                                     | add `AdminMetricsPort` (3 methods)                                            |
| `src/modules/advising/infrastructure/prisma-admin-metrics.ts`                                              | new adapter, explicit `select`, row → domain mapping                          |
| `src/modules/advising/application/admin-dashboard.ts`                                                      | new `GetAdminDashboardUseCase` + output types                                 |
| `src/modules/advising/application/admin-dashboard.test.ts`                                                 | unit tests (fakes)                                                            |
| `src/server/container.ts`                                                                                  | register use case; `CONTAINER_VERSION` 17→18; `UI_MOCK` fake branch           |
| `test/fakes/admin-dashboard.ts`                                                                            | fake `AdminMetricsPort` + fake rag stats (demo/empty/fail flags, 5.9 pattern) |
| `src/app/admin/dashboard/page.tsx`                                                                         | guard + use-case calls + serialized props, ≤40 lines                          |
| `src/app/admin/dashboard/admin-dashboard.server.tsx`, `admin-dashboard.vm.tsx`, `admin-dashboard.view.tsx` | 5.9 triad, `/_components/` only if needed                                     |
| `src/constants/test-ids.ts`                                                                                | `TEST_IDS.ADMIN.NAV_DASHBOARD` + section testids                              |
| `src/app/admin/layout.tsx`                                                                                 | one `ADMIN_LINKS` entry (`/admin/dashboard`, `user:read`)                     |
| `tests/e2e/access-control.spec.ts`                                                                         | new `test.describe("admin dashboard")` group                                  |
| `docs/behaviors/admin-dashboard.md`, `README.md`, `docs/plan/phases.md`                                    | docs (below)                                                                  |

**[amendment] rows:**

| Path                                                                                                   | Action                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/modules/advising/domain/ports.ts`                                                                 | extend `AdminMetricsPort` with `readSupervisionSnapshot()` (4th method)                                                                                                                                              |
| `src/modules/advising/infrastructure/prisma-admin-metrics.ts`                                          | extend adapter with the supervision aggregates (4 bounded reads)                                                                                                                                                     |
| `src/modules/advising/application/admin-dashboard.ts`                                                  | add `supervision` block type + 5th `Promise.all` arm                                                                                                                                                                 |
| `src/modules/advising/application/admin-dashboard.test.ts`                                             | unit tests for the supervision block                                                                                                                                                                                 |
| `test/fakes/admin-dashboard.ts`                                                                        | fake `readSupervisionSnapshot` (demo/empty/fail flags)                                                                                                                                                               |
| `src/app/admin/dashboard/{admin-dashboard.server.tsx,admin-dashboard.vm.tsx,admin-dashboard.view.tsx}` | fifth section: gap stat cards + `ResponsiveTable` counselor table                                                                                                                                                    |
| `src/constants/test-ids.ts`                                                                            | supervision section testids                                                                                                                                                                                          |
| `test/advising/admin-metrics-integration.test.ts`                                                      | **new** real-Postgres integration test (graceful skip, pattern of `test/advising/student-context-integration.test.ts`) — no metrics integration test exists yet; covers round-1 aggregates and the supervision reads |
| `tests/e2e/access-control.spec.ts`                                                                     | one assertion in the existing `admin dashboard` group: section renders for admin                                                                                                                                     |

Reference implementations (extend, do not reinvent): triad `src/app/(advising)/counselor/{page.tsx,counselor-dashboard.server.tsx,counselor-dashboard.vm.tsx,counselor-dashboard.view.tsx}` (stat cards, per-block failed/empty states, vm/view split); admin table/gate pattern `src/app/admin/users/page.tsx` + `src/app/admin/_components/users-table.view.tsx`; shared `src/app/_components/responsive-table.*`.

## Stage UI (mock)

Mock source: `test/fakes/admin-dashboard.ts` behind `UI_MOCK=1` / `UI_MOCK_EMPTY=1` / `UI_MOCK_FAIL=1` in `container.ts` — the **same page/use-case wiring as the real stage; only the port adapters are swapped** (mock → Prisma adapter + real `adminStats` is an adapter swap, not a rebuild). Types are real; no DB write, no action, no migration in this stage. View: five sections — stat cards (users per role, coverage `Progress`, cache counts, supervision gaps), failed-runs table (antd `Table`, 5 rows), counselor supervision table (`ResponsiveTable`, one row per counselor, sorted most students-without-plan first), honest empty («بدون داده», incl. zero counselors / zero students) and failed («خواندن ناموفق») states per block, all labels Persian, RTL, mobile-safe, `data-testid` on every interactive element from the registry.

**Human demo checkpoint:** `pnpm dev` + mock flags → explicit human approval before Stage Backend starts (roadmap gate «دموی انسان»).

## Stage Backend

Register `GetAdminDashboardUseCase(metrics, ragStats)` in `container.ts` (`advising.admin.dashboard` or top-level near `adminStats`), `CONTAINER_VERSION` bump. `PrismaAdminMetricsRepository`:

- `countUsersByRole()` → `prisma.user.groupBy({ by: ["role"], _count: { _all: true } })`
- `countStudentCoverage()` → total students + `prisma.studentExamResult.groupBy({ by: ["userId"] })` / `schoolGrade.groupBy` / `testRecord.groupBy` → count of groups
- `failedIngestionRuns(limit)` → `prisma.ingestionRun.count({ where: { status: "failed" } })` + `findMany({ where: { status: "failed" }, orderBy: { startedAt: "desc" }, take: 5, select: { id, status, error, startedAt, documentId } })`

**[amendment] supervision reads** (`readSupervisionSnapshot()` in `PrismaAdminMetricsRepository`; every `where` filters `role: "student"` — the round-1 non-student exclusion rule; `todayKey` boundary = current Iran day start, same semantics as S1):

- students per counselor (+ unassigned total) → `prisma.user.groupBy({ by: ["counselorId"], where: { role: "student" }, _count: { _all: true } })`; the `counselorId: null` group = «بدون مشاور»
- students with counselor but no plan → `prisma.user.groupBy({ by: ["counselorId"], where: { role: "student", studyPlan: null }, _count: { _all: true } })` (system-wide S5: no `StudyPlan` row, one-per-student `studentId @unique`, `schema.prisma:404`)
- per-counselor overdue-homework flag → `prisma.user.groupBy({ by: ["counselorId"], where: { role: "student", homework: { some: { completedAt: null, deadline: { lt: todayIranDayStart } } } }, _count: true })`; count > 0 → `hasOverdueHomework`
- counselor names → `prisma.user.findMany({ where: { role: "counselor" }, select: { id, fullName } })` (includes zero-student counselors); «مشاور بدون دانش‌آموز» = counselors absent from the student map

Use case joins the maps into rows and sorts: `studentsWithoutPlan desc, studentCount desc, fullName asc`. One query is issued per aggregate inside one `readSupervisionSnapshot()` call; the use case stays a pure join/sort.

**No schema change, no migration, no new env key.**

**[amendment] Honest cost statement (counselor table):** 4 bounded reads per page render — two `user.groupBy` over role-filtered users, one `user.groupBy` with a `homework: { some: … }` relation filter (join bounded to pending-past-due homework of assigned students; `deadline` is not indexed, so this filter scans the student's pending homework subset — acceptable at advising scale and reported here, not hidden), and one `user.findMany` over `role="counselor"` (result rows ≤ number of counselors). Result rows ≤ #counselors + #distinct counselor ids. **Zero** `GetStudentContextUseCase` calls (the 5.9 serial-context cost finding never enters this page).

## Contract

- `countUsersByRole(): Promise<Array<{ role: Role; count: number }>>`
- `countStudentCoverage(): Promise<{ students: number; withExams: number; withGrades: number; withTests: number }>`
- `failedIngestionRuns(limit: number): Promise<{ failedCount: number; recent: Array<{ id: string; status: string; error: string | null; startedAt: Date; documentId: string | null }> }>`
- `GetAdminDashboardOutput = { usersByRole; coverage; ingestion; rag: AdminStatsOutput }` — **[amendment]** + `supervision: AdminMetricsBlock<SupervisionSnapshot>`
- `readSupervisionSnapshot(): Promise<SupervisionSnapshot>` where `SupervisionSnapshot = { studentsWithoutCounselor: number; studentsWithoutPlan: number; counselorsWithoutStudents: number; counselors: Array<{ id: string; fullName: string; studentCount: number; studentsWithoutPlan: number; hasOverdueHomework: boolean }> }`
- Invariant (amendment): only `role === "student"` rows are counted in every supervision aggregate; a non-student row with a stale `counselorId` never appears.
- Invariant (amendment): the counselor table is sorted `studentsWithoutPlan desc, studentCount desc, fullName asc`; «بدون پلن» means exactly "no `StudyPlan` row for that student" (the S5 definition), never a per-student context read.
- Invariant: the page performs zero writes — no Server Action, no mutation call exists in `src/app/admin/dashboard/**`, for any role.
- Invariant: a student or counselor session never renders the page (redirect to `/profile`).
- Edge: empty DB → all-zero counts, honest empty states. — verify: `pnpm exec vitest run src/modules/advising/application/admin-dashboard.test.ts -t "empty"`
- Edge: one block's source fails → that block shows «خواندن ناموفق», others render. — verify: `pnpm exec vitest run src/modules/advising/application/admin-dashboard.test.ts -t "failed block"`
- Edge: student/counselor → `/admin/dashboard` → 30x to `/profile`. — verify: `pnpm exec playwright test tests/e2e/access-control.spec.ts -g "admin dashboard"`
- Edge: Chroma unavailable → `rag.chunks` reports 0 and `upstream` marks it `unavailable` (existing behavior, passthrough asserted in unit test).
- Edge (amendment): zero counselors or zero students → honest empty state, no fabricated rows. — verify: `pnpm exec vitest run src/modules/advising/application/admin-dashboard.test.ts -t "supervision empty"`
- review_level: **reviewed** — read-only page, existing gate, no auth/authz change, no schema/migration, no contract file (plan contract above is the review unit). The amendment adds read-only aggregates only; the level is unchanged.

## Acceptance Criteria

- [ ] AC-1 [ui]: With `UI_MOCK=1`, an admin sees all four sections (users per role, coverage bars, ingestion, RAG/cache) rendered from fakes; empty (`UI_MOCK_EMPTY=1`) and failed (`UI_MOCK_FAIL=1`) states render honestly. — verify: `manual: pnpm dev with the three mock flags, live each state for human approval`
- [ ] AC-2: A student or counselor session visiting `/admin/dashboard` is redirected to `/profile`; an admin session sees the page. — verify: `pnpm exec playwright test tests/e2e/access-control.spec.ts -g "admin dashboard"`
- [ ] AC-3: No mutation path exists for the dashboard. — verify: `bash -c 'ls src/app/admin/dashboard/*.actions.ts 2>/dev/null; grep -rn "use server" src/app/admin/dashboard/ 2>/dev/null; test $? -eq 1'`
- [ ] AC-4: The use case computes users-per-role and student coverage from the port, and passes `rag` stats through untouched. — verify: `pnpm exec vitest run src/modules/advising/application/admin-dashboard.test.ts -t "role and coverage"`
- [ ] AC-5: The use case reports failed ingestion count and the recent-5 list ordered by `startedAt desc`. — verify: `pnpm exec vitest run src/modules/advising/application/admin-dashboard.test.ts -t "failed ingestion"`
- [ ] AC-6: A single failing block leaves the other three blocks rendered. — verify: `pnpm exec vitest run src/modules/advising/application/admin-dashboard.test.ts -t "failed block"`
- [ ] AC-7: All metric aggregates are parallel (`Promise.all`), not serial per-row reads (prior-finding rule). — verify: `grep -n "Promise.all" src/modules/advising/application/admin-dashboard.ts`
- [ ] AC-8: The admin layout nav shows «داشبورد نظارتی» with a registry testid, filtered by `hasCapability`. — verify: `grep -n "NAV_DASHBOARD" src/app/admin/layout.tsx src/constants/test-ids.ts` (behavior covered by AC-2 e2e group)
- [ ] AC-9: Gates stay green end-to-end. — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`
- [ ] AC-10 [manual]: Human smoke on the real backend: seeded DB, admin opens `/admin/dashboard`, numbers match `GET /api/admin/stats` + a `psql` count sanity check; non-admin redirect re-checked live. — verify: `manual: admin login → /admin/dashboard → compare with /api/admin/stats output`
- [ ] AC-11 (amendment): The supervision block counts students without counselor, students with counselor but no plan, and counselors with zero assigned students, and never counts a non-student row with a stale `counselorId`. — verify: `pnpm exec vitest run src/modules/advising/application/admin-dashboard.test.ts -t "supervision gaps"`
- [ ] AC-12 (amendment): The counselor table has one row per counselor (own-student count, students-without-plan count, `hasOverdueHomework` boolean) sorted most students-without-plan first, and the use case contains no per-student context read. — verify: `pnpm exec vitest run src/modules/advising/application/admin-dashboard.test.ts -t "counselor table" && grep -c "GetStudentContextUseCase" src/modules/advising/application/admin-dashboard.ts | grep -qx 0`
- [ ] AC-13 (amendment): The supervision aggregates hold against real Postgres (integration test gracefully skips when the DB is unreachable). — verify: `pnpm exec vitest run test/advising/admin-metrics-integration.test.ts -t "supervision"`
- [ ] AC-14 (amendment): An admin sees the «پوشش نظارتی مشاوره» section render on `/admin/dashboard` (cards + counselor table). — verify: `pnpm exec playwright test tests/e2e/access-control.spec.ts -g "admin dashboard"`

## Tests

- Unit: `src/modules/advising/application/admin-dashboard.test.ts` — fakes for `AdminMetricsPort` + rag stats; cases: role/coverage aggregation, failed-run ordering, rag passthrough, empty DB, per-block failure, `Promise.all` present.
- e2e: `tests/e2e/access-control.spec.ts` new group `admin dashboard` — admin 200 + sections present; student → redirect; counselor → redirect. Full suite once under the Implementer (`pnpm test`).
- **[amendment]** Unit: supervision-gap counts + non-student exclusion, counselor-table join/sort/flag, empty state, 5th block failure isolation — same file `admin-dashboard.test.ts`.
- **[amendment]** Integration: `test/advising/admin-metrics-integration.test.ts` (new, pattern of `test/advising/student-context-integration.test.ts`: `prisma.$queryRaw` probe → graceful skip) — seeded counselor/student/plan/homework rows, asserts the supervision snapshot end-to-end through `PrismaAdminMetricsRepository`.
- **[amendment]** e2e: one extra assertion in the existing `admin dashboard` group that the supervision section renders for admin.

## Documentation impact

- `README.md`: add `/admin/dashboard` to the admin panel section + access matrix row (user:read → 200; student/counselor → redirect). No new env/config key.
- `docs/behaviors/admin-dashboard.md`: new behavior doc; `source_files` lists every file in the Files table (rule: list all created/modified files — prior review found omissions here). **[amendment]** describe the supervision block's definition of «بدون پلن»/«بدون مشاور» and the non-student exclusion.
- `README.md` **[amendment]**: admin section lists the supervision metrics line — «شمارش دانش‌آموزان بدون مشاور/بدون پلن و جدول مشاوران (فقط خواندنی، aggregate سطح سیستم)».
- `docs/plan/phases.md`: add `### فاز ۵.۱۰ — داشبورد ادمین` row (same format as the ۵.۹ row at line 250), written after the feature lands.
- CHANGELOG: drafted only after final approval (not written now). Entry draft: «داشبورد نظارتی `/admin/dashboard` با آمار نقش‌ها، پوشش کارنامه/نمره، وضعیت ingestion و کش — فقط خواندنی».

## Open Questions

1. ~~Operator visibility~~ — **resolved by the smoke-gate reply (amendment)**: the supervision section is deliberately visible to admin **and** operator via the existing `user:read` gate; no new capability.
2. Chart: still none, per open decision (a) — no `echarts` approval exists. If the human later wants a chart, it is an add-on to this page, nothing here depends on it.
3. Auto-refresh (5.9-style timer): deferred; confirm if wanted for v1.
4. From the same human reply: the dashboard only _surfaces_ the gaps («تا فکری به حالشان کنم») — any reassignment/remediation action stays out of scope (roadmap: no admin mutations). Confirm the human accepts counter-only for now.
