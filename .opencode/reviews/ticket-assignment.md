# Review: ticket-assignment

Round: 1 | Diff scope: working tree on top of 9159f80 — 29 modified + 5 untracked files (UI-mock stage + backend stage, uncommitted)

Skills loaded: `mro-code-review-checklist`, `mr-dan-architecture`, `mr-dan-frontend-debugging` (3, as named in the handoff; no other skills inventoried).

## Verdict

FAIL

Gate status: `approvals.ui` recorded (2026-12-09T17:00:00Z) — UI gate PASS. `approvals.manual_smoke` is null — the sole CRITICAL below is **gate-pending (human AC-12), not a code defect**. One HIGH code finding (missing negative-authz assert on the new assign gate, per the carried rule from `support-ticketing` round 2) must be fixed regardless.

## Checklist

| #   | Item                     | Verdict | Evidence                                                                            |
| --- | ------------------------ | ------- | ----------------------------------------------------------------------------------- |
| 1   | Correctness              | PASS    | `support-ticket.ts:220-256` (assign), `:149-167` (assignee read), `:177-201` (reply); closed→Forbidden at `:228`, from-guard in `prisma-support-ticket-repository.ts:245` (`updateMany where status=from` → ConflictError) |
| 2   | Acceptance evidence      | PASS    | AC-1..AC-11 each carry verify command + result in the plan; `test_exit_codes` in orchestrator JSON all exit 0 (AC-12 open by design). Raw `.opencode/reviews/ticket-assignment.tests.log` missing — see MEDIUM-1 |
| 3   | Security                 | PASS    | `assertSupport` (`support-ticket.ts:225`) before any assign write; `requireSessionUser()` in `support.actions.ts:56`; foreign/unassigned → `NotFoundError` (no existence leak, tested `support-ticket.test.ts:486-493`); `secret-audit` exit 0; no injection (Prisma parameterized) |
| 4   | Type safety              | PASS    | `pnpm typecheck` exit 0; no new `any`/unchecked casts in adapter — `toRole`/`toTicketStatus` guards preserved (`prisma-support-ticket-repository.ts:64,75`); only new cast in diff is the pre-existing `globalThis as unknown as` in container.ts |
| 5   | Test coverage            | FAIL    | **HIGH-1**: no negative-authz assert that a non-`user:support` actor gets `ForbiddenError` from `AssignTicketUseCase` — every assign test uses `actor: admin` |
| 6   | Project rules (AGENTS.md)| PASS    | Layers respected (application imports only ports; container-only wiring `container.ts:683,934`); page 37/23 lines ≤40; no `revalidatePath`/`revalidateTag` added; actions through `runAction`; no domain logic in views |
| 7   | Documentation            | PASS    | README `/support` + `/admin/support` entries updated with `?assigned=1` and the assign block; paths/params verified against code |
| 8   | Behavior doc freshness   | PASS    | `docs/behaviors/support-ticketing.md` + `roles-and-access.md`: `last_verified: 2026-12-09` (same day as diff), touched files added under `source_files` |
| 9   | Skills                   | PASS    | Checklist + architecture + frontend-debugging loaded and applied (triad, choke points, `state.ok`-only success, `useServerFormErrors` mapping checked) |
| 10  | Do NOT check (syntax/style/types/unit pass-fail) | N/A | Owned by oxlint/tsc/vitest; not reviewed here |

## Acceptance evidence

