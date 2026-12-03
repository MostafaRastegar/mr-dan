# Contract — ai-advisor (۵.۱۱)

`review_level: full`. Backend stage; the UI gate shipped first and the backend
keeps the same ports and types.

## Ports and pure functions

- `PlanModelPort.complete(prompt, { retryFeedback? })` — one prompt in, one
  text completion out; `retryFeedback` becomes a system message on a re-prompt.
  No streaming, no tool use, no SDK. The request always carries an explicit
  `max_tokens` from `LLM_MAX_TOKENS` (default 4096).
  — verify: `pnpm exec vitest run test/advising/plan-model-adapter.test.ts`
- `buildPrompt(ctx) → Promise<{ prompt, missingBlocks }>` — composed with
  `ChatPromptTemplate` (`@langchain/core/prompts`), otherwise pure and
  byte-stable (golden snapshot). Ten Persian block labels are always present; a
  block without data renders «داده در دسترس نیست» and is listed in
  `missingBlocks`. Block [۸] renders from the latest karname (answered = total −
  blank, recorded percent); without karname it is missing. Missing target exam
  or zero budget rows → `assertAdvisorEligible` throws a Persian
  `ValidationError` (`no_target_exam`) before any model call.
  — verify: `pnpm exec vitest run test/advising/prompt-mapper.test.ts`
- `parseProposedPlan(raw, subjects) → ProposedEntry[]` — pure JSON parser with a
  zod schema:
  `{"sessions":[{"day","subject","minutes","tests","topic?","pagesFrom?","pagesTo?","kind?"}],"dayTotals":[{"day","minutes","tests"}]}`.
  Subject must match a catalog label or slug (normalized), day a Persian
  weekday, minutes an integer in `[15, 600]`, `tests` a non-negative integer;
  Persian/Arabic-Indic digits are normalized before `JSON.parse`. Duplicate
  `(day, subject)` collapses to the last; invalid rows are dropped. The parser
  then requires all seven Iran-week days (`برنامهٔ تولیدشده همهٔ روزهای هفته…`)
  and exact per-day M9 sums against `dayTotals` (minutes and tests, with the
  per-day Persian message); either failure is a `ValidationError` so the retry
  loop re-prompts and no rows are written. `note` is composed as
  `[kind — ]topic[, ص from–to]` with Persian digits; no parts → `null`. Applied
  entries carry `testsTarget` from `tests`, that `note`, and `chapterIds: []`.
  Unknown session fields are tolerated and stripped by zod; a numeric field that
  is an empty/whitespace string is malformed, not `0`.
  — verify: `pnpm exec vitest run test/advising/proposal-parse.test.ts`
- Retry: a `ValidationError` from the parser re-calls the model with an
  English+Persian validator message (system role), up to
  `max(1, LLM_RETRY_ATTEMPTS)` attempts, logging `plan generation retry` at
  warn. Transport errors are retried inside the adapter only. Exhausted
  attempts → the failed proposal path.
  — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "retry"`

## Apply transaction (the only `StudyPlan*` writer)

`GenerateStudentPlanUseCase` runs `assertCounselorOfStudent` first (`plan:write`
plus `counselorId === actor.id`), then generate → parse → apply.

- Success: `replacePlanEntries` upserts the `StudyPlan` header with
  `testsTarget = Σ entry.testsTarget` (the weekly totals line reads the header)
  and replaces every `StudyPlanEntry` in one transaction; each row carries the
  parsed `testsTarget`, the composed Persian `note` and `chapterIds: []`; then an
  audit row `StudyPlanProposal` with `status="applied"` and `appliedAt`.
- Failure (model or parse, including an incomplete week or a dayTotals
  mismatch): an audit row `status="failed"` with `rawOutput`, `failureReason`,
  `missingBlocks`; zero `StudyPlan*` writes.
- Regeneration appends a new audit row; existing rows are never mutated.
- No other code path writes `StudyPlan`/`StudyPlanEntry`.
- M7 (70–200 daily tests) is deliberately **not** enforced at apply time: block
  [۹] school events can legitimately push a day under 70, so a hard bound would
  reject valid plans; M7 stays in the prompt's self-check list.

— verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "apply"` and `-t "no write"`

