# Plan — ۵.۱۱ AI Advisor (ai-advisor) — REWRITE per human directive

Prior findings: `.opencode/reviews/student-context.md` HIGH — `listForExams` omits an
exam that has zero budget/weight rows → the mapper must treat "exam without budget
rows" as missing data (drop block [۳], list it), never crash, never fabricate.
`.opencode/reviews/rbac-feature-gating.md` — `plan:write` removed from the capability
union; `GetStudentStudyPlanUseCase`: admin → `canWrite:false`, admin write →
`ForbiddenError`. Constraints carried below as AC-6/AC-11 invariants.
Skills loaded: `mro-project-stack`, `mro-data-model`, `mr-dan-architecture`,
`mr-dan-feature-workflow`, `mr-dan-rag`, `mr-dan-testing-parity`. No conflicts with
`AGENTS.md`.

## Directive → design (three deliverables)

### D1 — Auto generation for eligible students (batch, honest mechanism)

Scheduler/scraper are forbidden project-wide, so "auto" = an explicit **batch Server
Action**: a «تولید برنامه برای همهٔ واجد شرایط‌ها» button on the **counselor
dashboard** (`/counselor`). It generates+applies for the counselor's own eligible
students. Eligible = the M1 data exists: target exam with budget rows (same condition
the mapper refuses on). Cap: **BATCH_LIMIT = 10 students per run**; concurrency
chunked by the 5.9 rule (`CONTEXT_CHUNK_SIZE = 5` — `counselor-dashboard.ts:30,145`).
If more eligible students remain, the action returns `remaining: n` and the human
clicks again — no background job. **Button location decision: counselor dashboard
only, not admin** — the rbac review established admin stays read-only on plans
(admin write → `ForbiddenError`); a generation button in `/admin/dashboard` would
contradict that. Batch lives in `counselor.actions.ts` (area actions file), never in
a route or view. Per-student failure is recorded; the batch never fails as a whole:
response = `{ generated, failed: [{ studentId, reason }], remaining }`.

### D2 — Counselor as unlimited supervisor (already true — no new code)

Verified in the repository: the counselor-of-record already edits `StudyPlan*` without
limitation via 5.2's editor — `saveStudyPlanHeaderAction`, `addStudyPlanEntryAction`
(upsert = update), `deleteStudyPlanEntryAction` in
`src/app/(advising)/counselor/students/[studentId]/study-plan.actions.ts`; use cases
`AddStudyPlanEntryUseCase` etc. in `src/modules/advising/application/study-plan.ts`
authorized by `assertCounselorOfStudent`; UI `study-plan-table.vm.tsx`. **Cite, do not
rewrite.** Admin remains read-only (unchanged RBAC).

**State machine (directive resolves the old approval question).** The previous plan's
draft→approve→reject gate is **dropped**: the agent's plan IS the plan. New machine:
`generate` (batch or per-student) → build prompt → model → parse → on ≥1 usable row,
**apply in one transaction** (upsert `StudyPlan`, delete+create entries — replace
semantics) and record the proposal row `applied` with `appliedAt`; on model/parse
failure record `failed` with `rawOutput` + `failureReason`. Every run appends a new
proposal row (audit trail: rawOutput, missingBlocks, appliedAt). Status enum:
`applied | failed` only. The "zero writes except through the explicit apply path"
hard rule survives: the only `StudyPlan*` writer is the apply step inside
`GenerateStudentPlanUseCase`, triggered by an explicit counselor action.

### D3 — Review requests (درخواست بازبینی)

Student button + description field on their own weekly plan (`/schedule`), lifecycle
`open → in_review → resolved` with a counselor response note, queue for the counselor,
stats on both dashboards.

- **Queue route: one route, `/counselor/requests`** (new page under
  `(advising)/counselor/`): counselors see + triage their own students' requests;
  admins (via `supervise:read`) see all, read-only — same ownership filter in the use
  case, no duplicate admin route. Filters (`status`) + `page` in URL state, limit/
  offset, **users-table filter idiom** (`src/app/admin/users/page.tsx` + `_read.ts` +
  `users-table.vm.tsx`). Counselor student page also gets a per-student request
  section (`supervision-sections.view.tsx` pattern).
