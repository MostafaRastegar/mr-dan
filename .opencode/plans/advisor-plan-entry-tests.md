# Plan — advisor plan entry tests/topics (۵.۱۲)

Prior findings: `.opencode/reviews/ai-advisor.md` (rounds 1–2). Two carried
constraints: (1) round-1 LOW deferred — `replacePlanEntries` runs outside the
model/parse try/catch in `ai-advisor.ts:162-175`, so a *DB* write failure
records no `failed` proposal; keep new validation failures **inside the
parser** (pre-write) so the zero-write invariant still holds. (2) round-2
MEDIUM — behavior-doc `source_files` must list **every** touched file (the
round-1 omission was re-opened); the docs step below lists them exhaustively.

Skills loaded: `mro-project-stack`, `mro-data-model`, `mr-dan-rag`,
`mr-dan-architecture` (via stack), `mr-dan-feature-workflow` conventions
(schema→use case→adapter→tests; no UI gate needed here — see below).
No conflict with `AGENTS.md`. Note: `AGENTS.md` now states `@langchain/*` is
consumed inside `src/modules/advising` too — irrelevant to this plan.

## Problem (live evidence)

The advisor already renders a «هدف تست» column (`schedule-week.view.tsx:184-186`)
but apply hard-writes `testsTarget: 0, chapterIds: [], note: null`
(`prisma-study-plan-repository.ts` `replacePlanEntries`), because the machine
JSON (`prompt-template.ts` `PROMPT_MACHINE_SPEC`) only asks for
`{day, subject, minutes}` and the parser drops `dayTotals` entirely. prompt-v2
(`docs/azmoon/prompt-v2.txt`) demands per-session
`دقیقه | درس | مبحث و صفحات | نوع | تست`, M7 daily tests 70–200, M9 sums match.
Live bug: the model emitted a 1-day plan and apply **replaced** a correct
33-entry week with 4 rows — no completeness or cross-sum validation exists.

## Key decisions

1. **No schema change.** `StudyPlanEntry.testsTarget/chapterIds/note` already
   exist (schema.prisma:417-427). This is a data-*contract* change for the
   model output, not a migration.
2. **`ProposedEntry` gains `testsTarget: number` and `note: string | null`.**
   `chapterIds` stays out of `ProposedEntry`; `replacePlanEntries` keeps
   writing `chapterIds: []` (chapter-title ↔ budget-topic match is unreliable —
   `Chapter.title` vs free-form budget `topic`; `chapterIdsAreValid` exists but
   a normalized-title lookup would still bind wrong chapters). Deferral listed
   as Open Question (b).
3. **`note` composition (deterministic):**
   `note = [kind — ]topic[, ص pagesFrom–pagesTo]` — e.g. `بودجه — مشتق، ص ۱۰۵–۱۱۲`
   (numbers re-rendered Persian in the note only; machine JSON keeps Latin
   digits). Missing parts are simply omitted; all parts missing → `note = null`.
4. **Validation lives in the parser (pure), not the use case.** New rules,
   each a `ValidationError` with a fixed Persian message:
   - **Completeness:** all 7 Iran-week days must have ≥1 valid session.
     Message: `برنامهٔ تولیدشده همهٔ روزهای هفته (شنبه تا جمعه) را پوشش نمی‌دهد`.
     This closes the live 1-day-replacement bug.
   - **M9 cross-check:** `dayTotals` required; per day,
     Σ session minutes == `dayTotals[day].minutes` **and**
     Σ session tests == `dayTotals[day].tests`. Message per mismatch kind:
     `جمع دقیقهٔ جلسه‌های <روز> با جمع روز نمی‌خواند` /
     `جمع تست جلسه‌های <روز> با جمع روز نمی‌خواند`.
     Enforced because the retry loop (`ai-advisor.ts` `retryFeedbackFor`)
     already re-prompts on `ValidationError` — a mismatch is cheap to fix and
     silently accepting wrong sums would corrupt the dashboard totals.
   - **Per-session `tests`:** integer ≥ 0 (zod rejects otherwise → existing
     `MALFORMED_PLAN_MESSAGE`). No upper cap; M9 keeps totals honest.
   - **M7 (70–200/day) stays model-level, NOT enforced at apply time** —
     block [۹] school events legitimately drop a day below 70, so a hard bound
     would reject valid plans; M7 is already in the prompt's self-check list.
   Existing drop-rules (bad day, bad subject, minutes out of 15–600) stay;
   with completeness they now fail the whole plan instead of silently shrinking it.
