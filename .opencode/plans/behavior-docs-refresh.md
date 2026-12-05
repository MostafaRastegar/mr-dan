# Plan: behavior-docs-refresh

Prior findings: none

## Goal

`node .opencode/scripts/mro-doctor.mjs --docs` exits 1: 314 stale (doc, source-file) pairs across 17 of the 18 behavior docs, 0 structurally invalid. Staleness = the doc's `last_verified` date is older than a `source_files` file's mtime. Sources moved because of two closed features:

- `ui-redesign` (a21c83e, 137 files): appearance-only; no href/label/testId/roles change.
- `table-filters` (9dfd317, 91 files): REAL behavior change — URL-param → use case → adapter filtering on knowledge, schedule, exams, grades, homework, requests, counselor roster, 8 admin catalog pages; admin/counselor dashboard filtering server-side; debounced q inputs. Contract: `docs/behaviors/table-filters.md` (valid, last_verified 2026-12-04).

Goal: doctor `--docs` exit 0 **without** papering over docs whose subject actually changed behavior. Cosmetic refresh only where the described behavior is intact.

## Approach

Categorize mechanically: intersect each stale doc's `source_files` frontmatter with the two commits' file lists (`git diff --name-only <c>^..<c>`, stored in `/tmp/opencode/table-filters-files.txt`). Exclude shared-infra files (`src/server/container.ts`, `src/constants/test-ids.ts`, `src/modules/advising/domain/ports.ts`, README, docs/*) from the *behavioral* overlap — a doc whose only overlap is wiring was not behaviorally touched. Result:

- **A — refresh-only (9 docs, 109 pairs):** behavioral overlap is absent or the doc does not describe list/filter behavior. Spot-check, then `last_verified` bump.
- **B — content review (8 docs, 205 pairs):** doc describes a surface whose filtering changed. Review list/filter/search statements against the `table-filters.md` contract; edit only wrong lines; then a `last_verified` bump.

Sequence matters: **B first** (content review), then **A** (sweep + refresh); nothing is refreshed before its review passes.

Refresh mechanism (replaces the discarded mtime `--write` idea): doc staleness = `last_verified` older than a `source_files` mtime (`--write` at mro-doctor.mjs:605-611 is profile-only and never touches behavior docs). After a doc's review passes, set `last_verified: 2026-12-04` in its frontmatter — the `mro-behavior-docs`-sanctioned refresh, since the content review IS the re-verification. Staleness then clears because `last_verified` is newer than the source mtime.

`node .opencode/scripts/mro-doctor.mjs --write` is profile-only and must not be used for docs. Skip `--init` (permission-rejected in the orchestrator session; not needed — no content suggestions are being accepted).

## Batches

### Batch 1 — content review (8 docs, 205 stale pairs)

For each doc: read only its list/filter/search statements (usually in "How it behaves"); compare against `docs/behaviors/table-filters.md` (server-side filtering, debounced q, adapter-level filter, empty/no-match states). Edit only lines that are now wrong. Expected volume: 0–3 lines per doc; most B docs may need zero edits if they never described client-side filtering.

| Doc | Stale pairs | Affected surface in doc's source_files |
|---|---|---|
| docs/behaviors/admin-panel-catalog.md | 40 | 8 catalog pages + catalog-manager (filter) |
| docs/behaviors/exam-data.md | 39 | exams + grades pages, exam-entry vm/view |
| docs/behaviors/phase-5-3-nutrition-leisure.md | 38 | meal-plan view; leisure surface |
| docs/behaviors/plan-review-requests.md | 34 | requests.view, schedule vm/view |
| docs/behaviors/admin-dashboard.md | 23 | supervision-table (server-side filtering) |
| docs/behaviors/counselor-dashboard.md | 12 | counselor-dashboard.server/vm/view |
| docs/behaviors/counselor-roster-separation.md | 12 | counselor/students page + roster vm/view |
| docs/behaviors/study-plan-execution.md | 7 | schedule page + schedule-week vm/view |

Mechanical pre-check per doc: `grep -niE 'filter|search|query|url' docs/behaviors/<doc>.md` → review each hit against the contract. If a doc has zero filter/search claims about an affected surface, no edit is needed; it then behaves as an A doc (leave for the Batch 2 refresh pass). Each of the 8 docs gets `last_verified: 2026-12-04` after its claims are reviewed — with or without edits.

### Batch 2 — refresh-only (9 docs, 109 stale pairs)

Docs whose behavioral overlap is absent or unrelated to filtering:

| Doc | Stale pairs | tf overlap (behavioral) |
|---|---|---|
| docs/behaviors/ai-advisor.md | 32 | counselor-dashboard/schedule wiring only |
| docs/behaviors/roles-and-access.md | 21 | role gating, not list behavior |
| docs/behaviors/counselor-student-snapshot.md | 17 | ports/exam-repo wiring |
| docs/behaviors/rbac-feature-gating.md | 10 | schedule page (gating claims only) |
| docs/behaviors/access-control-baseline.md | 7 | schedule/homework pages (gating claims only) |
| docs/behaviors/phase-5-1-identity-profile.md | 7 | test-ids only |
| docs/behaviors/phase-5-2-schedule-homework-study.md | 6 | test-ids only |
| docs/behaviors/advising-debt-cleanup.md | 5 | advising-nav only |
| docs/behaviors/dashboard.md | 4 | container.ts only; student dashboard not a filter surface |

Before the refresh, one grep sweep across all 9: `grep -niE 'client-side|filter via|url param|query string' docs/behaviors/<doc>.md` — a hit contradicting the server-side contract is fixed like Batch 1 (edit, not refresh). Then bump `last_verified: 2026-12-04` on all 9 docs (the sweep is the review that sanctions the bump); confirm with `--docs`.

## Files

- Modified: up to 8 docs in `docs/behaviors/` (Batch 1, wrong lines only) + up to 9 docs touched only in frontmatter (Batch 2, `last_verified` bump).
- Created: none. No source, schema, threshold, or script changes.

## Acceptance Criteria

- [ ] AC-1 [ui]: When the final refresh pass (Batch 1 + Batch 2 `last_verified` bumps) completes, `node .opencode/scripts/mro-doctor.mjs --docs` exits 0 with "0 stale" and no GAPS lines. — verify: `node .opencode/scripts/mro-doctor.mjs --docs; echo exit=$?`
- [ ] AC-2 [ui]: When any behavior doc is grepped for superseded filtering claims, no doc (except `table-filters.md`) states client-side or URL-param filtering. — verify: `! grep -rniE 'client-side|url.param|query string' docs/behaviors/ --include='*.md' -l | grep -v table-filters.md`
- [ ] AC-3 [ui]: When the Batch 2 grep sweep runs over the 9 refresh-only docs, hits are reviewed against the `table-filters.md` contract and contradicted lines are edited before the `last_verified` bump. — verify: manual: read the sweep output logged in the review notes and confirm each hit is either contract-consistent or fixed
- [ ] AC-4 [ui]: When Batch 1 edits change a list/filter statement, the edited doc's content matches the actual filtering behavior confirmed by the existing tests (e2e `tests/e2e/table-filters.spec.ts`, unit `counselor-dashboard.test.ts`). — verify: `pnpm test:e2e -- table-filters` (or `pnpm test -k dashboard` if e2e env unavailable)
- [ ] AC-5 [ui]: When the task ends, the working tree diff touches only `docs/behaviors/*.md` — only these files may change (frontmatter `last_verified` bumps or claim edits); no source/schema/skill file changes. — verify: `git status --porcelain | grep -vE 'docs/behaviors/.*\.md'` → empty output
- [ ] AC-6 [ui]: When doctor runs at the end, the skills check still reports "match the repository" (exit 0 for the non-docs doctor run). — verify: `node .opencode/scripts/mro-doctor.mjs; echo exit=$?`
- [ ] AC-7 [ui]: When a sample of 3 refresh-only docs (ai-advisor, roles-and-access, dashboard) is re-read against their `source_files`, no described behavior is contradicted by the two commits' changes. — verify: manual: open the 3 sampled docs next to `docs/behaviors/table-filters.md` and the ui-redesign file list

## Contract

- Scope: docs-only hygiene; no runtime interface changes.
- Invariant: a behavior doc may get a `last_verified` bump without content change only when none of its statements describe behavior altered by the newer source files.
- Edge case: a Batch 2 doc's sweep finds a contradicting claim → it is edited (Batch 1 treatment), never silently refreshed. — verify: `! grep -rniE 'client-side|url.param' docs/behaviors/ai-advisor.md docs/behaviors/roles-and-access.md docs/behaviors/dashboard.md`
- Edge case: `--write` is profile-only and never refreshes docs — running it for docs is a plan violation. — verify: `git status --porcelain | grep -vE 'docs/behaviors/.*\.md'` stays empty after every refresh step
- review_level: minimal (docs-only, no runtime/auth/db/infra logic)

## Manual Smoke Test Scenario

Not applicable: review_level is `minimal` and no backend logic changes.

## Documentation impact

- README.md: no change — behavior docs are not README material and no user-facing behavior, config, env, or command changed.
- CHANGELOG.md: no entry — hygiene task with zero observable product behavior change; per `mro-behavior-docs`, changelog is written only after final approval and there is no feature to announce.
- `docs/behaviors/table-filters.md`: unchanged (already current; do not touch).

## Open questions

1. AC-4 e2e requires a running dev server/DB; if `pnpm test:e2e` cannot run in the implementer session, fall back to `pnpm test -k dashboard` and note it.