- **Stats**: `ReviewRequestStatsUseCase` → `{ open, thisWeek }` per scope; injected
  into both `GetCounselorDashboardUseCase` and `GetAdminDashboardUseCase`; rendered as
  a card in the counselor dashboard triad and a block in the admin supervision section
  (`admin-dashboard._components/supervision-table.*` pattern).
- Owner checks: student creates only on own plan; counselor transitions only own
  students (`assertCounselorOfStudent`); admin transitions → `ForbiddenError`.

## Contract

- `PlanModelPort.complete(prompt: string): Promise<string>` — unchanged from prior plan.
  — verify: `pnpm exec vitest run test/advising/plan-model-adapter.test.ts -t "complete"`
- `buildPrompt(ctx) → { prompt, missingBlocks }` — pure, byte-stable golden; missing
  blocks dropped and listed; missing target exam/budget → refusal `ValidationError`.
  — verify: `pnpm exec vitest run test/advising/prompt-mapper.test.ts -t "refusal"`
- `parseProposedPlan(md) → ProposedEntry[]` — pure; subjects validated against the
  catalog; zero usable rows → `ValidationError`. Applied entries carry
  `chapterIds: []`, `testsTarget: 0` (the model cannot pick chapter ids reliably).
  — verify: `pnpm exec vitest run test/advising/proposal-parse.test.ts -t "parses"`
- Apply transaction: `applied` proposal ⇒ `StudyPlan` entries exactly equal the parsed
  set (delete+create, replace); failure anywhere ⇒ status `failed`, zero `StudyPlan*`
  writes. Invariant: no code path writes `StudyPlan`/`StudyPlanEntry` outside the
  apply step of `GenerateStudentPlanUseCase` (`plan:write` + counselor-of-student).
  — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "apply"`
- Batch: `generatePlansBatch(actor) → { generated, failed[], remaining }`; selects only
  eligible own students; ≤ BATCH_LIMIT=10; concurrency chunk 5; per-student failure
  isolated. Invariant: the batch never writes `StudyPlan*` for an ineligible student
  and never throws as a whole.
  — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "batch"`
- Review requests: `createReviewRequest(actor, { message })` student-self only;
  `transitionReviewRequest(actor, { id, to, response? })` counselor-of-record only,
  legal moves `open→in_review→resolved` (resolved requires `response`), admin
  transition → `ForbiddenError`; `listReviewRequests(actor, { status, page, pageSize })`
  ownership-filtered. Invariant: a resolved request is immutable.
  — verify: `pnpm exec vitest run test/advising/review-request.test.ts -t "lifecycle"`
- Adapter errors: any fetch/HTTP/timeout → `PlanModelError` with `cause`; Persian
  action messages never leak provider internals.
  — verify: `pnpm exec vitest run test/advising/plan-model-adapter.test.ts -t "cause"`

`review_level: full` (migration + model call + contract). Implementer writes this into
`docs/contracts/ai-advisor.md` at the backend stage.

## Prisma models (backend stage only, additive)

```prisma
model StudyPlanProposal {
  id            String    @id @default(uuid())
  studentId     String
  student       User      @relation("StudentStudyPlanProposal", fields: [studentId], references: [id], onDelete: Cascade)
  generatedBy   String                     // actor id who ran the action
  status        String                     // applied | failed
  rawOutput     String   @default("")
  failureReason String?
  missingBlocks String[]
  appliedAt     DateTime?
  createdAt     DateTime  @default(now())
  @@index([studentId, createdAt])
}

model PlanReviewRequest {
  id         String    @id @default(uuid())
  studentId  String
  student    User      @relation("StudentPlanReviewRequest", fields: [studentId], references: [id], onDelete: Cascade)
  status     String    @default("open")   // open | in_review | resolved
  message    String                      // student description (required)
  response   String?                     // counselor note on resolution
  handledBy  String?
  resolvedAt DateTime?
  createdAt  DateTime  @default(now())
  updatedAt  DateTime  @updatedAt
  @@index([status, createdAt])
  @@index([studentId, status])
}
```

