# Plan: ticket-assignment (ارجاع تیکت به مشاور)

Feature: the admin assigns a support ticket to a counselor. The author's own counselor
(`User.counselorId` on the ticket author) is shown on the ticket for one-click assignment,
but any active counselor can be assigned. The assigned counselor sees the thread on
`/support` and replies; the reply reaches the student as the ticket's answer. Minimal
change on top of the existing ticket system — no new module, no messaging system.

Prior findings: `.opencode/reviews/support-ticketing.md` (round 2 PASS). HIGH — missing
e2e spec; **superseded by the human's standing waiver** (recorded below). CRITICAL —
manual-smoke approval was null; since resolved (approvals.manual_smoke=2026-12-09T11:00:00Z).
Carried rule from the MEDIUM findings: every new negative authorization path gets an
explicit `rejects.toBeInstanceOf(...)` assert, and every new error code gets a Persian
entry in `messages.ts` covered by `messages.test.ts`.

Skills loaded: `mro-project-stack`, `mro-data-model`, `mr-dan-feature-workflow`,
`mr-dan-architecture`, `mr-dan-persistence`, `mr-dan-frontend`.
Not loaded (no match): `mr-dan-api` (no new HTTP route — Server Actions only),
`mr-dan-devops`, `mr-dan-testing-parity`, `mr-dan-rag`, `mr-dan-ingestion`.
No conflict with `AGENTS.md`.

**Standing test-scope waiver (for the reviewer):** the human waived e2e and the full
matrix for this feature — happy-path main scenarios only, no `pnpm test:e2e`. Do not
re-flag the absent e2e spec.

## Baseline (verified)

- `User.role` is a zod-validated string (`prisma/schema.prisma:74`); `User.counselorId`
  → `CounselorStudents` self-relation, `onDelete: SetNull` (`schema.prisma:100`),
  indexed (`@@index([counselorId])`, line 130). Verified present — no new role field needed.
- `SupportTicket` (line 515) + `SupportTicketMessage` (line 534) already exist with the
  committed migration `20261208144944_add_support_tickets` — **do not edit it**; a new
  migration is created.
- Statuses live once in `domain/models.ts` (`SUPPORT_TICKET_STATUSES`, labels) — extended,
  never duplicated. `TicketScope` (`ports.ts:624`) is `{kind:"author"} | {kind:"support"}`;
  `scopeFor` (`support-ticket.ts:56`) maps role → scope. This plan adds one member.
- Assignment Select source exists: `ListCounselorsUseCase` (`admin-users.ts:67`) →
  `AdminUsersRepositoryPort.listCounselors()` returning `AdminCounselorOption {id, username}`.
  Port comment: "Users who actually have students" — wrong filter for assignment (the admin
  may assign ANY active counselor), and it lacks `fullName`. Small widening (decision 6).
- Container: `advising.tickets` group (`container.ts:670-679`), mock branch
  `buildTicketMock` (`:915`), `CONTAINER_VERSION = 30` (`:367`).
- Fake store: `test/fakes/in-memory-support-tickets.ts` — `users` map `{fullName, role}`,
  `seed(scope)`, `inScope`, `from` guards → `ConflictError`. Needs `counselorId` +
  assignment seeding.
- Two-gate rule applies: Stage UI (mock) first, written human approval, then Stage Backend.

## Design decisions & trade-offs

1. **Module `src/modules/advising`** — reuses `Actor`, `Page<T>`, `hasCapability`,
   guards, `messages.ts`. No new module.
2. **Capabilities** — assignment (assign/unassign/re-assign) requires the existing
   `user:support` (admin + operator). No new capability row. The ASSIGNED counselor gets
   scoped access to that one ticket (read thread + reply) without `user:support`: no
   stats, no other tickets, no «شروع بررسی»/«بستن» transitions. Justification: the
   counselor's job is to answer; admin transitions stay with the support unit (minimal
   authority grant, matches the handoff recommendation).
3. **Data model** — `SupportTicket.assignedCounselorId String?` FK → `User`
   (`onDelete: SetNull`, matching the existing `counselorId` precedent: a deleted user
   clears the assignment), `assignedAt DateTime?`, `@@index([assignedCounselorId])` for
   the counselor's assigned-tickets WHERE. New back-relation
   `assignedTickets SupportTicket[] @relation("TicketAssignee")`. New migration
   `<ts>_add_ticket_assignment`; existing migration untouched.
