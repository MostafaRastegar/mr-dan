# Review: table-filters

Round: 1 | Diff scope: `git diff a21c83e` + untracked (`src/app/_components/table-filter.tsx`, `docs/behaviors/table-filters.md`, `src/modules/rag/application/list-documents.test.ts`, `test/fakes/rag-documents.ts`, `tests/e2e/table-filters.spec.ts`); plans/ and .agents/ ignored

Skills loaded: `mro-code-review-checklist`, `mr-dan-architecture`, `mr-dan-persistence`, `mr-dan-frontend`

## Verdict

FAIL

Two-gate check performed first: `approvals.manual_smoke` is `null`
(`.opencode/plans/table-filters.orchestrator.json:167`), `review_level` is
`reviewed` (not `minimal`), and the diff touches backend logic → **CRITICAL
"Manual smoke test not approved"; per the two-gate rule the sign-off stops
here.** The plan contains no "Stage UI (mock)" stage (no `Stage` heading in
`.opencode/plans/table-filters.md`), so `approvals.ui = null` is not a gate
violation for this plan. Findings collected before the gate stop are recorded
below so round 2 is actionable; nothing here clears the gate.

Gate commands recorded in the orchestrator (all exit 0, not re-run):
typecheck, oxlint, architecture (16/16), full suite (655/655), the five
per-AC unit-test commands, and
`E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts`
(6 passed).

## Checklist

| #   | Item                      | Verdict | Evidence                                                                                                                             |
| --- | ------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Correctness               | FAIL    | AC-6 as written fails: `src/app/(advising)/counselor/counselor-dashboard.vm.tsx:90-98` still does `useMemo` + `filterRows` row filtering in a vm |
| 2   | Acceptance evidence       | FAIL    | All 12 ACs unticked; AC-1/AC-9 named verify commands (`-g "label above field"`, `-g "url persistence"`) match zero test titles; AC-9 clear/reload behavior untested; `.opencode/reviews/table-filters.tests.log` missing |
| 3   | Security                  | PASS    | Every new WHERE keeps `studentId`/`counselorId`/`role` scope (`prisma-user-repository.ts:331-344`, `prisma-exam-entry-repository.ts:62-67`, `prisma-school-grade-repository.ts:31`, `prisma-study-plan-repository.ts:132`); `q` is parameterized via Prisma `contains`; roster partition tested (`groups.test.ts` "never surfaces another counselor's student") |
| 4   | Type safety               | PASS    | typecheck exit 0; no `any`/casts added; `mode: "insensitive" as const` typed against generated Postgres client |
| 5   | Test coverage             | PASS    | Core filter logic unit-tested per AC (list-documents, study-plan, exam-entry, school-grade, groups, catalog-admin, exam-admin/terms); e2e covers 6 surfaces; gaps logged as MEDIUM/LOW below |
| 6   | Project rules (AGENTS.md) | PASS    | No schema/migration/dependency change; route `/api/documents/route.ts` thin (~22 lines); domain keeps zero external imports; testid registry additive only (`test-ids.ts` +2); architecture 16/16 |
| 7   | Documentation (README)    | FAIL    | README §«فیلترهای جدول‌ها» names the `/exams` param `title` but the page reads `q` (`src/app/(advising)/exams/page.tsx:12`); universal claim "هیچ فیلتر سمت کلاینت وجود ندارد" is false (dashboard vm client-filters) |
| 8   | Behavior doc freshness    | FAIL    | Date OK (`last_verified: 2026-12-04`), but `source_files` (line 3) omits ~11 touched files incl. homework ×3, `requests.view.tsx`, `users-table.view.tsx`, `supervision-table.view.tsx`, `counselor-dashboard.view.tsx`, `budget-day.vm.tsx`, `study-profile-form.view.tsx`, `budget-rows-editor.view.tsx`, `exam-admin.test.ts`, `counselor-dashboard.test.ts`, `test/fakes/advising-reads.ts`, `test/fakes/counselor-dashboard.ts` — while the doc claims homework/requests behavior (line 24) |
| 9   | Skills applied            | PASS    | frontend skill label invariant (`space-y-1.5`, label above control) implemented in `table-filter.tsx:25`; persistence port/adapter pattern respected; architecture layer map respected |
| 10   | Do NOT check (lint/type/test pass-fail) | N/A | Owned by oxlint/tsc/vitest; only used as recorded evidence |

