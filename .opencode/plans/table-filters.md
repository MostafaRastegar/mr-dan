# Plan: table-list filters (rev 2 — label invariant + DB-side filtering only)

Feature: every table-list page gets quick-access filters. **Rev 2 corrections from
the human (2026-12-04):** (1) the label must ALWAYS be block-stacked above its
field, never beside; (2) no client-side filtering anywhere — every filter goes
URL param → use case → real DB filtering. Approved plan hash
`ed8d719175aef43fb77b857b8e530d1dc67e7739`; batches 1–3 of rev 1 are in the
working tree (base commit `a21c83e` predates them), all gates green (625/625).
review_level: `reviewed` — additive optional filter args on internal read
use cases/ports; no auth/migration/dependency change.
Test command: `pnpm test` (vitest) · e2e: `E2E_ENABLED=true pnpm exec playwright test`.
TEST_CMD = `pnpm test`.

## Prior findings

`.opencode/reviews/admin-panel-catalog.md`, `.opencode/reviews/counselor-roster-separation.md`.
Constraints carried over from rev 1 (unchanged): roster partition invariant
(`q` applies within `mine`/`unassigned` scopes, never mixes them); catalog
pagination tests extended, not duplicated; no migration — a missing column means
the filter is dropped/deferred with a reason, not a schema change.

## Reconciliation of already-landed batches 1–3

- **Survives:** shared `src/app/_components/table-filter.tsx`, `TEST_IDS.TABLE_FILTER`
  registry additions, restyled filter rows on `/admin/users`, supervision table,
  counselor dashboard; URL-param mechanics on `/homework` and `/counselor/requests`
  (already the house pattern — `AdminUserListQuery`: page reads searchParams →
  use case input → adapter WHERE).
- **Reworked (this revision):** the client-side `useMemo` filtering in the
  `/exams`, `/grades`, `/admin/knowledge`, `/schedule` vms is REMOVED. Their
  filters become URL-param → use case → DB WHERE (batches S2–S5). Until each
  server batch lands, that page's filters are temporarily inert (control reads
  the URL param, server ignores it) — never client-filtered.
- Do NOT tick rev-1 acceptance criteria as done: AC-2/AC-3 are rewritten below
  to verify server filtering.

## Contract

### Label invariant (rev 2, requirement 1)

**Invariant: every filter label is rendered block-stacked ABOVE its control
(`space-y-1.5`: label block, then control block). A label beside its control is
a defect.**

- `TableFilter` items: `<div className="space-y-1.5"><label …>{label}</label>{control}</div>`
  — the internal stack is per-item and must survive any wrapper change.
- Wrapper audit: the current wrapper `<div className="mb-6 flex flex-wrap items-end gap-3">`
  aligns item *columns* by their control edge (`items-end`); it must never be
  changed to an inline label layout. If the parallel label-placement diagnosis
  (result arrives as a follow-up) flags the wrapper as reading beside-placement
  on narrow rows, the fix is confined to the wrapper (e.g. `items-start` or a
  `grid` of fixed columns) — the per-item `space-y-1.5` stack stays untouched.
- `extra` slot: renders after the last item, aligned to the control edge; it
  carries no label, so beside-placement there is allowed (it is an action, not
  a filter field).
- Batch F below migrates every reported label-beside-control instance to
  `TableFilter` items (or, for one-off spots, the same `space-y-1.5` block stack).

### One filtering mechanism (rev 2, requirement 2)

**Invariant: filter state lives in the URL (`searchParams`); the page passes it
into the read use case; the prisma adapter applies the WHERE. No `useMemo`
row-filtering in any `.vm`, no client re-filtering of any table.**

House pattern: `AdminUserListQuery extends PageQuery { counselorId?; role?; q? }`
(`src/modules/advising/domain/ports.ts:235`).

Additive optional args; empty/absent args must return exactly today's results.

- `q` semantics: case-insensitive `contains` on the entity's text column.
- `q` trimmed; empty string → `undefined` → no WHERE.
- Count/slice agreement: the same WHERE applies to the total, not just items.
- Ownership/capability checks in the use cases are untouched; filters never
  widen what a student/counselor can read.

### Verified read paths (grep-checked, rev 2)