| Criterion | Verify command | Evidence present? | Verdict |
| --------- | -------------- | ----------------- | ------- |
| AC-1 (UI gate) | `manual:` human approval + screenshot | yes — chat approval 2026-12-09, `approvals.ui` timestamp; reported one-click bug fixed in Task A | PASS |
| AC-2 (migration) | `pnpm exec prisma migrate status && grep assignedCounselorId` | yes — exit 0, "Database schema is up to date!"; migration SQL matches schema (FK SetNull, index) | PASS |
| AC-3 (assign lifecycle) | `vitest -t "assign"` | yes — exit 0, 7 passed | PASS |
| AC-4 (assignee_invalid) | `vitest -t "assignee"` (messages.test) | yes — exit 0, 1 passed; app test covers student + unknown targets | PASS (admin-as-target not asserted — LOW-2) |
| AC-5 (assignee reply) | `vitest -t "assigned-reply"` | yes — exit 0, 1 passed | PASS |
| AC-6 (foreign → NotFound) | `vitest -t "assigned-scope"` | yes — exit 0, 1 passed incl. negative asserts | PASS |
| AC-7 (closed) | `vitest -t "assign-closed"` | yes — exit 0, 1 passed | PASS |
| AC-8 (assigned filter) | `vitest -t "assigned-filter"` | yes — exit 0, 1 passed; student ignore asserted, admin ignore not (LOW-3) | PASS |
| AC-9 (architecture) | `pnpm test architecture` | yes — exit 0, 16 passed | PASS |
| AC-10 (gates) | `pnpm typecheck && pnpm lint && pnpm test && pnpm build` | yes — all exit 0; 710 tests; `migrate status` 0; `secret-audit` 0 | PASS |
| AC-11 (docs) | `mro-doctor --docs` | yes — README + 2 behavior docs + contract doc present; doctor exit 1 = 446 pre-existing stale lines, unrelated (per handoff, not blocked) | PASS |
| AC-12 (manual smoke) | `manual:` 3 steps | **no — open, `approvals.manual_smoke` null** | GATE-PENDING (CRITICAL-1) |

## Review focus results (handoff §1-8)

1. **One-click leak fixed** — PASS. `ticket.vm.tsx:36-38`: `oneClick`/`unassign` are separate `useActionMutation(assignTicketAction)` states; `assignError = useServerFormErrors(assign.state, assignForm)` maps `fieldErrors` only onto `assignForm`. `assignAuthorError` renders only `error.message` (`ticket.view.tsx:143-147`), so `fieldErrors.counselorId` can never touch the Select. Select's required rule lives on its own `Form` (`ticket.view.tsx:158-162`) with the submit button inside it; the one-click button is outside any Form (`ticket.view.tsx:136`, `htmlType="button"`). No regression in the Select path.
2. **Authorization** — code PASS, test gap HIGH-1. `assertSupport` first line of `AssignTicketUseCase.execute`; counselor has `ticket:write` but not `user:support` (`capabilities.ts:68-75,76-87`); assignee read/reply only when `assignedCounselorId === actor.id`; `TicketStatsUseCase` still hard-requires `user:support` (`support-ticket.ts:289-293`); `?assigned=1` double-gated (`support.read.ts:29` + `support-ticket.ts:125-128`).
3. **Lifecycle** — PASS. assign open|in_review|answered→`in_review`+handledBy admin (test asserts); reply precedence support→assignee→author (`support-ticket.ts:194-200`); closed → Forbidden for assign (`:228`) and reply; unassign keeps status/handledBy (test asserts); `setAssignee` single transaction with from-guard (`prisma-support-ticket-repository.ts:238-261`).
4. **Schema/migration** — PASS. `schema.prisma:121,525-527,536` + migration SQL: nullable FK `ON DELETE SET NULL`, index, `TicketAssignee` back-relation; prior `add_support_tickets` migration untouched (git status shows only the new dir untracked); `migrate status` exit 0.
5. **Layer boundaries** — PASS. application→domain only; container wires `AssignTicketUseCase(ticketRepository, adminUsers)` (`container.ts:683,934`); pages 37/23 lines; no unchecked casts in touched adapter.
6. **Persian messages** — PASS. `messages.ts:42` `assignee_invalid` + `FIELD_FOR_CODE.counselorId` (`:80`); asserted in `messages.test.ts:32-38` including `fieldErrors`.
7. **Test honesty** — PASS on substance (asserts over the fake: status, handledBy, assignee, assignedAt, NotFound, Forbidden, Conflict); LOW-4 on the conflict case exercising the fake rather than the adapter.
8. **README/docs/contract** — PASS. `docs/contracts/ticket-assignment.md` mirrors the plan contract (signatures, errors, invariants, verify commands).

## Findings

### CRITICAL

- `.opencode/plans/ticket-assignment.orchestrator.json` → `approvals.manual_smoke: null` — two-gate rule: backend logic shipped at `review_level: full`, human smoke (AC-12) not approved. **Gate-pending, not a code defect** — smallest fix: human runs the 3 steps in `Manual Smoke Test Scenario` and the orchestrator records the `manual_smoke` timestamp; no code change.

