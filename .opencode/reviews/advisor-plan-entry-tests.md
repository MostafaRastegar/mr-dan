# Review — advisor-plan-entry-tests (۵.۱۲)

Round: 1 of 2 | Diff scope: `git diff HEAD` — 15 changed files (commit baseline
`1555aa6`), no untracked source (only plan/log artifacts).

Skills loaded: `mro-code-review-checklist` (mandatory) +
`mr-dan-architecture` (via `mro-project-stack`, already in context).
Evidence: `.opencode/reviews/advisor-plan-entry-tests.tests.log`
(typecheck=0, lint=0, test=0 88f/623t, build=0, migrate status=0 11,
architecture=0 16t, focused proposal-parse=15 ai-advisor=15 prompt-mapper=6,
snapshot regenerated once + stable on rerun, writes-grep clean). Selector
check (reviewer-run, no gate re-run): every AC `-t` matches real titles —
`-t "apply"` (:254,:292), `-t "no write"` (:319,:347,:362,:392),
`-t "batch"` (:554,:582,:604,:623), `-t "retry"` (:427,:465).

## Verdict

CHANGES REQUIRED — 0 CRITICAL · 1 HIGH · 1 MEDIUM · 4 LOW (CRITICAL = 0).

## Checklist

| # | Item | Verdict | Evidence |
| - | ---- | ------- | -------- |
| 1 | Correctness | FAIL | AC-10 unreachable: totals line reads header `plan.testsTarget`, generation never sets it (HIGH-1). Parser rules 1–5 below PASS. |
| 2 | Acceptance evidence | PASS | Test log records the full gate + focused counts; all `-t` selectors match ≥1 real test title; contract has per-item `verify:`. |
| 3 | Security | PASS | No guard/auth code in the diff; `assertCounselorOfStudent` untouched; model output flows only through bounded zod parse; no secrets. |
| 4 | Type safety | PASS | typecheck=0, lint=0 recorded; no `any`/casts/suppressions in the diff. |
| 5 | Test coverage | PASS | 15 parser tests (fields, Persian/Arabic digits, optional→null, duplicates, 1-day bug, out-of-range, missing dayTotals/tests, both M9 messages), apply/no-write/retry/batch behavior tests, snapshot assertion of the five new spec fields. |
| 6 | Project rules (AGENTS) | PASS | No migration, no new env/dependency; Persian only in messages/note values, no Persian identifiers; architecture 16t green. |
| 7 | Documentation | FAIL (via HIGH-1) | README + behavior doc claim «the totals line summing them» — same unmet claim as HIGH-1; see also LOW-1 (note phrasing). |
| 8 | Behavior doc freshness | FAIL (MEDIUM-1) | `last_verified: 2026-12-03` fresh, but `source_files` omits 2 touched files. |
| 9 | Skills | PASS | checklist + architecture/data-model rules applied; no AGENTS conflict. |
| 10 | Do NOT check | N/A | lint/typecheck/unit pass-fail taken from the recorded gate. |

## Focus review (reviewer findings)

1. **Parser correctness — PASS.** Days resolve via `DAY_INDEX`+`normalizeLabel`
   (`proposal-parse.ts:186,:163-165`): order irrelevant (sessions keyed by
   index), duplicate `(day,subject)` collapses to last (test :165), unknown day
   name → row dropped → the 7-day completeness loop (`:216-218`) rejects the
   week, so a stray/typo day can never bypass completeness. M9 cross-check
   per day for minutes **and** tests (`:227-238`) with the per-day Persian
   messages (constants exported, contract strings match AC-3/4 verbatim).
   Digit normalization for `tests`/`pages` rides the pre-parse
   `toAsciiDigits` pass (test :132 pins `٣٠`/`۱۰۵`/`١١٢`); `fa()` re-renders
   Persian digits in the note (test :123). Zod strictness: default **strip**
   (unknown fields tolerated) — not stated anywhere (LOW-3).
2. **Apply mapping — PASS.** `testsTarget: entry.testsTarget`, `note:
   entry.note`, `chapterIds: []` only inside `replacePlanEntries`
   (`prisma-study-plan-repository.ts:230-232`); `ProposedEntry`/`ReplacePlanInput`
   extended in domain (`models.ts:689-692`, `ports.ts:583-584`) without external
   imports. Note composition is deterministic `[kind — ]topic، ص from–to`
   (`proposal-parse.ts:120-139`); identifiers English.
3. **Transactional safety — PASS.** All new validation throws inside the parser,
   before `replacePlanEntries`; `ai-advisor.ts` diff touches only
   `retryFeedbackFor` — the deferred LOW (proposal row written after the plan
   replace, outside try/catch) is **not regressed**, still deferred. No-write
   tests pin zero rows for incomplete week (:362) and dayTotals mismatch (:392).
4. **Prompt spec vs zod — PASS.** Demanded `tests` required in zod; optional
   `topic/pagesFrom/pagesTo/kind` optional in both; `kind` enum identical
   (`بودجه|پایه`); `dayTotals` mandatory in spec, required in `planSchema`;
   retry example JSON includes `tests`/`topic`/`kind`/`dayTotals` and the retry
   test asserts feedback contains `tests` + `dayTotals` (:427 block). Snapshot
   diff = exactly the spec block change, regenerated once.