| Page | Use case (file) | Port method | Load shape |
|---|---|---|---|
| `/exams` | `ListExamResultsUseCase.execute({actor})` (`application/exam-entry.ts:125`) | `ExamEntryRepositoryPort.listResults(studentId)` (`ports.ts:442`) | fully-loaded `ExamResultSummary[]` — no pagination needed; filter in the DB query |
| `/grades` | `GetSchoolGradesUseCase.execute({actor})` (`application/school-grade.ts:22`) | `SchoolGradeRepositoryPort.getForStudent(studentId)` (`ports.ts:548`) | fully-loaded `{goalType, rows}` — filter rows in the DB query |
| `/admin/knowledge` | `ListDocumentsUseCase.execute()` (`src/modules/rag/application/list-documents.ts:12`) | `rag DocumentRepositoryPort.list()` (`src/modules/rag/domain/ports.ts:27`) | fully-loaded `DocumentRecord[]` — filter in the DB query |
| `/schedule` (week table) | `GetStudentStudyPlanUseCase.execute({actor, studentId, weekKey})` (`application/study-plan.ts:80`) | `StudyPlanRepositoryPort.findForStudent(studentId)` → plan.entries; rows composed in the use case | fully-loaded — entries filtered via a dedicated DB query (see S3) |

### Per-filter column map

| Page | Filter | DB column | Semantics |
|---|---|---|---|
| `/exams` | title q | `Exam.label` (join in `listResults`) | contains |
| `/exams` | وضعیت | derived: `subjectCount` = child `StudentExamSubjectResult` rows | دارای دروس = rows exist; فقط تراز = none — **OPEN Q1** |
| `/grades` | subject | `SchoolGrade.subject` | equality |
| `/grades` | وضعیت | derived: قبول = `score*2 >= maxScore`, مردود otherwise | **OPEN Q1** |
| `/admin/knowledge` | file type | `Document.fileType` | equality |
| `/admin/knowledge` | filename q | `Document.originalFilename` (fallback `filename`) | contains |
| `/schedule` | subject | plan-entry `subject` | equality |
| `/schedule` | day | plan-entry day-of-week | equality (int, validated) |
| `/homework` | `filter` | existing `HomeworkFilter` arg (`models.ts:415`) | unchanged |
| `/counselor/requests` | `status` | existing use-case arg | unchanged |
| roster | q | `User.fullName`/`username` contains, both scopes | rev-1 batch 4 unchanged |
| catalog ×7 | q + active | `label`/`Book.title`/`Chapter.title` + `active` | rev-1 batch 5 unchanged |

## Batches (re-batched)

- **F — fix/label + de-client-filter (first, UI-only):** strip all `useMemo`
  client filtering from the four vms (exams/grades/knowledge/schedule) and their
  view wiring; wire each control to update the URL param only (house push
  pattern from `users-table.vm`). Apply the label invariant: audit every
  `TableFilter` usage + any instance the parallel diagnosis reports; fix
  beside-placement by migrating to `TableFilter` items; wrapper change only if
  the diagnosis implicates it. No data-flow change yet (filters inert server-side
  until S2–S5). — verify: `pnpm test architecture` (green) + e2e restyle spec still green.
- **S1 — `/admin/knowledge` (rag module):** `ListDocumentsUseCase.execute({fileType?, q?})`;
  `DocumentRepositoryPort.list(query?: { fileType?: string; q?: string })`;
  prisma adapter WHERE `fileType` equality + `OR(filename, originalFilename) contains`;
  update rag fake + unit test. Page passes `type`/`q` searchParams.
- **S2 — `/schedule`:** `GetStudentStudyPlanUseCase` input gains
  `subjectFilter?: string; dayFilter?: number`; new port method
  `StudyPlanRepositoryPort.listEntries(studentId, { subject?, dayOfWeek? })` —
  a DB-filtered entries read used ONLY for the table rows. **Invariant:** header
  targets (`plan.testsTarget`, Σ-entries `studyMinutesTarget`) and `hasAnyRows`
  semantics stay computed from the FULL entry set — the filtered slice never
  feeds totals (same rule as the stored-header pitfall in `mro-data-model`).
  Adapter implements `listEntries` with WHERE; fake + unit test.
- **S3 — `/exams`:** title filter unambiguous → `ListExamResultsUseCase.execute({actor, q?})`
  → `listResults(studentId, q?)` WHERE `Exam.label contains`. Status filter lands
  only after **Q1** is ratified (derived `subjectCount` via child-row
  relation filter in the same query) or is dropped with a reason.
- **S4 — `/grades`:** subject filter → `GetSchoolGradesUseCase.execute({actor, subject?})`
  → `getForStudent(studentId, subject?)` WHERE `subject` equality. Status filter
  lands only after **Q1** (derived `score*2 >= maxScore` predicate) or is dropped.
  `goalType` and the subject/term option lists are never filtered.