4. **Lifecycle (`from` guards, writer writes status in the same call):**
   - assign (from `open | in_review | answered`) → status `in_review`,
     `handledBy = actor.id` (admin), `assignedCounselorId` + `assignedAt` set.
     NOT allowed from `closed` → `ForbiddenError`.
   - re-assign — same as assign; overwrites `assignedCounselorId` + `assignedAt`
     (no `already_assigned` error — keep minimal).
   - unassign — clears `assignedCounselorId` + `assignedAt`; status and `handledBy`
     unchanged (history preserved); not from `closed`, only while assigned.
   - assigned-counselor reply (any non-closed) → `answered`, `handledBy = counselor.id`.
   - author reply (any non-closed) → `open` (existing rule); on `closed` still forbidden.
   - admin transitions unchanged (`in_review` from `open|answered`; close any non-closed).
   - ticket closed → assignment REMAINS as history; no auto-clear (decision).
   - replyer precedence when one person is both author and assignee: support → assignee
     → author (assignee wins the `answered` side; author reply re-opens).
5. **Counselor surface — a tab on `/support`, not a new route (smaller change).**
   Option (a) wins: no new `page.tsx`/`loading.tsx`/`error.tsx` triad, no nav config or
   `NAV_ICONS` entry. URL `?assigned=1` (URL-filter invariant) selects scope
   `{kind:"assigned", counselorId}` for counselors; students never see the toggle and
   `assigned` is ignored for them; support keeps `/admin/support`. Detail access extends
   `GetTicketUseCase`/`ReplyTicketUseCase`: counselor may read/reply a ticket where
   `assignedCounselorId === actor.id` (foreign/unassigned → `NotFoundError`, no
   existence leak — same pattern as author scope). Assigned view adds a «نویسنده»
   (author name) column so the counselor knows who asked.
6. **Assignee list** — widen `listCounselors()` to ALL users with `role === "counselor"`
   and add `fullName` to `AdminCounselorOption` (`{id, username, fullName}`). Trade-off:
   the admin-users filter dropdown gains counselors with no students — harmless and
   arguably more correct; the port comment is updated. Reuse beats a new port.
7. **Author's counselor visibility** — `SupportTicket` domain model gains join-filled
   `authorCounselorId/authorCounselorName` and `assignedCounselorId/assignedCounselorName`
   (same idiom as `authorName`/`categoryLabel`): the admin detail shows
   «مشاور دانش‌آموز: <name>» with a one-click assign button (only when the author HAS a
   counselor), plus a `Select` of active counselors for «ارجاع به مشاور دیگر», the
   current «ارجاع‌شده به: <name>», and «لغو ارجاع».
8. **NO assignment column on the admin list table** (YAGNI): assignment lives on the
   detail page only; the list stays untouched (default; OQ-1).
9. **Server Actions only** (`src/app/admin/support/support.actions.ts` gains
   `assignTicketAction` through `runAction`); no new route handler.
10. **Notifications/scheduler/attachments: none — out of scope**; the project has no
    notification infrastructure, and none is added. The student sees the answer by
    opening the ticket (status «پاسخ داده‌شده»).

## Files

| Stage | File |
|---|---|
| UI | `src/modules/advising/domain/models.ts` — `SupportTicket` gains the 5 assignment/author-counselor fields |
| UI | `src/modules/advising/domain/ports.ts` — `TicketScope` gains `{kind:"assigned"; counselorId}`; `setAssignee` on the port; `listCounselors` comment |
| UI | `src/modules/advising/application/support-ticket.ts` — `AssignTicketUseCase`; scope/authorization deltas in `scopeFor`/`List`/`Get`/`Reply` |
| UI | `src/modules/advising/application/admin-users.ts` + `test/fakes/` fake + `prisma-user-repository.ts` — `listCounselors` widening + `fullName` |
| UI | `test/fakes/in-memory-support-tickets.ts` — `setAssignee`, `counselorId` in seeded users, seeded assigned rows, assigned scope filter |
| UI | `src/server/container.ts` — `tickets.assign` (+ mock branch); `CONTAINER_VERSION` 30 → 31 |
| UI | `src/app/admin/support/[ticketId]/ticket.read.ts` — also returns assignable counselors (`admin.listCounselors`) |
| UI | `src/app/admin/support/[ticketId]/page.tsx` + `ticket.vm.tsx` + `ticket.view.tsx` — assignment card (≤40-line page kept via read.ts) |
| UI | `src/app/admin/support/support.actions.ts` — `assignTicketAction` |
| UI | `src/app/(advising)/support/support.read.ts` + `page.tsx` + `support.vm.tsx` + `support.view.tsx` — counselor «ارجاع‌شده به من» tab (`?assigned=1`) |
| UI | `src/app/(advising)/support/[ticketId]/ticket.view.tsx` — reply form already driven by `canReply`; author tag renders automatically |
| UI | `src/modules/advising/presentation/ticket-schemas.ts` — `assignTicketSchema` |
| UI | `src/modules/advising/presentation/ticket-format.ts` — Persian labels («ارجاع‌شده به», «مشاور دانش‌آموز», «لغو ارجاع») + `parseTicketAssigned` |
| UI | `src/modules/advising/presentation/messages.ts` — `assignee_invalid` → «مشاور انتخاب‌شده معتبر نیست» |
| UI | `src/constants/test-ids.ts` — `SUPPORT_TICKET.ASSIGN_SELECT / ASSIGN_SUBMIT / UNASSIGN / ASSIGNED_TAB` |
| BE | `prisma/schema.prisma` + `prisma/migrations/<ts>_add_ticket_assignment/` |
| BE | `src/modules/advising/infrastructure/prisma-support-ticket-repository.ts` — explicit `select` with nested `author.counselor` + `assignedCounselor` joins, `setAssignee` (one transaction, `from` guard), assigned-scope WHERE |
| BE | `docs/contracts/ticket-assignment.md` |
| Docs | `README.md`, `docs/behaviors/support-ticketing.md`, `docs/behaviors/roles-and-access.md` |