Migration: `pnpm prisma migrate dev --name study_plan_proposal_and_review_request`.
Env: **no new keys** — reuses `OPENROUTER_API_KEY`/`OPENROUTER_BASE_URL`/`LLM_MODEL`
(`nvidia/nemotron-3-ultra-550b-a55b:free`) and `LLM_TIMEOUT_SECONDS`/`LLM_RETRY_ATTEMPTS`.

## Files

| File                                                                                                                                   | Change                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prisma/schema.prisma` + migration                                                                                                     | the two models above (backend stage)                                                                                                                                                                                                                  |
| `src/modules/advising/domain/{models,ports,errors}.ts`                                                                                 | `ProposalStatus`, `ReviewRequestStatus`, records; `PlanModelPort`, `ProposalRepositoryPort`, `ReviewRequestRepositoryPort`; `PlanModelError`                                                                                                          |
| `src/modules/advising/application/prompt-template.ts`, `prompt-mapper.ts`, `proposal-parse.ts`                                         | unchanged from prior plan                                                                                                                                                                                                                             |
| `src/modules/advising/application/ai-advisor.ts`                                                                                       | `GenerateStudentPlanUseCase` (generate→parse→apply), `GeneratePlansBatchUseCase` (eligible select, cap 10, chunk 5)                                                                                                                                   |
| `src/modules/advising/application/review-request.ts`                                                                                   | create/list/transition/stats use cases                                                                                                                                                                                                                |
| `src/modules/advising/application/{counselor,admin}-dashboard.ts`                                                                      | inject stats use case; `thisWeek` = Iran-week window                                                                                                                                                                                                  |
| `src/modules/advising/infrastructure/openrouter-plan-model.ts`, `prisma-proposal-repository.ts`, `prisma-review-request-repository.ts` | new adapters                                                                                                                                                                                                                                          |
| `src/modules/advising/infrastructure/prisma-study-plan-repository.ts`                                                                  | add `replacePlanEntries(studentId, entries)` (transaction)                                                                                                                                                                                            |
| `src/server/container.ts`                                                                                                              | wire ports + fakes behind `UI_MOCK=1`; `CONTAINER_VERSION` bump                                                                                                                                                                                       |
| `src/app/(advising)/counselor/counselor-dashboard.*`                                                                                   | batch button (vm triad) + review stats card                                                                                                                                                                                                           |
| `src/app/(advising)/counselor/counselor.actions.ts`                                                                                    | `generatePlansBatchAction` (area actions file)                                                                                                                                                                                                        |
| `src/app/(advising)/counselor/requests/{page.tsx,requests.vm.tsx,requests.view.tsx}` + `requests.actions.ts`                           | queue triad: filters+page URL state, triage start/resolve, admin read-only                                                                                                                                                                            |
| `src/app/(advising)/counselor/students/[studentId]/_components/review-requests.{vm,view}.tsx`                                          | per-student section on the student page                                                                                                                                                                                                               |
| `src/app/(advising)/schedule/`                                                                                                         | `_components/review-request-form.{vm,view}.tsx` + `_components/my-review-requests.view.tsx` mounted by `schedule-week.vm.tsx`; data assembled in a `schedule.server.tsx` helper (`counselor-dashboard.server.tsx` pattern keeps `page.tsx` ≤40 lines) |
| `src/app/(advising)/schedule/review-request.actions.ts`                                                                                | student create action                                                                                                                                                                                                                                 |
| `test/fakes/{in-memory-proposal-repo,in-memory-review-request-repo,fake-plan-model}.ts`                                                | fakes (fixture output, `throwOnCall`)                                                                                                                                                                                                                 |
| `test/advising/{prompt-mapper,proposal-parse,ai-advisor,plan-model-adapter,review-request,review-queue-query}.test.ts`                 | tests                                                                                                                                                                                                                                                 |
| `src/constants/test-ids.ts`                                                                                                            | `ai-advisor-*`, `review-request-*`, `review-queue-*`                                                                                                                                                                                                  |

## Stage UI (mock) — before any backend work

Mock through the **real ports**: `FakePlanModel` + in-memory repos wired in
`container.ts` behind `UI_MOCK=1` (`NODE_ENV !== "production"`), exactly the 5.8
exam-data mock pattern; no schema change, no real action. Backend stage is then an
adapter swap — same wiring, same view props. Every screen ships empty/loading/error
states, RTL, Persian labels; forms use the `mr-dan-form-design` triad idiom.

Screens: (1) student `/schedule` request form + own-request status list; (2)
`/counselor/requests` queue with status filter + pagination, triage for counselor,
read-only for admin; (3) counselor dashboard batch button + stats card; (4) admin
supervision-section stats block; (5) per-student review section on the counselor
student page.

ACs AC-1..AC-4 live in the Acceptance Criteria section below (Stage UI block).

**Human demo checkpoint:** live mock demo; written approval recorded as
`approvals.ui`. No backend file may change before it.

## Stage Backend (after UI approval)

Order: migration → domain → use cases → adapters → container → actions → queue page
real wiring → tests → `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
Generation runs as one sync Server Action (≤ `LLM_TIMEOUT_SECONDS`=120s per student;
the batch cap keeps the action inside Next's action timeout — if the live smoke hits
it, flag, don't silently retry).

## Acceptance Criteria

### Stage UI (mock)

- [ ] AC-1 [ui]: With `UI_MOCK=1` the five screens above render all states in RTL; the student sees own request statuses; the counselor sees triage controls and the admin view is read-only; batch button shows remaining count. — verify: `manual: pnpm dev with UI_MOCK=1, per-state live demo; human demo (approvals.ui)`
- [ ] AC-2 [ui]: No new view/component self-wires a port, fetch, or container. — verify: `grep -rn "getContainer\|new .*Port\|fetch(" "src/app/(advising)/counselor/requests" "src/app/(advising)/schedule/_components/review-request-form.vm.tsx" "src/app/(advising)/counselor/_components" 2>/dev/null | grep -v actions | wc -l` → 0
- [ ] AC-3 [ui]: Queue URL-state parsing is pure and clamped (bad `page`, unknown `status` → whitelist + page 1). — verify: `pnpm exec vitest run test/advising/review-queue-query.test.ts`
- [ ] AC-4 [ui]: Mock wiring respects layer boundaries (views never import infrastructure). — verify: `pnpm exec vitest run test/architecture.test.ts`

### Stage Backend

- [ ] AC-5 [backend]: Golden: fixed context fixture → byte-stable prompt, ten Persian block labels preserved. — verify: `pnpm exec vitest run test/advising/prompt-mapper.test.ts -t "stable prompt"`
- [ ] AC-6 [backend]: Missing target exam/budget refuses with a Persian `ValidationError` (M1); budget-less exam block dropped and listed in `missingBlocks` (prior HIGH). — verify: `pnpm exec vitest run test/advising/prompt-mapper.test.ts -t "missing"`
- [ ] AC-7 [backend]: Adapter wraps fetch/HTTP 500/timeout/abort as `PlanModelError` with `cause`. — verify: `pnpm exec vitest run test/advising/plan-model-adapter.test.ts -t "cause"`
- [ ] AC-8 [backend]: Whole advisor suite green with no `OPENROUTER_API_KEY` and no network. — verify: `env -u OPENROUTER_API_KEY pnpm exec vitest run test/advising/prompt-mapper.test.ts test/advising/proposal-parse.test.ts test/advising/ai-advisor.test.ts test/advising/plan-model-adapter.test.ts test/advising/review-request.test.ts`
- [ ] AC-9 [backend]: Apply path: generate→parse success replaces entries exactly once in one transaction, row `applied` with `appliedAt`; regenerating appends a new audit row, never mutates old rows. — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "apply"`
- [ ] AC-10 [backend]: Failed model/parse → proposal row `failed` and zero `StudyPlan*` writes; nothing writes `StudyPlan*` outside the apply step. — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "no write"`
- [ ] AC-11 [backend]: Owner gates: student / non-owner counselor / admin on generate/apply/transition → `ForbiddenError`, no write. — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "owner"`
- [ ] AC-12 [backend]: Batch: eligible-only selection, cap 10, chunk-5 concurrency, per-student failure isolated, `{generated, failed, remaining}` summary; batch never throws. — verify: `pnpm exec vitest run test/advising/ai-advisor.test.ts -t "batch"`
- [ ] AC-13 [backend]: Review lifecycle: student creates own-only with required description; legal transitions `open→in_review→resolved` only, resolve requires a response; resolved immutable; admin transition denied; list is ownership-filtered with status filter + limit/offset. — verify: `pnpm exec vitest run test/advising/review-request.test.ts -t "lifecycle"`
- [ ] AC-14 [backend]: Stats correct over fakes: open count and this-week (Iran week) count per scope. — verify: `pnpm exec vitest run test/advising/review-request.test.ts -t "stats"`
- [ ] AC-15 [backend]: Migration applied, DB in sync. — verify: `pnpm exec prisma migrate status`
- [ ] AC-16 [manual]: Real-backend smoke (scenario below). — verify: `manual: pnpm dev (real DB), run the smoke scenario; record approvals.manual_smoke` ## Stage Backend (after UI approval) — flow

## Manual Smoke Test Scenario

1. `docker compose up -d && pnpm dev`; login as a counselor owning ≥11 seeded
   students with target-exam data.
2. Press «تولید برنامه برای همهٔ واجد شرایط‌ها» → summary shows `generated ≤ 10`,
   per-student failures (if any) listed, `remaining > 0`; click again to cover the
   rest. Open a generated student's `/schedule` as the student → the plan is live.
3. Counselor edits an entry on the student page (existing editor) → persists.
4. Student opens `/schedule`, submits درخواست بازبینی with a description → status
   `open`; counselor resolves it with a note on `/counselor/requests`.
5. Admin opens `/admin/dashboard` → review-request stats visible; admin has no
   triage or batch buttons.

- Expected: `PlanReviewRequest` rows track the lifecycle; each generation appends a
  `StudyPlanProposal` row. — verify: `manual: steps 1–5; label AC-16 [manual]`

## Documentation impact

- `README.md`: add ۵.۱۱ (batch generation + review requests) to the features/usage
  list; env section: no new keys, one line that the advisor reuses the OpenRouter keys.
- `docs/behaviors/ai-advisor.md` + `docs/behaviors/plan-review-requests.md`: new
  behavior docs (user-facing change) with `source_files` listing the mapper, use
  cases, adapters, actions, and the five screens.
- `docs/contracts/ai-advisor.md`: written at the backend stage from the Contract
  section (`review_level: full`).
- `docs/plan/phases.md`: §۵.۱۱ row.
- CHANGELOG draft (written after final approval, not now): "AI advisor: batch
  generate-and-apply weekly plans for eligible students; counselor edits freely;
  plan review requests with queue and dashboard stats."

## Open questions

1. Applied entries carry `chapterIds: []`, `testsTarget: 0`, and plan-level
   `testsTarget` keeps its current value — if the human wants the model to propose
   per-entry test targets, that is a follow-up (the parser would need a tests column).
2. The prompt template is a snapshot of `docs/azmoon/prompt-v2.txt`; blocks [۵][۷][۸]
   stay dropped (no source in 5.8) until the context grows them — same as the prior
   plan, unchanged.

## Amendment (2026-12-03) — langchain prompt, JSON+zod, retry, block [۸], ref-student

- Prompt is composed with `ChatPromptTemplate` (`@langchain/core/prompts`);
  machine output is JSON validated by zod, with Persian/Arabic digit
  normalization, catalog-bound subjects and duplicate collapse.
- Missing blocks [۵][۷] are informational (conservative defaults); the complete
  machine JSON is always required and ordered before the analysis sections.
- `LLM_RETRY_ATTEMPTS` re-prompts with an English+Persian validator system
  message (`plan generation retry` at warn); `LLM_MAX_TOKENS` (default 4096) is
  sent on every request.
- Block [۸] renders from the latest karname (answered = total − blank, recorded
  percent); absent without karname.
- `scripts/seed-advising.ts` seeds an idempotent `ref-student`:
  `exam=qalamchi-12tajrobi-1405-azar13 budgets=13 weights=9 karname=9 capacity=7 events=1`.
- Gate (all exit 0): typecheck, lint, test:unit 66/479, test 88/613, build,
  architecture 16, mro-doctor, AC-8 env-unset 5/39. AC boxes untouched.
