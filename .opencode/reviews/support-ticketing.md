# Review: support-ticketing

Round: 1 | Diff scope: working tree, 18 modified + 21 untracked files (whole feature uncommitted) | review_level: full | effort: full

Skills loaded: `mro-code-review-checklist`, `mr-dan-architecture` (handoff's `mr-dan-frontend-debugging` not loaded — no form/action bug under review; skill budget respected).

## Verdict

FAIL

Reason: `approvals.manual_smoke` is null in `.opencode/plans/support-ticketing.orchestrator.json` — two-gate rule fires (CRITICAL) — plus one HIGH (no e2e evidence at full effort) and five MEDIUMs.

## Gate check (two-gate rule)

- `approvals.ui` = `2026-12-08T14:10:00Z` → UI gate approved, OK.
- `approvals.manual_smoke` = `null` → **CRITICAL "Manual smoke test not approved"** — sign-off blocked regardless of the findings below.

## Checklist

| #   | Item                  | Verdict | Evidence                                                                                                                       |
| --- | --------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Correctness           | PASS    | lifecycle + `from` guards correct in `src/modules/advising/application/support-ticket.ts:176-220`; guard in `prisma-support-ticket-repository.ts:172-210` (single tx, ConflictError on 0 rows); scope never widened by URL (`support-ticket.ts:56-62`) |
| 2   | Acceptance evidence   | PASS    | all 16 `[x]` ACs carry verify command + exit code in plan lines 224-234, 409-413; spot-verified files/commands exist (loading/error files, TableFilter, no revalidatePath, 6× runAction, seed greps) |
| 3   | Security              | PASS    | every mutation: `requireSessionUser` + use-case capability (`support.actions.ts`, `categories.actions.ts:28-33`); foreign ticket → `NotFoundError` (`support-ticket.ts:148-151,171-175`); Prisma parameterized `contains`; secret-audit exit 0; no internal text in ActionState (`messages.ts:79-95`) |
| 4   | Type safety           | FAIL    | `prisma-support-ticket-repository.ts:58,62,76,78` — `as Role` / `as TicketStatus` casts where siblings use type guards (`toRole` in `domain/models.ts:23`, local `toStatus` in `prisma-review-request-repository.ts:52`). Fix: use `toRole` + add local `toTicketStatus` |
| 5   | Test coverage         | FAIL    | no test triggers the `from`-guard → `ConflictError` path (review focus 1); no negative authz test (student → status/category CRUD → ForbiddenError); AC-15's Persian message untested; no e2e spec/run at effort=full |
| 6   | Project rules         | PASS    | layers clean (application imports only domain/ports; container-only wiring); pages ≤40 lines (35/21/35/21/36); actions through `runAction`; no fixture import in any view; `test/architecture.test.ts` updated (capability map + triad counts) and green |
| 7   | Documentation         | PASS    | README routes/statuses/filters/nav entries added (diff lines 80-82, 245-248, 260-265) and match the code; contract exists; contract message-table inaccuracy recorded as MEDIUM-4 |
| 8   | Behavior doc freshness | PASS    | `docs/behaviors/support-ticketing.md` exists, `last_verified: 2026-12-08` = diff date, content matches diff; 3 touched files missing from `source_files` → LOW-5 |
| 9   | Skills                | PASS    | `mro-code-review-checklist` + `mr-dan-architecture` loaded and applied; handoff skill list honored (≤3)                               |
| 10  | Do NOT check          | N/A     | syntax/style/type/test-pass owned by lint/typecheck/vitest — not raised as findings (all exit 0 per implementer record)             |

## Acceptance evidence

| Criterion | Verify command | Evidence present? | Verdict |
| --------- | -------------- | ----------------- | ------- |
| AC-1 | `manual:` human approval + screenshot at UI gate | `approvals.ui=2026-12-08T14:10:00Z` exists, but plan tick still `[ ]` | PENDING (reconcile tick — LOW-6) |
| AC-2 | loading/error loop over 4 dirs | exit 0; files confirmed present | PASS |
| AC-3 | no useMemo + TableFilter grep | exit 0; re-verified: no useMemo, TableFilter in both views | PASS |
| AC-4 | `prisma migrate status` + schema grep | exit 0; migration `20261208144944_add_support_tickets` applied, FKs/indexes verified | PASS |
| AC-5 | `vitest -t "happy"` | exit 0; test at `support-ticket.test.ts:52` asserts open + stats | PASS |
| AC-6 | `vitest -t "reply"` | exit 0; `:70` asserts answered/handledBy/reopen | PASS |
| AC-7 | `vitest -t "closed"` | exit 0; `:124` asserts ForbiddenError both sides + `closedAt` (`:99`) | PASS |
| AC-8 | `vitest -t "scope"` | exit 0; `:142` asserts own-rows-only + foreign → NotFoundError | PASS |
| AC-9 | `vitest -t "filter"` | exit 0; `:162` asserts narrow + unfiltered total; adapter uses one `where` for rows and count (`prisma-support-ticket-repository.ts:144-155`) | PASS |
| AC-10 | `pnpm test architecture` | exit 0 (16 tests); capability map covers all 5 new pages | PASS |
| AC-11 | runAction + no revalidatePath grep | exit 0; re-verified: 6 runAction call sites, 0 revalidatePath, `router.refresh()` after success in both detail vms | PASS |
| AC-12 | `typecheck && lint && test && build` | exit 0 (orchestrator `test_exit_codes`) | PASS |
| AC-13 | `mro-doctor --docs` | exit 1 — ~477 pre-existing stale-doc lines from older features (known debt, handoff says do not block); doc + README themselves exist and are current | PENDING (deferral) |
| AC-14 | `manual:` two smoke runs | `approvals.manual_smoke` null | PENDING → **CRITICAL gate** |
| AC-15 | `vitest -t "category"` | exit 0; `:190` asserts ValidationError for unknown/retired; **Persian message text not asserted** (MEDIUM-5) | PASS (partial proof) |
| AC-16 | `vitest -t "category-crud"` | exit 0; `:222` asserts create/dup→SlugConflict/retire/reactivate + label survival | PASS |
| AC-17 | `prisma migrate status` + TicketCategory grep | exit 0; unique label + categoryId FK RESTRICT verified in migration.sql | PASS |
| AC-18 | seed greps | exit 0; `seedTicketCategories()` upsert-by-label + «سایر» verified in diff | PASS |
| AC-19 | NEW_CATEGORY + categories page + nav greps | exit 0; nav entries verified in `admin-nav.config.ts` diff | PASS |

Missing evidence artifact: `.opencode/reviews/support-ticketing.tests.log` (referenced by orchestrator + handoff) does not exist; gate evidence lives only in orchestrator `test_exit_codes` (LOW-7).

## Findings

### CRITICAL

- `.opencode/plans/support-ticketing.orchestrator.json:93` — `approvals.manual_smoke` is `null` while `review_level: full` and the diff touches backend logic — "Manual smoke test not approved". Green tests are not approval. Smallest fix: run the two steps in the plan's `Manual Smoke Test Scenario`, record the human smoke timestamp in `approvals.manual_smoke`, then re-run review round 2.

### HIGH

- `tests/e2e/` (absent spec) — effort is `full`, where the project's e2e command is expected, yet no `pnpm test:e2e` appears in `test_exit_codes` and no support spec exists among the 7 files in `tests/e2e/`. Five new routes (`/support`, `/support/[ticketId]`, `/admin/support`, `/admin/support/[ticketId]`, `/admin/support/categories`) have zero browser-level proof. Smallest fix: add `tests/e2e/support-ticketing.spec.ts` covering create → reply → status flow (reuse `access-control.spec.ts` patterns) and record `pnpm test:e2e` exit code.

### MEDIUM

- `src/modules/advising/application/support-ticket.test.ts` (whole file) — no test exercises the `from`-guard → `ConflictError` path that review focus 1 names: both the fake (`test/fakes/in-memory-support-tickets.ts:170-171,196-197`) and the adapter (`prisma-support-ticket-repository.ts:177,204`) implement it, nothing asserts it. Smallest fix: one test — read ticket, move status behind its back, then `addMessage`/`setStatus` with the stale `from` → `rejects.toBeInstanceOf(ConflictError)`.
- `src/modules/advising/application/support-ticket.test.ts` — no negative authorization tests: student → `UpdateTicketStatusUseCase` → `ForbiddenError`, student → `ManageTicketCategoriesUseCase.*` → `ForbiddenError`, and non-support → `TicketStatsUseCase` are unasserted (authorization is core logic per AGENTS test rules). Smallest fix: three `rejects.toBeInstanceOf(ForbiddenError)` asserts reusing `build()`.
- `src/modules/advising/infrastructure/prisma-support-ticket-repository.ts:58,62,76,78` — `row.author.role as Role` and `row.status as TicketStatus` are unchecked casts; sibling adapters use the domain type guard `toRole` (`domain/models.ts:23`, used at `prisma-user-repository.ts:131`) and local `toStatus` guards (`prisma-review-request-repository.ts:52`). Smallest fix: `toRole(row.role)` + a local `toTicketStatus(value: string): TicketStatus` with a four-member whitelist fallback.
- `docs/contracts/support-ticketing.md:44` — error table claims `invalid_input` → «موضوع پشتیبانی نامعتبر است», but `messages.ts:12,83-85` maps plain `invalid_input` to «اطلاعات وارد شده معتبر نیست» and gives title/content their own messages (`messages.ts:39-40`); only `category_invalid` shows the category text. Smallest fix: split the row — `category_invalid` → category message; `invalid_input` → generic (note title/content keyed variants).
- `src/modules/advising/application/support-ticket.test.ts:202-219` + `src/modules/advising/presentation/messages.test.ts` — AC-15's criterion includes the Persian error «موضوع پشتیبانی نامعتبر است», but the test asserts only the `ValidationError` class and `messages.test.ts` has zero coverage of the new codes (`conflict`/`title`/`content`/`category_invalid` — grep count 0). Smallest fix: one assert `toActionError(new ValidationError("category_invalid")).message` equals the Persian text.

### LOW

- `src/modules/advising/application/support-ticket.ts:177,212,311` — Persian messages passed to `ForbiddenError`/`ValidationError` are discarded by `toActionError` (`messages.ts:81-85` only honors `MESSAGES[code]` or `invalid_input`-keyed lookups), so users get the generic text; the arguments are dead code. Smallest fix: add MESSAGES keys (e.g. `status_transition`, `category_label`) and throw `ValidationError("status_transition")`, or drop the arguments.
- `docs/contracts/support-ticketing.md:46` — `conflict` wording «…تازه کنید» vs implementation «…تازه کنید و دوباره تلاش کنید» (`messages.ts:38`). Smallest fix: align the contract to the code.
- `src/modules/advising/domain/ports.ts:630` vs `src/modules/advising/application/support-ticket.ts:127` — port comment says `q` is "support side only", but `ListTicketsUseCase` passes `q` for the author scope too (harmless: always ANDed with `authorId`, and the author view exposes no `q` input). Smallest fix: correct the comment.
- `src/server/container.ts:910-914` — `buildTicketMock` docblock says it is "deleted once Stage Backend wires the Prisma adapter"; the backend is wired and the mock stays for `UI_MOCK=1`. Smallest fix: reword to "kept for the UI gate / dev mock".
- `docs/behaviors/support-ticketing.md:3` — `source_files` omits 3 touched files: `prisma/migrations/20261208144944_add_support_tickets/migration.sql`, `src/modules/advising/domain/capabilities.test.ts`, `test/architecture.test.ts`. Smallest fix: append them.
- `.opencode/plans/support-ticketing.md:223` — AC-1 still `[ ]` although `approvals.ui=2026-12-08T14:10:00Z` records the human UI approval; tick it with that timestamp as evidence or state why it is superseded.
- `.opencode/reviews/support-ticketing.tests.log` — referenced by orchestrator and handoff but missing; gate results exist only in `test_exit_codes`. Smallest fix: write the log from the recorded exit codes.

## Deferrals

- AC-1 (UI demo) — `approvals.ui` timestamp exists but plan tick not updated — accepted by human? unknown (LOW-6 asks for reconciliation)
- AC-13 (`mro-doctor --docs`) — exit 1 from ~477 pre-existing stale-doc lines of older features (documented debt; handoff instructs not to block) — accepted by human? yes (handoff)
- AC-14 (manual smoke) — not yet run; this is the CRITICAL gate above — accepted by human? no

## Known debt (not blocking)

- `mro-doctor --docs` exits 1 on pre-existing stale-doc lines (~477) from older features; `docs/plan/phases.md` phase 5.12 lists it as a gate, so AC-13 stays pending until that debt is cleared.

---

# Round 2

Round: 2 of 2 | Scope: fix-round delta only — gate check, round-1 findings, regressions. Round-1 PASSes on untouched files stand.
Skills: `mro-code-review-checklist` (loaded once, reused).

## Gate check

- `approvals.ui` = `2026-12-08T14:10:00Z` ✓
- `approvals.manual_smoke` = `2026-12-09T11:00:00Z` ✓ (AC-14 `[x]` with that evidence, plan line 236) → round-1 CRITICAL resolved, gate CLOSED.
- AC-1 `[x]` with `approvals.ui` evidence (plan line 223) → round-1 LOW-6 resolved.
- Evidence artifact `.opencode/reviews/support-ticketing.tests.log` now exists (full gate + round-1 fix re-runs + per-AC slices incl. `-t "conflict"`, `-t "authz"`) → round-1 LOW-7 resolved.

## Checklist delta

| #   | Item            | Round 1 | Round 2 | Evidence                                                                                                                          |
| --- | --------------- | ------- | ------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 2   | Acceptance ev.  | PASS    | PASS    | AC-1/AC-14 now ticked with approval evidence; AC-12 build re-verified post-fix: `pnpm build` → **exit 0** (my one targeted command; fix round had only re-run typecheck/lint/test) |
| 4   | Type safety     | FAIL    | **PASS** | `prisma-support-ticket-repository.ts:54-58` — `toTicketStatus` 4-member whitelist guard + `toRole(row.author.role)` (`:65,69,83`); zero `as Role`/`as TicketStatus` left |
| 5   | Test coverage   | FAIL    | **PASS** | `support-ticket.test.ts:257` conflict test (stale `from` on both `addMessage` and `setStatus` → `ConflictError`, real behavior via independent move); `:296` authz test (4 negative asserts: status/category create/list/stats → `ForbiddenError`); `messages.test.ts:14-31` asserts exact Persian for `category_invalid`/`title`/`content`/`status_transition`/`conflict`; e2e → deferral per human waiver |
| 1,3,6,7,8,9,10 | unchanged      | PASS/N/A | PASS/N/A | no fix-round change touched them; `git status` file set identical to round 1 + `messages.test.ts` + review artifacts; no CHANGELOG edit |

## Round-1 findings — resolution

| ID | Sev | Status | Verified at |
| -- | --- | ------ | ----------- |
| gate | CRITICAL | FIXED | `approvals.manual_smoke=2026-12-09T11:00:00Z` |
| e2e | HIGH | DEFERRED (human waiver) | see Deferrals |
| M-1 conflict test | MEDIUM | FIXED | `support-ticket.test.ts:257-293`, slice `-t "conflict"` exit 0 |
| M-2 negative authz | MEDIUM | FIXED | `support-ticket.test.ts:296-321`, slice `-t "authz"` exit 0 |
| M-3 casts → guards | MEDIUM | FIXED | `prisma-support-ticket-repository.ts:54-58,65,69,83` |
| M-4 contract table | MEDIUM | FIXED | `docs/contracts/support-ticketing.md:43-46` — `category_invalid` split from `invalid_input` (keyed variants noted) |
| M-5 Persian message test | MEDIUM | FIXED | `messages.test.ts:15-17` exact «موضوع پشتیبانی نامعتبر است» |
| L-1 dead messages | LOW | FIXED | coded `ValidationError("status_transition")`/`("category_label")` (`support-ticket.ts:212,311`) + keys `messages.ts:42-43`; closed-ticket arg dropped to plain `ForbiddenError()` (`:177`) — both routes now render the contract's message |
| L-2 contract wording | LOW | FIXED | `support-ticketing.md:46` matches `messages.ts:38` exactly |
| L-3 ports comment | LOW | FIXED | `ports.ts:631` — "always ANDed with the scope's WHERE" |
| L-4 container docblock | LOW | FIXED | `container.ts:911-913` — "kept for the UI gate / dev mock" |
| L-5 behavior source_files | LOW | FIXED | all 3 files present (`docs/behaviors/support-ticketing.md:3`) |
| L-6 AC-1 tick | LOW | FIXED | plan line 223 `[x]` |
| L-7 test log | LOW | FIXED | `.opencode/reviews/support-ticketing.tests.log` exists |

## Findings (new only)

### LOW

- `.opencode/plans/support-ticketing.orchestrator.json:34-36` — `acceptance` block still reads `confirmed: 16 / pending: 3` while the plan now has 18 `[x]` and 1 `[ ]` (only AC-13). Bookkeeping only, orchestrator-owned; update before recording `approvals.final`. Smallest fix: set `confirmed: 18, pending: 1`.

No new MEDIUM+ issue: fix diff introduces no behavior change beyond the two coded error keys (both asserted in `messages.test.ts`), no layer/contract regression, no threshold or test weakening (`git status` file set = round 1 + `messages.test.ts` + review artifacts).

## Deferrals

- **AC-13** — `mro-doctor --docs` exit 1 on ~477 pre-existing stale-doc lines from older features (debt not introduced by this feature; behavior doc + README themselves are current) — accepted by human? yes (handoff round 1).
- **e2e (round-1 HIGH)** — human explicitly waived in the original request: «نیازی به e2e test نیست، فقط سناریوی اصلی را تست بنویس» — no `pnpm test:e2e`, main-scenario covered by unit/integration slices instead — accepted by human? **yes** (explicit instruction).

## Final verdict (round 2)

**PASS** — severity counts: **CRITICAL 0 · HIGH 0 · MEDIUM 0 · LOW 1** (new bookkeeping-only item; all 12 round-1 findings resolved or human-deferred). Gate check closed (`approvals.ui` + `approvals.manual_smoke` present). Post-fix evidence: targeted vitest 12 tests exit 0, architecture 16 exit 0, `typecheck`/`lint`/`test` exit 0, `pnpm build` exit 0 (re-run by reviewer post-fix), migrate status exit 0, secret-audit exit 0. Remaining open: AC-13 on documented pre-existing doc debt.
