# Plan: table-list filters (label above, field below)

Feature: every table-list page gets quick-access filters, rendered as a label
above the field — vertical-form rhythm (`label → control`, `space-y-1.5`).
review_level: `reviewed` — port/use-case signatures gain **optional read args**
(additive, no auth/migration/dependency change; human may bump to `full` at gate).
Test command: `pnpm test` (vitest) · e2e: `E2E_ENABLED=true pnpm exec playwright test`.
TEST_CMD = `pnpm test`.

## Prior findings

`.opencode/reviews/admin-panel-catalog.md`, `.opencode/reviews/counselor-roster-separation.md`.
Rules carried into this plan as constraints:

- Roster partition invariant (`counselor-roster-separation.md` round-1): `myStudents`
  (`counselorId === actor.id`) and `unassigned` (`counselorId === null`) must stay
  server-partitioned; a `q` filter applies **within each scope**, never mixes them,
  and never feeds foreign students into the assign pool.
- `admin-panel-catalog.md` LOW: users-table filters are bare controlled controls
  outside a label wrapper — the shared TableFilter closes this.
- Catalog pagination tests exist (`catalog-admin.test.ts:130-160` page/pageSize
  rails) — extend, don't duplicate.
- No migration: reads only; catalog/roster tables are bounded (seeded reference
  data, per-counselor roster). If review finds a slow `contains` query, that is an
  open question back to the human, not a planned migration.

## Verified facts (grep-checked)

- Shared table: `src/app/_components/responsive-table.{tsx,vm,view}` — all 15
  surfaces render through it.
- Existing label-above-field implementations to unify: `admin/_components/users-table.view.tsx`
  (`FILTER_*` testids, URL-param push), `admin/dashboard/_components/supervision-table.view.tsx:71-97`
  (`space-y-1.5` blocks), `(advising)/counselor/counselor-dashboard.view.tsx:218-249`
  (+ `filterRows` in `.vm`).
- House filter-query pattern: `AdminUserListQuery extends PageQuery { counselorId?; role?; q? }`
  (`src/modules/advising/domain/ports.ts:235`).
- Escalation trigger confirmed: `CounselorRosterUseCase.execute({actor, myPage, unassignedPage})`
  → `users.listStudentsPaged(scope, counselorId, page, …)` — no filter arg
  (`application/groups.ts:92-121`). Catalog use cases (`ManageLabelCatalogUseCase`,
  `ManageSubjectsUseCase`, `ManageBooksUseCase`, `ManageChaptersUseCase`) list with
  `page/pageSize` only. Catalog entities each have one human-readable text column
  (`label` / `title`) plus `active`; Chapter has `title` (schema.prisma:263-443).
- `HomeworkFilter = "all" | "pending" | "done"` exists (`domain/models.ts:415`).
- `TEST_IDS` registry: `src/constants/test-ids.ts` (existing filter testids must not change).

## Scope decisions

- **Include**: shared `TableFilter` + restyle of the 3 pages that already filter;
  new client filters on `/exams`, `/grades`, `/admin/knowledge`, `/schedule`;
  URL-param filters on `/homework`, `/counselor/requests`; server `q`/`active`
  args for the roster and the 7 catalog pages.
- **Deferred** (`[~]`, low value, bounded child lists): `/admin/catalog/exams`
  occurrences and the 3 tables under `/counselor/students/[id]`.
- **Skip**: `/admin/dashboard` ingestion recent-5 (bounded recent list, no filter).

## Contract

### Shared component

`src/app/_components/table-filter.tsx` — presentational, no hooks, no `"use client"`
(usable from RSC views and client views; the *controls* are passed in, parents own
value/onChange):

```ts
export interface TableFilterItem {
  key: string;
  label: string;          // Persian
  control: ReactNode;     // controlled antd Select/Input owned by the parent
  id?: string;            // when set, <label htmlFor={id}>
}
export function TableFilter(props: {
  items: TableFilterItem[];
  extra?: ReactNode;      // e.g. «پاک‌کردن» button
  testId?: string;        // wrapper data-testid
}): ReactNode;
```

Markup: wrapper `<div className="mb-6 flex flex-wrap items-end gap-3">`; each item
`<div className="space-y-1.5"><label className="text-sm font-medium">{label}</label>{control}</div>`.
**Invariant:** TableFilter renders no `<form>`, no `onFinish`, no submit button —
it is a labeled control row, never a second submit path (mr-dan-form-design hard
rule: one submit bridge per form).
Rejected alternative: antd `Form layout="vertical"` wrapper — needs a `<form>`
element or `component={false}` gymnastics for zero benefit; the three existing
implementations already prove the div pattern.