## Stage UI (mock) — what is built

Data flows through the SAME `advising.tickets` use cases behind `UI_MOCK=1`
(`test/fakes/in-memory-support-tickets.ts`); no schema touch, no real write.

- **Admin detail** (`/admin/support/[ticketId]`): under the header a small assignment
  block — «مشاور دانش‌آموز: <name | بدون مشاور>» with a one-click «ارجاع به این مشاور»
  button (only when the author has a counselor); `Select` of active counselors
  (fullName, `notFoundContent` empty text) + «ارجاع» submit; current assignee
  «ارجاع‌شده به: <name>» + «لغو ارجاع». Hidden entirely when `closed`. The mock seeds
  one assigned and one unassigned ticket with an author-counselor link.
- **Counselor** (`/support`): role=counselor sees a two-tab scope («تیکت‌های من» /
  «ارجاع‌شده به من», URL `?assigned=1`); the assigned tab lists tickets assigned to the
  actor with author name; detail at `/support/[ticketId]` shows the thread + reply form
  (existing view, `canReply` now true for the assignee). Student view unchanged.
- Empty/loading/error states follow the existing routes (loading/error files exist;
  empty state text added for the assigned tab).

**Human demo checkpoint (blocking):** `UI_MOCK=1 pnpm dev` — admin detail assign/re-assign/
unassign controls and the counselor assigned tab demoed (RTL, 360px) — **written human
approval before Stage Backend starts.** The Stage-Backend swap is the adapter swap
(fake → Prisma), not a rebuild.

## Stage Backend — what changes

1. Schema + migration (decision 3): two nullable columns, FK `SetNull`, index,
   back-relation `TicketAssignee`. `pnpm prisma migrate dev --name add_ticket_assignment`.
2. `PrismaSupportTicketRepository`: `select` gains nested
   `author: { fullName, role, counselor: { fullName } }` +
   `assignedCounselor: { fullName }`; `list` WHERE gains
   `assignedCounselorId = scope.counselorId` for `{kind:"assigned"}`;
   `setAssignee` writes `assignedCounselId/assignedAt/status/handledBy` in ONE
   transaction with the `from` guard → `ConflictError` on a concurrent move.
   Row mapping uses a local `toTicketStatus` guard (prior-review rule, no unchecked casts).
3. Container: `tickets.assign = new AssignTicketUseCase(ticketRepository, adminUsersSource)`
   (mock branch too); `listCounselors` returns all counselors with `fullName`;
   `CONTAINER_VERSION` 31.

## Use cases (`application/support-ticket.ts`)

- `AssignTicketUseCase.execute({actor, id, counselorId: string | null})`:
  `user:support` else `ForbiddenError`; ticket exists else `NotFoundError`;
  `closed` → `ForbiddenError`; unassign requires a current assignee; target must exist
  with `role === "counselor"` (via `AdminUsersRepositoryPort.findById`) else
  `ValidationError("assignee_invalid")`; then `setAssignee` with
  `to = "in_review"` + `handledBy = actor.id` on assign, current status + nulls on unassign.
- `ListTicketsUseCase` input gains `assigned?: boolean`: honored only for counselor role
  → scope `{kind:"assigned", counselorId}`; `assigned` + admin → `ForbiddenError` is NOT
  needed (admin has `/admin/support`; param simply ignored for non-counselors).