5. **Prompt machine spec** (`PROMPT_MACHINE_SPEC`) gains per-session
   `tests`, `topic`, `pagesFrom`/`pagesTo` (optional), `kind` (`بودجه` | `پایه`,
   optional) and states `dayTotals` is mandatory with per-day test sums.
   The template header stays byte-stable except this one block; the golden
   snapshot is regenerated once and pinned.
6. **Retry feedback** (`ai-advisor.ts` `retryFeedbackFor`) example JSON updated
   to include `tests`/`topic`/`pagesFrom`/`pagesTo`/`kind`.
7. **UI: no new UI, no UI gate.** The weekly table already renders
   `هدف تست` (`schedule-week.view.tsx:184-186`) and the totals line
   (`:243-244`); `GetStudentStudyPlanUseCase` already maps entry
   `testsTarget` (verified in review `study-plan-execution.md` AC-21). `note`
   stays DB-only (Open Question (a) asks whether to display it). UI_MOCK fakes
   may gain non-zero tests so the mock stage stays representative.

## Files to create or modify

| File | Change |
| --- | --- |
| `src/modules/advising/domain/models.ts` | `ProposedEntry` += `testsTarget: number; note: string \| null` |
| `src/modules/advising/application/proposal-parse.ts` | zod schema (tests/topic/pages/kind + required dayTotals), digit normalization for new numeric fields, note composition, completeness + M9 validation, exported Persian messages |
| `src/modules/advising/application/prompt-template.ts` | `PROMPT_MACHINE_SPEC` new fields + dayTotals mandatory + per-day test sums |
| `src/modules/advising/application/ai-advisor.ts` | `retryFeedbackFor` example JSON only |
| `src/modules/advising/infrastructure/prisma-study-plan-repository.ts` | `replacePlanEntries` maps `entry.testsTarget`, `entry.note` (chapterIds stays `[]`) |
| `test/advising/proposal-parse.test.ts` | new-field parsing, digit normalization, completeness, M9, note composition |
| `test/advising/ai-advisor.test.ts` | apply writes testsTarget/note; incomplete week + M9 mismatch → `failed` proposal + zero writes; fake store records the new fields |
| `test/advising/prompt-mapper.test.ts` + `test/advising/__snapshots__/` | golden snapshot regenerated, then pinned |
| `test/fakes/fake-plan-model.ts`, `test/fakes/in-memory-batch-generation.ts` | canned outputs include tests/topic fields |
| `docs/behaviors/ai-advisor.md` | behavior lines + `source_files` (list below) |
| `docs/contracts/ai-advisor.md` | parser + apply sections updated with per-item `verify:` |
| `README.md` | ۵.۱۱ bullet: plans fill the test-target and topic note columns; 7-day + sums validation |

Behavior-doc `source_files` additions (round-2 lesson — list all):
`src/modules/advising/domain/models.ts`,
`src/modules/advising/infrastructure/prisma-study-plan-repository.ts`,
`test/advising/proposal-parse.test.ts`, `test/advising/ai-advisor.test.ts`,
`test/fakes/fake-plan-model.ts`,
`src/app/(advising)/schedule/schedule-week.view.tsx`.

## Stage Backend (single stage)

1. Extend `ProposedEntry` in `models.ts`; fix all compile sites.
2. Update `proposal-parse.ts`: zod `sessionSchema` += `tests` (required,
   int ≥ 0), `topic` (optional string), `pagesFrom`/`pagesTo` (optional ints ≥ 0),
   `kind` (optional enum `بودجه` | `پایه`); `planSchema` += required
   `dayTotals` (`{day, minutes, tests}`); normalize digits before Number for
   `tests`/pages; build `note`; run completeness + M9; export the three
   Persian messages as constants.