## Acceptance evidence

| Criterion | Verify command | Evidence present? | Verdict |
| --------- | -------------- | ----------------- | ------- |
| AC-1 label above field | `e2e -g "label above field"` | No test title contains that phrase (full spec run exit 0, 6 passed; label assertions exist inside 6 tests) | FAIL (verify selector matches 0 tests; behavior itself observed PASS in spec) |
| AC-2 knowledge type/q | `pnpm test src/modules/rag/application/list-documents.test.ts` | exit 0 recorded; unit test uses the fake repo — Prisma WHERE covered only by e2e empty-state; "total" clause N/A (list has no total) | PASS (with note) |
| AC-3 schedule subject/day | `pnpm test src/modules/advising/application/study-plan.test.ts` | exit 0 recorded; test proves tableEntries narrows, totals/full entries unchanged | PASS |
| AC-4 exams title q | `pnpm test src/modules/advising/application/exam-entry.test.ts` | exit 0 recorded; q/status/student-scope tests present | PASS |
| AC-5 grades subject | `pnpm test src/modules/advising/application/school-grade.test.ts` | exit 0 recorded; equality + status + cross-student tests present | PASS |
| AC-6 no client filtering | grep + e2e | 4-surface grep clean (reviewer re-ran: exit 1); but `counselor-dashboard.vm.tsx:90` still client-filters and AC says "any vm" | FAIL |
| AC-7 roster q | `pnpm test groups` | exit 0 recorded; both-scope + partition + pagination tests present | PASS |
| AC-8 catalog q/active | `pnpm test catalog-admin` | exit 0 recorded; slice+count+blank tests present (plus terms in exam-admin.test.ts) | PASS |
| AC-9 URL persistence | `e2e -g "url persistence"` | Title matches 0 tests; no `page.reload()` after filtering and no allowClear→param-removed assertion anywhere in `tests/e2e/table-filters.spec.ts` | FAIL |
| AC-10 architecture | `pnpm test architecture` | exit 0 recorded (16/16) | PASS |
| AC-11 manual smoke | manual — not run | `approvals.manual_smoke` null; correctly not run by reviewer | FAIL (pending human) |
| AC-12 README + behavior doc | — | Both exist; README has wrong `/exams` param name; behavior doc `source_files` incomplete | FAIL |

## Findings

### CRITICAL

- `.opencode/plans/table-filters.orchestrator.json:167` — `approvals.manual_smoke` is `null` while `review_level: "reviewed"` and the diff changes backend read paths — manual smoke test not approved; two-gate rule blocks sign-off — smallest fix: run AC-11's two smoke runs (`pnpm dev`, Persian labels above fields, RTL, URL persistence, honest empty state), write the timestamp into `approvals.manual_smoke`, then re-run review round 2.

### HIGH

- `src/app/(advising)/counselor/counselor-dashboard.vm.tsx:90` — AC-6 says "no `useMemo` row filtering remains in any vm", but the dashboard builds its table rows with `useMemo(... filterRows(applyFilters(...)))` (client-side over the full list); README §«فیلترهای جدول‌ها» ("هیچ فیلتر سمت کلاینت وجود ندارد") and `docs/behaviors/table-filters.md:33` ("No client-side row filtering in any `.vm`") are therefore false as written — smallest fix: either migrate the dashboard filter to the URL+server pattern (it already pushes URL; only the row predicate moves server-side), or narrow AC-6 and both doc claims to the covered surfaces with explicit human acceptance as a deferral.
- README.md §«فیلترهای جدول‌ها», `/exams` row — lists the param as `title` (q), but the page reads `q` (`src/app/(advising)/exams/page.tsx:12`); a deep link `?title=…` is silently ignored (unknown params → no filter) — smallest fix: change the cell to `q` (عنوان آزمون).

### MEDIUM