- `GetTicketUseCase`: access = support scope OR `authorId === actor.id` OR
  `assignedCounselorId === actor.id`; else `NotFoundError` (no leak). `canReply` includes
  the assignee when not closed; `canManage` stays support-only.
- `ReplyTicketUseCase`: same access rule; `to` = `answered` + `handledBy = actor.id`
  for support OR assignee, `open` for the author.

## Contract: ticket-assignment

- Signatures: `AssignTicketUseCase.execute({actor, id, counselorId | null}) → SupportTicket`;
  `ListTicketsUseCase.execute({actor, status?, q?, page?, assigned?}) → TicketQueueView`;
  `ReplyTicketUseCase`/`GetTicketUseCase` signatures unchanged (authorization widened).
- Errors: `ForbiddenError` (no `user:support`, assign on closed, reply on closed),
  `NotFoundError` (unknown ticket, foreign/unassigned ticket), `ValidationError`
  (`assignee_invalid`, `status_transition` for unassign-without-assignee),
  `ConflictError` (stale `from` on `setAssignee`).
- Invariant 1 (assignee scope): a counselor reaches ONLY tickets where
  `assignedCounselorId === actor.id` (plus their own); the URL can never widen it.
  — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "assigned-scope"`
- Invariant 2 (lifecycle): assignment writes `status/handledBy/assignedCounselorId/assignedAt`
  in one transaction with a `from` guard; `closed` accepts no assignment and no reply.
  — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "assign"`