3. Update `PROMPT_MACHINE_SPEC` (+ keep Latin digits rule for numeric fields).
4. Update `retryFeedbackFor`.
5. Update `replacePlanEntries` mapping.
6. Regenerate the golden snapshot (`pnpm exec vitest run
   test/advising/prompt-mapper.test.ts -u` once, then it must pass unchanged).
7. Update fakes + tests.
8. Update docs (README, behaviors incl. `source_files`, contracts with
   `verify:` per item).

### Tests (core behavior only)

- proposal-parse: full-row parse (tests/topic/pages/kind → testsTarget/note);
  Persian digits in `tests`/pages; optional fields absent → `note = null`;
  missing-day → exact Persian message; dayTotals absent → malformed; M9
  minutes mismatch and tests mismatch → exact messages; all valid → passes.
- ai-advisor: apply stores `testsTarget > 0` and `note` in the store;
  incomplete-week generation → `failed` proposal row + zero `StudyPlanEntry`
  writes (store untouched); M9 mismatch exhausts retries → `failed` + zero
  writes; retry feedback contains `tests`.
- prompt-mapper: snapshot stability; spec mentions the new fields.

## Contract: advisor-plan-entry-tests

- `parseProposedPlan(raw, subjects) → ProposedEntry[]` where
  `ProposedEntry = { dayOfWeek, subject, minutes, testsTarget, note }`.
- Invariant: **only** `replacePlanEntries` writes `StudyPlan*`, and a failed
  validation leaves zero plan rows (the failed-proposal row is the audit).
- Invariant: the golden snapshot of the prompt is byte-stable.
- Edge case: session `tests` Persian digits (`۳۰`) → parsed to 30.
  — verify: `pnpm exec vitest run test/advising/proposal-parse.test.ts`
- Edge case: a valid session missing `topic`/`kind`/`pages` → `note = null`,
  no rejection. — verify: `pnpm exec vitest run test/advising/proposal-parse.test.ts`
- Edge case: plan with only شنبه (the live bug) → `ValidationError`
  `برنامهٔ تولیدشده همهٔ روزهای هفته (شنبه تا جمعه) را پوشش نمی‌دهد`.
  — verify: `pnpm exec vitest run test/advising/proposal-parse.test.ts`
- Edge case: Σ session minutes ≠ `dayTotals[day].minutes` (or tests) →
  `ValidationError` with the per-day message; after `LLM_RETRY_ATTEMPTS` the
  proposal is `failed`, zero plan rows.
  — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "no write"`
- Edge case: apply success → entry rows carry `testsTarget`/`note`;
  `chapterIds` remains `[]`; no new writer appears.
  — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "apply" && grep -rn "studyPlanEntry\.\(create\|update\)" src/modules/advising | grep -v prisma-study-plan-repository || echo clean`
- Edge case: prompt spec names `tests/topic/pagesFrom/pagesTo/kind` and
  mandatory `dayTotals`; snapshot unchanged after first `-u` run.
  — verify: `pnpm exec vitest run test/advising/prompt-mapper.test.ts`
- M7 is deliberately NOT enforced at apply time (school-event days may be < 70);
  documented in the contract, enforced only in the prompt's self-check.
  — verify: `manual: read docs/contracts/ai-advisor.md M7 line`
- review_level: reviewed

## Acceptance Criteria