Edge cases: `items: []` → wrapper renders `null` (no empty strip). `extra` omitted →
no trailing slot. A cleared `Select` (`allowClear` → `undefined`) means "no filter"
on both client and URL paths.

### Server filter args (additive, optional-only)

```ts
// domain/ports.ts — alongside AdminUserListQuery
export interface CatalogListQuery extends PageQuery {
  q?: string;        // trimmed; empty → undefined
  active?: boolean;  // undefined = all
}
// UserRepositoryPort.listStudentsPaged gains an optional trailing arg:
listStudentsPaged(scope, counselorId, page, pageSize?, q?: string): Promise<Page<StudentSummary>>;
```

- `CounselorRosterUseCase.execute` gains `q?: string` (trimmed, empty → undefined),
  forwarded to **both** `listStudentsPaged` calls (mine and unassigned) — the
  partition invariant above is untouched.
- Catalog use cases: `list(input?: { page?, pageSize?, q?, active? })` forwards a
  `CatalogListQuery` to each port method (all `listFields/listGrades/listNeeds/
  listExams/listSubjects/listBooks/listChapters` signatures widen from `PageQuery`
  to `CatalogListQuery`). `q` matches the entity's text column (`label`, Book
  `title`, Chapter `title`) case-insensitively; `active` filters the `active` flag.
  Count query applies the same WHERE — slice and total never disagree
  (mirrors `AdminUserListQuery` doc comment).
- Invariant: an absent/empty `q` and absent `active` must return exactly today's
  results — the filters are purely additive.
- Edge: `q` with no match → empty `items`, `total: 0`, honest `<Empty>` (existing
  empty state). `q` with Persian/Arabic text passes through unnormalized (same as
  admin-users `q` today). Concurrent edits during paging: unchanged behavior.
- URL param names: `q` (roster, catalog pages), `active` (`all|active|inactive`
  tri-state string → boolean|undefined at the page boundary), `filter`
  (`/homework`, existing `HomeworkFilter`), `status` (`/counselor/requests`).
  Pages parse with existing helpers; unknown values fall back to "all".
- review_level: `reviewed`

## Files

| Batch | Files |
|---|---|
| 1 shared + restyle | `src/app/_components/table-filter.tsx` (new) · `src/constants/test-ids.ts` (add `TABLE_FILTER(page, field)` helper + new keys; keep existing keys byte-identical) · `src/app/admin/_components/users-table.view.tsx` · `src/app/admin/dashboard/_components/supervision-table.view.tsx` (+ `.vm` prop pass-through if needed) · `src/app/(advising)/counselor/counselor-dashboard.view.tsx` |
| 2 client filters | `(advising)/exams/exams.vm.tsx` + `.view.tsx` (status, title) · `(advising)/grades/grades.vm.tsx` + `.view.tsx` (subject, status) · `admin/knowledge/knowledge.vm.tsx` + `.view.tsx` (file type, filename) · `(advising)/schedule/schedule.vm.tsx` + `.view.tsx` (subject, day) — filtering via `useMemo` in the `.vm`, exact names live where the triad already sits |
| 3 URL-param filters | `(advising)/homework/page.tsx` (pass existing `filter` arg through) + `homework.view`/`.vm` control · `(advising)/counselor/requests/page.tsx` + view control (existing status arg) |
| 4 roster q | `src/modules/advising/domain/ports.ts` · `application/groups.ts` · `infrastructure/prisma-user-repository.ts` · `test/fakes/advising.ts` · unit test |
| 5 catalog q/active | `domain/ports.ts` (`CatalogListQuery`, widened signatures) · `application/catalog-admin.ts` (4 classes) · `infrastructure/prisma-catalog-repository.ts` (WHERE in list + count) · `test/fakes/*` · `application/catalog-admin.test.ts` extension · admin catalog pages read `q`/`active` from `searchParams` |
| 6 docs | `README.md` · `docs/behaviors/table-filters.md` (new) · `tests/e2e/table-filters.spec.ts` (new, E2E-gated) |

Route handlers and `route.ts` files are untouched (no new endpoints; pages call
use cases directly as today). No new dependency. No migration. No change to
`prisma/schema.prisma`.

## Test cases

- `application/groups.test.ts` (or new `-filter` file): roster `q` narrows both
  sections against the fake, empty `q`/undefined returns unchanged page, foreign
  students still never appear.
- `application/catalog-admin.test.ts`: `q` narrows each entity list; `active`
  tri-state; empty args → identical result; slice/total agreement with filter.