### HIGH

- `src/modules/advising/application/support-ticket.test.ts:405-427` — the new `AssignTicketUseCase` mutation has zero negative-authz asserts: every call uses `actor: admin`, so the `assertSupport` gate (`support-ticket.ts:225`) is untested. This violates the carried rule from `support-ticketing` round 2 (negative-authz asserts per mutation) and leaves the contract line "ForbiddenError — no `user:support` on assign" without evidence. Smallest fix — one added block in the existing assign test:
  ```ts
  await expect(
    uc.assign.execute({ actor: counselorA, id: ticket.id, counselorId: counselorB.id }),
  ).rejects.toBeInstanceOf(ForbiddenError);
  await expect(
    uc.assign.execute({ actor: studentA, id: ticket.id, counselorId: counselorA.id }),
  ).rejects.toBeInstanceOf(ForbiddenError);
  ```

### MEDIUM

- `.opencode/reviews/ticket-assignment.tests.log` (referenced by orchestrator `test_log` and the handoff) — file does not exist; the only raw record is `.opencode/plans/ticket-assignment.log.jsonl` (exit codes, no output). Smallest fix: write the per-command test output to the declared path before round 2 so evidence is auditable.

### LOW

- `src/modules/advising/application/support-ticket.test.ts:528-531` — AC-8 says "students **and the admin** list ignore the param"; only the student case is asserted. Smallest fix: one line `await expect(uc.list.execute({ actor: admin, assigned: true }))` asserting `canManage === true` / support scope.
- `src/modules/advising/application/support-ticket.test.ts:413-421` — AC-4/contract name student, admin and unknown as invalid targets; the admin target is not asserted (same `role !== "counselor"` branch as student). Smallest fix: one `counselorId: admin.id` rejection alongside the student one.
- `src/modules/advising/application/support-ticket.test.ts:541-557` — the `assign-conflict` test drives the **fake's** `from` guard; the production guard is the Prisma `updateMany({where:{id,status:from}})` in `prisma-support-ticket-repository.ts:245`, which has no test. Smallest fix: note as accepted adapter-test gap (project has no adapter integration harness) or add one transaction test if a Prisma test harness appears later.
- `test/fakes/in-memory-support-tickets.ts:343-344,437-439` — mock-only: `seedAssigned` seeds `assignedCounselorId` but resolves `assignedCounselorName` via `nameOf`, and `u-karimi`/`u-ahmadi` are registered only inside `seedQueue` (`:383-384`); if the assigned tab seeds first, the UI shows the raw id (e.g. `u-karimi`) instead of the Persian name, and `demo-student-assigned` has no counselor so «مشاور دانش‌آموز» reads «بدون مشاور». Production uses the Prisma join, so demo-cosmetic only. Smallest fix: register the two counselors in `seedAssigned` (or at fake construction).

## Deferrals

- AC-12 manual smoke — reason: human must run the 3-step scenario; `approvals.manual_smoke` null — accepted by human? **unknown (pending)**.
- e2e + full test matrix — standing human waiver recorded in the plan (`## Tests (happy path only — standing human waiver: no e2e, main scenarios only)`); not re-flagged.
- `mro-doctor --docs` exit 1 (446 stale doc lines) — pre-existing baseline, unrelated to this feature per handoff; not blocking.

---

## Round 2

Round: 2 of 2 | Diff scope: working tree on top of 9159f80 (29 modified + 7 untracked; fix round added only `support-ticket.test.ts` +34 lines, `test/fakes/in-memory-support-tickets.ts`, plan evidence, `tests.log` — no production source changed since round 1)

Skills loaded: `mro-code-review-checklist` (already loaded this session, per handoff).

### Checklist delta (round-1 findings re-verified)