5. **Layer invariants — PASS.** Architecture test green (16t); domain/ports
   touched files remain import-clean; `container.ts` diff only updates the
   `UI_MOCK` fake entries.
6. **Prior findings — no regression.** `.server.tsx` self-wiring fix intact
   (no `.server.tsx` in this diff); container comments intact; round-2 MEDIUM
   list now present in `source_files` (the new omission is a different,
   narrower gap → MEDIUM-1).
7. **Capability — PASS.** No role/guard changes; counselor-scoped generation
   unchanged.

## Acceptance evidence

| Criterion | Verify command | Evidence present? | Verdict |
| --------- | -------------- | ----------------- | ------- |
| AC-1 | `vitest run test/advising/proposal-parse.test.ts` | tests :97 (note+testsTarget), :132 (Persian digits); log proposal-parse=15 | PASS |
| AC-2 | same | test :158 → all 7 notes `null` | PASS |
| AC-3 | same | `INCOMPLETE_WEEK_MESSAGE` matches AC verbatim; test :190 | PASS |
| AC-4 | `ai-advisor.test.ts -t "no write"` | :362, :392 (failed proposal + zero writes); messages in `proposal-parse.ts:38-47` | PASS |
| AC-5 | `-t "apply"` | :254 asserts `testsTarget > 0`, `chapterIds.length === 0`, note `"بودجه — مشتق، ص ۱۰۵–۱۱۲"` | PASS |
| AC-6 | grep + `architecture.test.ts` | log: writes-grep clean; architecture=0 (16) | PASS |
| AC-7 | `prompt-mapper.test.ts` | 5-field + 7-day assertions added; snapshot diff = spec block; log: stable on rerun | PASS |
| AC-8 | `-t "batch"` | :554+:4 tests; retry test asserts `tests`/`dayTotals` in feedback | PASS |
| AC-9 | full gate | log: typecheck=0 lint=0 test=0(88f/623t) build=0 migrate=0 (11) | PASS |
| AC-10 | manual (orchestrator-owned) | not run yet; would show totals line **not** summing entries | **FAIL-prediction → HIGH-1** |

## Findings

### CRITICAL

- (none — `approvals.manual_smoke = null` is expected at this stage: AC-10 is
  orchestrator-owned after review, review_level `reviewed`; noted as the sign-off
  blocker, not a defect.)

### HIGH

- `src/modules/advising/application/study-plan.ts:116` + `src/modules/advising/infrastructure/prisma-study-plan-repository.ts:206-216` —
  the weekly totals line «هدف تست هفته» (`schedule-week.view.tsx:243-244`,
  sourced at `schedule-week.vm.tsx:91`) reads `plan.testsTarget` (the **header**),
  but `replacePlanEntries` upserts the header with only `studentId`/`counselorId`
  and never updates `testsTarget`, and `GetStudentStudyPlanUseCase` does not sum
  entry `testsTarget` (`study-plan.ts:116`: `testsTarget: plan.testsTarget`,
  while minutes *are* summed from entries at `:115`). So after an AI generation
  the rows show 30/90/… while the totals line shows the pre-existing header
  value (0 for a fresh student) — AC-10 ("the totals line sums them") cannot
  pass, and README (`README.md:105`) and `docs/behaviors/ai-advisor.md` both
  claim «the totals line summing them». — Smallest fix: inside the same
  `replacePlanEntries` transaction, upsert the header with
  `testsTarget: Σ entry.testsTarget` (one line in the `update`/`create` data),
  then amend the contract sentence "the plan-level `testsTarget` is preserved"
  in `docs/contracts/ai-advisor.md`. Alternative: sum entries at read time in
  `study-plan.ts:116` (`plan.testsTarget` stays for manual empty plans) — pick
  one; the first is one line and keeps the read path untouched.

### MEDIUM

- `docs/behaviors/ai-advisor.md:3` — `source_files` omits two files this diff
  touches: `test/advising/prompt-mapper.test.ts` and
  `test/advising/__snapshots__/prompt-mapper.test.ts.snap` (the doc already
  lists the sibling test files, so the omission is inconsistent with its own
  convention and defeats the freshness doctor for those files). — Smallest fix:
  append both paths.

### LOW

- `README.md:105` — «هر سطر ستون «هدف تست» و یادداشت مبحث/صفحات (`note`) را
  پر می‌کند» reads as if `note` is rendered; it is stored in the DB only
  (behavior doc and Open Question (a) say so). — Clarify: «…ستون هدف تست را پر
  می‌کند و مبحث/صفحات را در `note` پایگاه‌داده ذخیره می‌کند».
- `src/modules/advising/application/proposal-parse.ts:50-55` —
  `Number("")`/`Number("  ")` = 0, so a model emitting `"tests": ""` or
  `"pagesFrom": " "` is accepted as 0 instead of rejected. — Guard: reject
  empty/whitespace strings in `numericField` (`.refine(v => v.trim() !== "")`).