- Edge cases: assign target is student/admin/unknown → `assignee_invalid`; re-assign
  overwrites assignee + `assignedAt`; unassign keeps status + `handledBy`; ticket closed
  → assignment kept as history; author replies after counselor answer → `open`;
  student with `?assigned=1` → param ignored (author list).
  — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts`
- review_level: **full** (migration + authorization surface + new action contract).
  Contract doc `docs/contracts/ticket-assignment.md` written at implementation.

## Manual Smoke Test Scenario

1. `pnpm dev`; admin opens a student ticket → assigns the shown «مشاور دانش‌آموز» →
   status Tag becomes «در حال بررسی» and «ارجاع‌شده به: <name>» appears.
2. Log in as that counselor → `/support` → «ارجاع‌شده به من» → open the ticket → reply.
3. Log in as the student → ticket shows the counselor's message and Tag «پاسخ داده‌شده».
- verify: `manual: run steps 1–3 and confirm the assignment + reply flow end to end` (AC-12, manual)

## Tests (happy path only — standing human waiver: no e2e, main scenarios only)

`src/modules/advising/application/support-ticket.test.ts` over the in-memory fake, one
chained scenario + scope cases: admin assigns the author's own counselor → `in_review`,
`handledBy` = admin, assignee visible to the counselor's `get`; admin assigns a DIFFERENT
counselor; re-assign changes `assignedCounselorId` + `assignedAt`; unassign clears them
keeping status; assigned counselor `get` → thread visible, `reply` → `answered` +
`handledBy` = counselor, author `get` sees the message, author reply → `open`;
non-assigned counselor `get`/`reply` foreign ticket → `NotFoundError`; assign on closed →
`ForbiddenError`; target student/unknown → `ValidationError("assignee_invalid")` with
the Persian message asserted via `messages.test.ts`; counselor `list` with
`assigned: true` returns only assigned rows; stale `from` → `ConflictError` (one assert,
per prior review). Architecture test stays green.

## Acceptance Criteria

- [x] AC-1 [ui]: When the UI gate is demoed with `UI_MOCK=1 pnpm dev`, the admin detail shows «مشاور دانش‌آموز», the assignee Select, the current «ارجاع‌شده به» and «لغو ارجاع» (hidden on closed), and a counselor sees «ارجاع‌شده به من» on `/support` with reply access — all through the real use cases behind fakes. — verify: `manual: written human approval + screenshot recorded at the UI gate` — evidence: human approved the UI gate in chat 2026-12-09, with one reported bug (one-click assign leaking a Select field error, fixed in Task A).
- [x] AC-2 [backend]: When the migration runs, `SupportTicket` gains `assignedCounselorId` (FK, `SetNull`), `assignedAt`, the assignee index and the `TicketAssignee` back-relation, and `migrate status` reports no drift. — verify: `pnpm exec prisma migrate status && grep -q assignedCounselorId prisma/schema.prisma` — evidence: migration `20261209125733_add_ticket_assignment` applied, `migrate status` exit 0 "Database schema is up to date!", grep matched.
- [x] AC-3 [backend]: When admin assigns the author's own counselor or another counselor, the ticket becomes `in_review` with `handledBy` = admin and the assignee + `assignedAt` stored; re-assign overwrites both, unassign clears both keeping status. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "assign"` — evidence: exit 0, 7 passed / 10 skipped; the assign test also asserts counselor and student actors are `ForbiddenError` (round-1 HIGH-1).
- [x] AC-4 [backend]: When the assign target is not an existing counselor (student, admin, unknown id), the action returns the Persian error «مشاور انتخاب‌شده معتبر نیست» (`assignee_invalid`). — verify: `pnpm vitest run src/modules/advising/presentation/messages.test.ts -t "assignee"` — evidence: exit 0, 1 passed / 2 skipped (dedicated `assignee_invalid` test).
- [x] AC-5 [backend]: When the assigned counselor opens their assigned ticket, the thread is readable and their reply flips the ticket to `answered` with `handledBy` = counselor; the student then sees the message and their reply re-opens it to `open`. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "assigned-reply"` — evidence: exit 0, 1 passed / 16 skipped.
- [x] AC-6 [backend]: When a counselor who is NOT the assignee opens or replies to a foreign ticket, the result is `NotFoundError` (no existence leak); the assigned counselor gains no admin transitions. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "assigned-scope"` — evidence: exit 0, 1 passed / 16 skipped.
- [x] AC-7 [backend]: When admin tries to assign a `closed` ticket, the action fails with `ForbiddenError`; a closed ticket keeps its assignment as history. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "assign-closed"` — evidence: exit 0, 1 passed / 16 skipped.
- [x] AC-8 [backend]: When a counselor lists `/support?assigned=1`, only tickets assigned to them return (author rows excluded); students and the admin list ignore the param. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "assigned-filter"` — evidence: exit 0, 1 passed / 16 skipped; now also asserts the admin's `assigned: true` stays support scope (`canManage === true`, full queue) — round-1 LOW-1.
- [x] AC-9 [backend]: While any ticket change is in the tree, the architecture test stays green (layers, triad, ≤40-line pages, capability-locked nav, no unchecked casts in the touched adapter). — verify: `pnpm test architecture` — evidence: exit 0, 16 passed.
- [x] AC-10: When the feature is complete, `pnpm typecheck && pnpm lint && pnpm test && pnpm build` are green. — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — evidence: all four exit 0; vitest 94 files / 711 tests passed.
- [x] AC-11: When the feature ships, README documents the assignment flow and the `assigned` param, `docs/behaviors/support-ticketing.md` + `roles-and-access.md` list the new source files and assignee scope, and `docs/contracts/ticket-assignment.md` exists. — verify: `node .opencode/scripts/mro-doctor.mjs --docs` — evidence: README, both behavior docs (last_verified 2026-12-09) and the new contract written; doctor `--docs` flags neither updated doc, but exits 1 on 446 pre-existing stale docs from other features (baseline condition, unrelated).
- [x] AC-12 [manual]: The three smoke steps in `Manual Smoke Test Scenario` show admin → counselor → student flow end to end. — verify: `manual: run the three steps in Manual Smoke Test Scenario` — evidence: human confirmed the three smoke steps in chat; approvals.manual_smoke=2026-12-09T20:30:00Z recorded by orchestrator

## Documentation impact

- `README.md` — routes/usage table: `/support` gains the counselor «ارجاع‌شده به من» tab
  (URL param `assigned` documented); `/admin/support/[ticketId]` gains the assignment
  controls. No new env/config key.
- `docs/behaviors/support-ticketing.md` — extend: the assignment lifecycle + new
  `source_files` (`AssignTicketUseCase` location, migration folder, admin detail triad,
  `assignTicketAction`, schema/format/messages deltas, fake + container).
- `docs/behaviors/roles-and-access.md` — add the assignee scope (assigned counselor =
  read + reply on that one ticket only; foreign ticket → not-found).
- `docs/contracts/ticket-assignment.md` — new, from the Contract section above.
- CHANGELOG (after final approval, one line): «ارجاع تیکت پشتیبانی: ادمین تیکت را به
  مشاور ارجاع می‌دهد و مشاورِ ارجاع‌شده پاسخ دانش‌آموز را می‌نویسد».

## Open questions (defaults stated)

1. **List-table indicator** — default: no «ارجاع‌شده به» column on `/admin/support`
   (YAGNI; detail page carries it). Ask the human at the UI gate.
2. **Assign from `answered`** — default: yes, status flips back to `in_review`
   (assignment means a counselor will now answer). Confirm at the gate.