| Round-1 finding | Status | Evidence |
| --- | --- | --- |
| HIGH-1 — no negative-authz assert on assign gate | **RESOLVED** | `support-ticket.test.ts:406-421`: counselor + student actors → `ForbiddenError` on `uc.assign.execute` against a real created ticket; comment at `:405`. Asserts the actual `assertSupport` gate (`support-ticket.ts:225`), not a side effect. Covered by `-t "assign"` (7 passed) and the 20-test targeted run. |
| MEDIUM-1 — missing `.opencode/reviews/ticket-assignment.tests.log` | **RESOLVED** | File created (1707 B): full gate table (typecheck/lint/test/build/migrate status = 0, 711 tests), fix-round reruns (targeted 2 files/20 tests = 0, architecture 16 = 0), per-AC slices, deferral note. Honest about being a consolidated record, not one session. |
| LOW-1 — admin `?assigned=1` ignore unasserted | **RESOLVED** | `support-ticket.test.ts:550-553`: `list({actor: admin, assigned: true})` → `canManage === true` and full queue contains the counselor-authored row (support scope, not narrowed). |
| LOW-2 — admin-as-target unasserted | **RESOLVED** | `support-ticket.test.ts:434-436`: `counselorId: admin.id` → `ValidationError` (same `role !== "counselor"` branch as the `assignee_invalid` message assert at `:431`). |
| LOW-3 — conflict test exercises fake, not adapter | **RESOLVED (accepted deferral)** | Comment `support-ticket.test.ts:556-558` names the production guard (`updateMany({where:{id,status:from}})` in `prisma-support-ticket-repository.ts:245`) and records "adapter-test gap, no Prisma harness". |
| LOW-4 — mock assigned tab shows raw counselor id | **RESOLVED** | `in-memory-support-tickets.ts:335-343`: `seedAssigned` registers `u-karimi`/`u-ahmadi` before seeding and gives `demo-student-assigned` counselor `{u-karimi, نگار کریمی}` — `nameOf` resolves Persian names and the one-click block renders in the demo. Idempotent `set`, no test impact (demo flag off in unit tests). |
| CRITICAL — `approvals.manual_smoke` null | **OPEN (gate-pending)** | `orchestrator.json` still `manual_smoke: null`; `ui: 2026-12-09T17:00:00Z` recorded. Human's AC-12, not a code defect. |

Plan/evidence upkeep: AC-3 and AC-8 evidence lines now cite the new asserts; AC-10 corrected to 711 tests; `test_exit_codes` includes the targeted run (exit 0). AC-12 remains `[ ]`.

### Checklist (round 2)

| # | Item | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | Correctness | PASS | Fix diff is test-only + demo fake; no production behavior changed since round 1 |
| 2 | Acceptance evidence | PASS | AC-1..AC-11 have command+result; raw test log now exists at the declared path |
| 3 | Security | PASS | untouched since round 1 (authz asserts now also prove the gate) |
| 4 | Type safety | PASS | `typecheck` exit 0 after fix round |
| 5 | Test coverage | PASS | HIGH-1 resolved: every new authz branch has a negative assert |
| 6 | Project rules | PASS | no layer/rule change in fix diff |
| 7 | Documentation | PASS | plan evidence + `tests.log` updated; README untouched and still accurate |
| 8 | Behavior doc freshness | PASS | `last_verified: 2026-12-09` still >= diff date |
| 9 | Skills | PASS | `mro-code-review-checklist` applied |
| 10 | Do NOT check | N/A | syntax/type/unit pass-fail owned by tools |

### New findings

None. No round-1 PASS was broken by the fix diff.

### Deferrals

- AC-12 manual smoke — `approvals.manual_smoke` null — accepted by human? **unknown (pending)**; sole blocker.
- e2e + full matrix — standing human waiver recorded in the plan — accepted: yes.
- `mro-doctor --docs` exit 1 — 446 pre-existing stale-doc lines from older features (baseline debt, not this feature) — accepted in round 1.
- Adapter-level `from`-guard test — no Prisma harness in project; documented at `support-ticket.test.ts:556-558`.

### Final verdict

**FAIL** — gate-pending only: the sole remaining CRITICAL is the human's `approvals.manual_smoke` (AC-12). Zero code findings. On receipt of the recorded smoke timestamp this review flips to PASS with no further code changes required.

Severity counts (round 2): **CRITICAL 1 (gate-pending) · HIGH 0 · MEDIUM 0 · LOW 0**