- `src/modules/advising/application/proposal-parse.ts` / contract — zod's
  default *strip* behavior for unknown session fields is not stated in code or
  `docs/contracts/ai-advisor.md` (review focus asks which it is). — One contract
  sentence: unknown fields are tolerated and stripped.
- `src/modules/advising/application/proposal-parse.ts:231` — a `dayTotals` entry
  missing for one day throws the *minutes-mismatch* message rather than an
  "dayTotals incomplete" message (the contract states `dayTotals` is mandatory).
  Behavior is correct; the message slightly misattributes the cause. — Optionally
  reuse `MALFORMED_PLAN_MESSAGE` when `totals === undefined`.

## Deferrals (unchanged from plan, human-agreed)

- AC-10 manual smoke — orchestrator-owned live demo after review; blocks final
  sign-off only — accepted by human? yes (stage design)
- Open Questions (a) note display, (b) chapter binding, (c) M7 advisory —
  documented in contract/behavior doc — accepted by human? yes (plan deferrals)
- Prior LOW: proposal audit row written after plan replace outside try/catch —
  still deferred, not regressed — accepted by human? yes (prior round)

---
SIGN-OFF: CHANGES REQUIRED — 0 CRITICAL, 1 HIGH, 1 MEDIUM, 4 LOW. Fix HIGH-1
(totals line sum) and MEDIUM-1 (two `source_files` paths); LOWs advisory.

---

## Round 2

Round: 2 of max 2 | verify-the-fix pass over the round-1 findings only.
Evidence: test log fix-round block — typecheck=0, focused 3 files/38 tests=0
(proposal-parse 17, ai-advisor 15, prompt-mapper 6), full suite=0 (88f/625t,
+2 tests = the two new ones), build=0. No targeted re-run needed (no evidence
contradicted the diff). Baseline for deltas: round-1 state (uncommitted on
`1555aa6`).

### Verdict

CHANGES REQUIRED → **SIGNED OFF (technical)**. Counts round 2: 0 CRITICAL ·
0 HIGH · 0 MEDIUM · 0 LOW.

### Fixes verified

| # | Round-1 finding | Verdict | Evidence |
| - | --------------- | ------- | -------- |
| 1 | HIGH-1 header sum | **CLOSED** | `prisma-study-plan-repository.ts`: `const testsTarget = input.entries.reduce((sum, entry) => sum + entry.testsTarget, 0)` — folds over **all** entries, no filter — applied on **both** branches (`create: { …, testsTarget }`, `update: { counselorId, testsTarget }`) inside the same `$transaction`. Read path `study-plan.ts:116` unchanged (`plan.testsTarget`) → the totals line now shows the generation's sum; apply test asserts `plan?.testsTarget === Σ entry.testsTarget` (`ai-advisor.test.ts:282-286`). Contract sentence amended (`testsTarget = Σ entry.testsTarget`, header = what the totals line reads). |
| 2 | MEDIUM-1 source_files | **CLOSED** | `docs/behaviors/ai-advisor.md` front matter now lists `test/advising/prompt-mapper.test.ts` and `test/advising/__snapshots__/prompt-mapper.test.ts.snap` (entries 31–32). |
| 3 | LOW-1 README phrasing | **CLOSED** | README now: «ستون «هدف تست» هر سطر پر می‌شود، مبحث/صفحات در `note` پایگاه‌داده ذخیره می‌شود (فعلاً در جدول نمایش داده نمی‌شود)» — column rendered, note DB-only, stated explicitly. |
| 4 | LOW-2 empty numeric strings | **CLOSED** | New parser test `proposal-parse.test.ts:275` «rejects empty or whitespace numeric strings» pins the rejection; it passes (17 parser tests), which by construction requires the refine (empty string would otherwise coerce to 0). |
| 5 | LOW-3 zod strip unstated | **CLOSED** | Contract now states: «Unknown session fields are tolerated and stripped by zod; a numeric field that is an empty/whitespace string is malformed, not `0`.» (one sentence covers LOW-3 + LOW-2's contract note). |
| 6 | LOW-4 missing dayTotals message | **CLOSED** | New test `proposal-parse.test.ts:265` «requires a dayTotals entry for every day»; contract states `dayTotals` mandatory; green in the focused run. |
| 7 | Untouched by design | **CONFIRMED** | `prompt-template.ts` and the golden snapshot diffs vs `1555aa6` are byte-identical to the round-1 diffs (8 lines each — the spec-block change only); M7 advisory line, the 7-day check message (AC-3 verbatim), and note composition (`بودجه — مشتق، ص ۱۰۵–۱۱۲` assertion) unchanged from round 1. |

### Round 2 counts and exit

CRITICAL = 0
· 0 CRITICAL · 0 HIGH · 0 MEDIUM · 0 LOW · new issues introduced: none.

### Remaining (not counted)

- AC-10 manual smoke — orchestrator-owned live demo after this round
  (`approvals.manual_smoke = null`); blocks final human sign-off only.
- Note (informational): the fix round re-ran typecheck/tests/build but not
  architecture/migrate status; the fix touched no schema or arch-scoped files
  beyond ones covered by the round-1 green run, so no contradiction.
