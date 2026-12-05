---
last_verified: 2026-12-04
source_files: src/modules/advising/application/prompt-template.ts, src/modules/advising/application/prompt-mapper.ts, src/modules/advising/application/proposal-parse.ts, src/modules/advising/application/ai-advisor.ts, src/modules/advising/domain/capabilities.ts, src/modules/advising/domain/models.ts, src/modules/advising/domain/ports.ts, src/modules/advising/infrastructure/openrouter-plan-model.ts, src/modules/advising/infrastructure/prisma-proposal-repository.ts, src/modules/advising/infrastructure/prisma-study-plan-repository.ts, src/shared/env.ts, src/shared/logger.ts, src/server/container.ts, src/constants/test-ids.ts, src/app/(advising)/advising-nav.config.ts, src/app/(advising)/counselor/counselor.actions.ts, src/app/(advising)/counselor/page.tsx, src/app/(advising)/counselor/counselor-dashboard.server.tsx, src/app/(advising)/counselor/counselor-dashboard.vm.tsx, src/app/(advising)/counselor/counselor-dashboard.view.tsx, src/app/(advising)/counselor/_components/batch-generate.vm.tsx, src/app/(advising)/counselor/_components/batch-generate.view.tsx, src/app/(advising)/counselor/students/[studentId]/study-plan.actions.ts, src/app/(advising)/counselor/students/[studentId]/counselor-student.view.tsx, src/app/(advising)/counselor/students/[studentId]/_components/generate-plan.vm.tsx, src/app/(advising)/counselor/students/[studentId]/_components/generate-plan.view.tsx, src/app/(advising)/schedule/schedule-week.view.tsx, scripts/seed-advising.ts, test/advising/proposal-parse.test.ts, test/advising/ai-advisor.test.ts, test/advising/prompt-mapper.test.ts, test/advising/__snapshots__/prompt-mapper.test.ts.snap, test/fakes/advisor-program.ts
---

# Behavior — AI advisor (batch plan generation)

## What a counselor sees

On `/counselor` the dashboard shows a «تولید برنامه برای همهٔ واجد شرایط‌ها»
button when the actor is a counselor. Clicking it runs one synchronous batch and
returns a summary:

- `generated` — students whose plan was generated and applied;
- `failed` — one row per student that failed, with the reason;
- `remaining` — eligible students still left after this run.

If `remaining > 0`, the counselor clicks again; there is no scheduler, no
background job and no cross-click retry. A second click continues with the
remaining students instead of regenerating the first ten.

The owning counselor also gets a per-student «تولید برنامه با هوش مصنوعی»
button on `/counselor/students/[studentId]`, inside the plan editor and only
when the page is writable (`canWrite`). It runs the same single generate use
case: one button, pending state, a success line with the entry count, and the
Persian error message on failure. It is not shown to admin supervision.

The model is asked for one complete machine plan JSON
(`{"sessions":[…],"dayTotals":[…]}`) in every reply: each session carries
`day`, catalog `subject`, `minutes`, `tests` and optional `topic`/`pages`/`kind`;
`dayTotals` is mandatory. The plan must cover every day شنبه..جمعه, and each
day's session sums must equal `dayTotals` (minutes and tests) exactly. A reply
that fails JSON, schema, completeness or the sum cross-check is re-prompted with
an English+Persian validator message, up to `LLM_RETRY_ATTEMPTS` attempts inside
the same click; transport failures keep the adapter's own retry. An incomplete
week is rejected instead of replacing the student's existing week (the live
1-day-replacement bug).

Block [۸] «سرعت تست‌زنی» is derived from the latest karname (answered = total −
blank, plus the recorded percent) and renders only when karname rows exist.
The budget block [۳] carries a «نوع» column (بودجه | پایه) and hard rule M10
makes the profile goal operative: ترمیم takes foundation rows first, کنکور uses
M1 as-is, and «هر دو» splits dedicated sessions between foundation rows on weak
karname chapters [۴] and budget rows.
Blocks [۵] and [۷] stay declared-missing. `scripts/seed-advising.ts` seeds a
`ref-student` with a target exam (13 budget rows, 9 weights), a 9-subject
karname, a full free-time week and a target exam inside the week, so every
source-backed block renders for repeatable runs.

## Server log lines

Every generation emits one pino line with `service: "ai-advisor"`:

- `plan generation start` — studentId, counselorId, model;
- `plan generation succeeded` — durationMs, proposalId, entryCount;
- `plan generation failed` — durationMs, failureReason, errorType;
- `plan generation retry` — studentId, counselorId, attempt, maxAttempts;
- `plan generation batch start` / `plan generation batch done` — counselorId,
  counts, durationMs.

Prompt text and keys are never logged.

## Eligibility

A student is eligible when they have a karname exam with at least one budget
row. Students without target-exam data are skipped and never counted. Only the
counselor's own students are considered. A student who already has an `applied`
generation is considered done and is not picked again by the batch.

The batch covers at most 10 students per click, in chunks of 5. One student's
failure never aborts the run; the rest are still generated and the summary lists
the failure.

## What the student sees

The generated plan replaces the student's current weekly plan entries. The
student opens `/schedule` and sees the new entries (day, subject, minutes) with
non-zero «هدف تست» values per row and the totals line summing them; an existing
header's weekly test target is preserved. Each row's `note` (kind, topic,
pages) is stored in the DB but not rendered in the table yet (deferred Open
Question (a)); `chapterIds` stays `[]` (deferred (b)). A counselor can still edit
entries with the existing study-plan editor.

## Audit and failure

Every run appends a `StudyPlanProposal` row: `applied` rows record `appliedAt`
and the missing-data blocks; `failed` rows keep the last raw model output and a
reason. Rows are never mutated, so regeneration leaves the earlier history
intact. A model failure, an unparseable completion, an incomplete week or a
`dayTotals` sum mismatch after all retry attempts writes no plan rows, so the
student keeps the plan they had.

## Access

- Counselor: may generate plans for their own students.
- Admin: read-only supervision; no generation button and the use case refuses.
- Student: cannot generate.
- Operator: no plan scope.

## Configuration

The advisor reuses `OPENROUTER_API_KEY`, `OPENROUTER_BASE_URL`, `LLM_MODEL`,
`LLM_TIMEOUT_SECONDS` and `LLM_RETRY_ATTEMPTS` (validator retries per click,
minimum 1) and adds one cap, `LLM_MAX_TOKENS` (default 4096), sent as
`max_tokens` on every request.