- `src/app/(advising)/exams/exam-entry.vm.tsx:116`, `grades/grades.vm.tsx:39`, `schedule/schedule-week.vm.tsx:37`, `counselor/students/counselor-roster.vm.tsx:27`, `admin/_components/catalog-manager.vm.tsx:47` — filter controls seed `useState(props…)` with no prop→state sync, so browser back/forward changes the URL and the server data while the control shows the stale value (knowledge page does this correctly at `knowledge-page.vm.tsx:91-94`) — smallest fix: add the same `useEffect(() => setState(props), [props])` sync (or key the wrapper on the query string).
- `exam-entry.vm.tsx:156`, `knowledge-page.vm.tsx:220`, `counselor-roster.vm.tsx:49`, `catalog-manager.vm.tsx:138` — text inputs call `router.push` on every keystroke: one history entry + one RSC navigation per character (a 10-char query needs 10 backs; one server round-trip per key), no debounce — smallest fix: debounce ~300 ms and use `router.replace` for typing (push only for select/apply actions).
- `src/app/admin/knowledge/knowledge-page.view.tsx:190` — file-type options are derived from the already-filtered `docs`, so picking a type (or typing a filename) collapses the dropdown to the current value only, and an empty result leaves zero options — smallest fix: derive options from an unfiltered source (stats/types read or the fixed `json|md|txt|pdf` set).
- `tests/e2e/table-filters.spec.ts` — AC-9 untested: no `page.reload()` after a filter and no `allowClear` → URL-param-removed assertion on any surface; additionally the AC-1/AC-9 verify selectors (`-g "label above field"`, `-g "url persistence"`) match no test title — smallest fix: add one reload + one clear assertion (e.g., in the catalog test) and rename a test (or add a describe title) to contain the verify phrases.
- `.opencode/reviews/table-filters.tests.log` — referenced by the handoff and `orchestrator.json:11` but does not exist in `.opencode/reviews/` — evidence currently rests only on `test_exit_codes` + the behavior doc — smallest fix: the test runner writes the log with commands and exit codes.
- `docs/behaviors/table-filters.md:3` — `source_files` omits ~11 touched files (homework board/page ×3, requests/users-table/supervision/counselor-dashboard views, budget-day.vm, study-profile-form.view, budget-rows-editor.view, plus `exam-admin.test.ts`, `counselor-dashboard.test.ts`, `test/fakes/advising-reads.ts`, `test/fakes/counselor-dashboard.ts`) although the doc claims homework/requests behavior — smallest fix: append the missing paths (AC-12 "current source_files").

### LOW

- `docs/behaviors/table-filters.md:57` — verification command written as `pnpm test:e2e tests/e2e/table-filters.spec.ts` without `E2E_ENABLED=true` (flag absent from `.env`/config) would skip all 6 tests, not report "6 passed" — smallest fix: record the actual command used (`E2E_ENABLED=true pnpm exec playwright test tests/e2e/table-filters.spec.ts`).
- `src/app/(advising)/grades/grades.vm.tsx:76` — `tableRows={props.view?.rows ?? []}` duplicates the view's own `rows` source; leftover from the removed client filter — smallest fix: drop the prop or use it in place of `rows`.
- AC-2 wording — "narrows the list and its total": the knowledge document list has no total/pager and `/api/admin/stats` stays unfiltered; the clause is N/A on this surface — note only (behavior doc does not claim otherwise).
- `.opencode/opencode.json` — unrelated model-variant config churn rides inside the feature diff — smallest fix: revert or split out at commit time.
- New Prisma WHEREs (`contains`/`mode: "insensitive"`, `subjectResults some/none`, `listEntries`) are proven only through in-memory fakes in unit tests; e2e exercises real-DB WHEREs mostly via empty-state assertions (catalog/roster/exams positive narrowing untested against Postgres) — acceptable at standard effort; consider one integration test per port if filters grow.

## Deferrals

- AC-6 scope over the counselor dashboard — the dashboard predates this diff and its vm keeps a deliberate client-side predicate over a full server list; whether the AC intends it is a plan question — accepted by human? unknown (do not treat as accepted; HIGH stands until amended).
- AC-11 manual smoke — pending the two smoke runs; not run by reviewer per instruction — accepted by human? no (gate open).
- Child tables (`/admin/catalog/exams/[examId]`, `/counselor/students/[id]`) filtered out of scope — behavior doc `docs/behaviors/table-filters.md:35` records the deferral — accepted by human? unknown.