- **S5 — roster q:** rev-1 batch 4 unchanged (`CounselorRosterUseCase` `q?: string`
  → `listStudentsPaged(scope, counselorId, page, pageSize?, q?)`, both scopes,
  partition untouched).
- **S6 — catalog q/active:** rev-1 batch 5 unchanged (`CatalogListQuery extends
  PageQuery { q?; active? }`, widened `listFields/listGrades/listNeeds/listExams/
  listSubjects/listBooks/listChapters`, WHERE on label/title + `active`, slice+count).
- **D — docs:** README «فیلترهای جدول‌ها» section (now: every filter is a URL
  param, DB-filtered) + `docs/behaviors/table-filters.md` + e2e spec
  `tests/e2e/table-filters.spec.ts` covering URL-param presence + filtered
  results for all surfaces.

Route handlers stay thin; no logic in `route.ts`; no new dependency;
`prisma/schema.prisma` untouched.

## Files

| Batch | Files |
|---|---|
| F | `src/app/_components/table-filter.tsx` (wrapper only if implicated) · the 4 vms/views (`exams`, `grades`, `admin/knowledge`, `schedule` week view) — remove `useMemo` filtering, URL-param wiring · any file the diagnosis reports |
| S1 | `src/modules/rag/application/list-documents.ts` (+ test) · `src/modules/rag/domain/ports.ts` · `src/modules/rag/infrastructure/*` · `test/fakes/*` (rag) · `src/app/admin/knowledge/page.tsx` |
| S2 | `src/modules/advising/application/study-plan.ts` (+ test) · `src/modules/advising/domain/ports.ts` · `infrastructure/prisma-study-plan-repository.ts` · `test/fakes/advising.ts` · `src/app/(advising)/schedule/page.tsx` + week vm/view |
| S3 | `src/modules/advising/application/exam-entry.ts` (+ test) · `domain/ports.ts` · prisma exam-entry adapter · `test/fakes/*` · `src/app/(advising)/exams/page.tsx` |
| S4 | `src/modules/advising/application/school-grade.ts` (+ test) · `domain/ports.ts` · prisma school-grade adapter · `test/fakes/*` · `src/app/(advising)/grades/page.tsx` |
| S5 | `application/groups.ts` · `domain/ports.ts` · `infrastructure/prisma-user-repository.ts` · `test/fakes/advising.ts` · roster pages |
| S6 | `application/catalog-admin.ts` (4 classes) · `domain/ports.ts` · prisma catalog adapter · `test/fakes/*` · admin catalog pages |
| D | `README.md` · `docs/behaviors/table-filters.md` · `tests/e2e/table-filters.spec.ts` |

## Test cases

- Unit per batch: use case passes filter args to the port; fake applies the
  filter; absent args return unchanged results; forbidden-scope rows never appear.
- Integration (graceful skip): prisma `contains`/equality WHERE for each adapter.
- E2e: URL param visible after changing a filter; back/refresh keeps it; table
  reflects server-filtered rows; clearing restores full list.
- `test/architecture.test.ts` stays green.

## Manual Smoke Test Scenario

1. `pnpm dev`, student → `/schedule`; pick a subject in the «درس» filter → URL
   gains `subject=…`, table narrows, header targets unchanged; refresh → filter
   persists from the URL.
2. Admin → `/admin/knowledge`; type a filename fragment → URL `q=…`, list and
   total reflect the DB-filtered slice; set «نوع فایل» → combined filter holds.
- verify: `manual: both runs show label-above-field controls, URL param persistence, DB-filtered totals, honest empty state`

## Acceptance Criteria