## Batch

`generatePlansBatch(actor) → { generated, failed: [{studentId, reason}], remaining }`.

- Counselor only (`group:manage`); admin and students are refused.
- Candidate = own students (`counselorId === actor.id`) that are eligible (a
  karname exam with budget rows) *and* have no latest `applied` proposal. The
  second rule is what makes «remaining» advance instead of regenerating the same
  first ten on every click.
- `BATCH_LIMIT = 10` per run; `BATCH_CHUNK_SIZE = 5` concurrency.
- A per-student failure is recorded in `failed`; the batch never throws as a
  whole. A read failure while checking a student treats them as not eligible.

— verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "batch"`

## Review requests

- `createReviewRequest(actor, { message })` — student-self only; trimmed,
  non-empty, ≤ `REVIEW_REQUEST_MESSAGE_MAX` (1000).
- `transitionReviewRequest(actor, { id, to, response? })` — counselor-of-record
  only; legal moves `open→in_review` and `in_review→resolved`; resolving requires
  a non-empty response; a resolved row is immutable; admin and students are
  refused. The adapter's status-guarded update turns a concurrent move into
  `ConflictError`.
- `listReviewRequests(actor, { status, studentId?, page, pageSize })` —
  ownership-filtered: student own, counselor own students, admin all; status
  `all | open | in_review | resolved`; `pageSize` is the queue page size (10).
  `canTriage` is true only for the counselor scope.
- Stats: `open` count plus `thisWeek` count over the Iran week
  (`startOfIranWeek`, Saturday boundary), per scope.

— verify: `pnpm exec vitest run test/advising/review-request.test.ts`

## Adapter errors

Any missing key, network failure, HTTP non-2xx, timeout/abort or malformed
payload becomes `PlanModelError` with the provider detail in `cause`. The
Persian action message never contains provider internals.

— verify: `pnpm exec vitest run test/advising/plan-model-adapter.test.ts -t "cause"`

## Models (additive migration)

`StudyPlanProposal` (append-only audit) and `PlanReviewRequest` (lifecycle
`open → in_review → resolved`, resolved immutable) as written in
`prisma/schema.prisma`.

— verify: `pnpm exec prisma migrate status`

## Environment

`OPENROUTER_API_KEY`, `OPENROUTER_BASE_URL`, `LLM_MODEL`,
`LLM_TIMEOUT_SECONDS` and `LLM_RETRY_ATTEMPTS` (also the validator re-prompt
budget) plus `LLM_MAX_TOKENS` (default 4096).

— verify: `env -u OPENROUTER_API_KEY pnpm exec vitest run test/advising/prompt-mapper.test.ts test/advising/proposal-parse.test.ts test/advising/ai-advisor.test.ts test/advising/plan-model-adapter.test.ts test/advising/review-request.test.ts`

## Reference student

`scripts/seed-advising.ts` seeds an idempotent `ref-student` (demo counselor)
with the `qalamchi-12tajrobi-1405-azar13` target exam, 13 budget rows, 9
weights, a 9-subject karname, a full free-time week and a target exam inside the
week. Re-running the seed converges rows and never duplicates them.

— verify: `pnpm exec vitest run test/advising/seed.test.ts`

## Verification

- `pnpm exec vitest run test/advising/prompt-mapper.test.ts`
- `pnpm exec vitest run test/advising/proposal-parse.test.ts`
- `pnpm exec vitest run test/advising/plan-model-adapter.test.ts`
- `pnpm exec vitest run test/advising/ai-advisor.test.ts`
- `pnpm exec vitest run test/advising/review-request.test.ts`
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build`
- `pnpm exec prisma migrate status`