- [ ] AC-1: When the machine JSON session carries `tests`, `topic`, `pagesFrom`/`pagesTo`, `kind` (optionally with Persian digits), `parseProposedPlan` returns entries with `testsTarget` and the composed Persian `note`. — verify: `pnpm exec vitest run test/advising/proposal-parse.test.ts`
- [ ] AC-2: When a session omits `topic`/`kind`/`pages`, the entry has `note = null` and parsing still succeeds. — verify: `pnpm exec vitest run test/advising/proposal-parse.test.ts`
- [ ] AC-3: When the model output covers fewer than all 7 Iran-week days, parsing throws `ValidationError` with the exact message `برنامهٔ تولیدشده همهٔ روزهای هفته (شنبه تا جمعه) را پوشش نمی‌دهد`. — verify: `pnpm exec vitest run test/advising/proposal-parse.test.ts`
- [ ] AC-4: When per-day session sums do not match `dayTotals` (minutes or tests), parsing throws the exact per-day Persian message, and a full generate run records a `failed` proposal with zero `StudyPlanEntry` writes. — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "no write"`
- [ ] AC-5: When generation succeeds, apply stores `testsTarget > 0` and the topic `note` on the created rows, and `chapterIds` stays `[]`. — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "apply"`
- [ ] AC-6: While the change is in place, no code outside `prisma-study-plan-repository.ts` writes `StudyPlan*` and the architecture test stays green. — verify: `grep -rn "studyPlan" src/modules/advising/application src/modules/advising/domain | grep -iv "replacePlanEntries\|port\|import\|type " || echo clean; pnpm exec vitest run test/architecture.test.ts`
- [ ] AC-7: When the prompt template is updated, the machine spec demands `tests`/`topic`/`pages`/`kind` and mandatory `dayTotals`, and the golden snapshot is regenerated once and then byte-stable. — verify: `pnpm exec vitest run test/advising/prompt-mapper.test.ts`
- [ ] AC-8: When the batch path runs over the updated fakes, it stays green and the retry feedback names the new fields. — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "batch"`
- [ ] AC-9: When the full gate runs, typecheck, lint, unit tests, build and `prisma migrate status` (unchanged, 11 migrations) all exit 0. — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm exec prisma migrate status`
- [ ] AC-10 [manual]: A counselor generates a plan for a konkur student with a real model key; the student's weekly table shows non-zero «هدف تست» values and the totals line sums them. — verify: manual: `pnpm dev`, counselor → student detail → generate, then open the student's /schedule

## Manual Smoke Test Scenario

Steps: `pnpm dev` with a real `OPENROUTER_API_KEY`; as counselor open the
target student, run «تولید برنامه» (single, not batch); then open that
student's `/schedule`. Expected: the «هدف تست» column shows non-zero Persian
numbers per row, the header totals line sums to the model's week target, and
rows carry the topic in the DB (`note`) even though the table does not show it
yet. If the model returns an incomplete week, the button reports failure and
the previous plan is untouched (open `StudyPlanProposal` → `failed` row).
— verify: manual: check the weekly table's هدف تست column and the failed-proposal path

## Documentation impact

- `README.md`: ۵.۱۱ section — one line: generated plans fill the test-target
  column and topic notes; generation rejects incomplete weeks and wrong sums
  (Persian error).
- `docs/behaviors/ai-advisor.md`: behavior lines + full `source_files` (list above).
- `docs/contracts/ai-advisor.md`: parser/apply sections + `verify:` per item (contract section mirrors it; `review_level: reviewed` → no new contract file).
- Skills: `mr-dan-rag` untouched (no retrieval/threshold/prompt-version change —
  advisor prompt is advising-module, not the RAG chat prompt); `mro-data-model`
  untouched (no schema change). `AGENTS.md` numbers unchanged.
- `CHANGELOG.md`: entry written after final approval — «برنامه‌های مشاور هوشمند ستون هدف تست و یادداشت مبحث را پر می‌کنند؛ هفتهٔ ناقص یا جمع‌های نادرست رد می‌شود».

## Open Questions (for the human)

- **(a) `topic`/`note` display:** keep DB-only (current choice) or render the
  note in the weekly table (e.g. under the subject label)? Recommendation:
  defer display; the test-target column is the user-visible win this round.
- **(b) `chapterIds` binding:** attempt a normalized `Chapter.title` ↔ budget
  `topic` lookup, or defer? Recommendation: defer — match is unreliable and a
  wrong binding is worse than none.
- **(c) M7 bounds at apply-time:** enforce 70–200 daily tests or keep
  advisory? Recommendation: advisory (see Contract) — school-event days
  legitimately go below 70; enforcement would reject valid plans. Revisit if
  the model chronically undershoots.