- [ ] AC-1 [ui]: When any table filter is rendered, its label sits block-stacked above its control (`space-y-1.5`); every instance reported by the label-placement diagnosis is migrated to the `TableFilter` invariant. — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts -g "label above field"`
- [ ] AC-2 [server]: When `/admin/knowledge` filters change, the URL carries `type`/`q`, `ListDocumentsUseCase` receives them, and the adapter's WHERE narrows the list and its total; absent args return today's exact result. — verify: `pnpm test src/modules/rag/application/list-documents.test.ts`
- [ ] AC-3 [server]: When the `/schedule` subject/day filter is set, the URL carries it, `listEntries` applies the DB WHERE for the table rows, and header targets remain computed from the FULL entry set. — verify: `pnpm test src/modules/advising/application/study-plan.test.ts` (or the file the implementer creates in S2; file-level, no name filter — the filter-arg cases are described in this AC)
- [ ] AC-4 [server]: When `/exams` title filter is set, the URL carries `q` and `listResults(studentId, q)` filters by `Exam.label contains` in the DB. — verify: `pnpm test src/modules/advising/application/exam-entry.test.ts` (file-level; the `q` filter case is described in this AC)
- [ ] AC-5 [server]: When `/grades` subject filter is set, the URL carries `subject` and `getForStudent(studentId, subject)` filters by equality in the DB. — verify: `pnpm test src/modules/advising/application/school-grade.test.ts` (file-level; the `subject` filter case is described in this AC)
- [ ] AC-6 [ui]: While no filter arg has landed for a page, its filter control updates the URL and the table is not client-filtered (no `useMemo` row filtering remains in any vm). — verify: `! grep -rn "filterRows\|useMemo" src/app/(advising)/exams src/app/(advising)/grades src/app/admin/knowledge src/app/(advising)/schedule --include="*.vm.tsx"` (exit 0 = clean) — plus e2e `-g "url param only"`
- [ ] AC-7 [backend]: When `CounselorRosterUseCase` gets `q`, both roster sections match name/username, the partition stays server-side, and `q: undefined` returns today's exact result. — verify: `pnpm test groups`
- [ ] AC-8 [backend]: When a catalog list use case gets `q`/`active`, the adapter applies `contains` on the text column and the `active` flag to both slice and count; absent args return today's exact result. — verify: `pnpm test catalog-admin`
- [ ] AC-9 [ui]: When a filter is set on any surface, refreshing keeps the URL param and the same filtered result; clearing the control clears the param. — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts -g "url persistence"`
- [ ] AC-10: While any table-filter change is in the tree, the architecture test passes (triad, layer borders, ≤40-line pages). — verify: `pnpm test architecture`
- [ ] AC-11 [manual]: The two smoke runs in `Manual Smoke Test Scenario` show Persian labels above fields, RTL, URL-param persistence, and an honest empty state. — verify: `manual: run the two steps in Manual Smoke Test Scenario`
- [ ] AC-12: When the feature lands, README documents the per-table filters (URL-param + DB-filtered) and `docs/behaviors/table-filters.md` exists with current `source_files`. — verify: `node .opencode/scripts/mro-doctor.mjs --docs`

Dependency notes: AC-4 status filter and AC-5 status filter are **blocked on Q1**;
if Q1 is rejected, those two filter fields are dropped (reason recorded here),
never implemented client-side.

Deferred (unchanged from rev 1):
- [~] Filters on `/admin/catalog/exams` child tables and the 3 `/counselor/students/[id]` child tables. — reason: bounded parent-scoped child lists, low quick-access value; revisit if the human asks.

## UI-first gate

Batch F is UI-only and lands first. S1–S6 change data flow through existing
ports and follow the standard feature workflow (use case → port → adapter →
fake → tests → page wiring); each is verified by its unit test before the page
wiring. No migration in any batch. Human demo after F and after each server
batch group (S1–S2, S3–S4, S5–S6) is optional per the orchestrator's gate; the
mandatory human gate is AC-11.

## Documentation impact

- `README.md`: «فیلترهای جدول‌ها» subsection — every filter is a URL param applied
  server-side (DB WHERE); list per page; no client filtering; no new config/env key.
- `docs/behaviors/table-filters.md` (new, `mro-behavior-docs`): observable
  contract — label-above-field invariant, URL params, per-table fields,
  client-vs-server split is "server everywhere"; `source_files`: batch F + S1–S6 files.
- `CHANGELOG.md` (after final approval): «فیلترهای جدول‌ها: همه فیلترها با query
  param و فیلتر واقعی در دیتابیس؛ برچسب همیشه بالای فیلد».

## Open questions

1. **Q1 (blocks AC-4 status + AC-5 status):** derived status semantics seen by
   the human in rev-1 batch 2 — exams «دارای دروس/فقط تراز» = presence of child
   `StudentExamSubjectResult` rows; grades «قبول/مردود» = `score*2 >= maxScore`.
   Both are DB-expressable without a migration. Human ratifies the derived rule
   or the filter is dropped with a reason.
2. Case-insensitivity operator for Prisma 7 `contains` (`mode: "insensitive"`) —
   confirm against the pinned version at implementation time.
3. No index planned for `contains` scans (bounded seed data, counselor-scoped
   roster). If review measures a slow query, escalate — do not silently add a migration.
4. Label-placement diagnosis result (parallel, arrives as follow-up): its report
   feeds batch F's fix list; if it implicates the `TableFilter` wrapper, the fix
   is wrapper-confined (see Contract).