- Prisma adapter integration (graceful skip pattern): `contains` WHERE on label/title + `active`.
- `tests/e2e/table-filters.spec.ts`: users restyle (existing testids still found),
  client pages filter rows, homework/requests URL params, roster q, catalog q.
- `test/architecture.test.ts` stays green (no new layer crossings).

## Manual Smoke Test Scenario

1. `pnpm dev`, sign in as counselor → `/counselor/students`; type a student name
   fragment into the «جستجو» filter → both «دانش‌آموزان من» and unassigned lists
   narrow; clear it → full lists return, no duplicated or foreign student.
2. Sign in as admin → `/admin/catalog/subjects`; set «وضعیت» = غیرفعال and type a
   label fragment → table + total reflect the filtered slice.
- verify: `manual: both narrowing runs above show label-above-field controls, Persian labels, RTL, empty state on no match`

## Acceptance Criteria

- [ ] AC-1 [ui]: When `/admin/users`, supervision table, and counselor dashboard render, their filters are label-above-field via the shared `TableFilter` and every pre-existing filter `data-testid` still resolves. — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts -g "shared filter restyle"`
- [ ] AC-2 [ui]: When the user types in the `/exams` title filter or picks a status, rows narrow client-side with no network request. — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts -g "exams filter"`
- [ ] AC-3 [ui]: When `/grades`, `/schedule`, `/admin/knowledge` filters change, rows narrow client-side and cleared filters restore the full list. — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts -g "client filters"`
- [ ] AC-4 [ui]: When `/homework` status filter is set, the URL carries `filter=pending|done` and the server-paged table returns only that scope. — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts -g "homework filter"`
- [ ] AC-5 [ui]: When `/counselor/requests` status filter is set, the URL carries `status=…` and the table reflects it. — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts -g "requests filter"`
- [ ] AC-6 [backend]: When `CounselorRosterUseCase` gets `q`, both roster sections contain only students whose name/username matches, the partition stays server-side, and `q: undefined` returns today's exact result. — verify: `pnpm test groups`
- [ ] AC-7 [backend]: When a catalog list use case gets `q`/`active`, the prisma adapter applies `contains` on the text column and the `active` flag to both slice and count; absent args return today's exact result. — verify: `pnpm test catalog-admin`
- [ ] AC-8 [ui]: When the roster/catalog `q` or `active` filters run, results match the server response (no client re-filtering of server-paged tables). — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts -g "server filters"`
- [ ] AC-9: While any table-filter change is in the tree, the architecture test passes (triad, layer borders, ≤40-line pages). — verify: `pnpm test architecture`
- [ ] AC-10 [manual]: On `pnpm dev`, the two smoke runs in `Manual Smoke Test Scenario` show Persian labels, RTL layout, and an honest empty state when a filter matches nothing. — verify: `manual: run the two steps in Manual Smoke Test Scenario`
- [ ] AC-11: When the feature lands, README documents the per-table filters and `docs/behaviors/table-filters.md` exists with current `source_files`. — verify: `node .opencode/scripts/mro-doctor.mjs --docs`

Deferred:
- [~] AC-12: Filters on `/admin/catalog/exams` child tables and the 3 `/counselor/students/[id]` child tables. — reason: bounded parent-scoped child lists, low quick-access value; revisit if the human asks.

## UI-first gate

Batch 1–3 are UI/read-only and land first; batches 4–5 (port + adapter) start only
after the human approves the screenshots/demo (`pnpm dev`, per-page filter look).
No DB migration is planned in any batch; the server batches extend query args
through existing ports only.

## Documentation impact

- `README.md`: new short subsection under the existing panel/usage area — «فیلترهای
  جدول‌ها»: which page filter fields exist (client vs URL-param vs server), how to
  clear them. No new config/env key.
- `docs/behaviors/table-filters.md` (new, `mro-behavior-docs`): observable contract
  — which fields filter which table; `source_files`: the files in batches 1–5.
- `CHANGELOG.md` (after final approval, not now): «فیلتر دسترسی سریع برای همهٔ
  جدول‌ها (برچسب بالا، فیلد زیر)؛ فیلتر سرور برای فهرست دانش‌آموزان مشاور و ۷ صفحهٔ
  کاتالوگ».

## Open questions

1. Case-insensitivity operator for Prisma 7 `contains` (`mode: "insensitive"`) —
   confirm against the pinned Prisma version at implementation time (docs check, not a redesign).
2. No index planned for `contains` scans (catalog rows are seeded/bounded, roster is
   counselor-scoped). If a reviewer measures a slow query, escalate — do not silently add a migration.
