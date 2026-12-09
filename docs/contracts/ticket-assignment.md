---
feature: ticket-assignment
last_verified: 2026-12-09
source_files: src/modules/advising/application/support-ticket.ts, src/modules/advising/domain/models.ts, src/modules/advising/domain/ports.ts, src/modules/advising/infrastructure/prisma-support-ticket-repository.ts, src/modules/advising/presentation/ticket-schemas.ts, src/modules/advising/presentation/messages.ts, src/app/admin/support/support.actions.ts, src/server/container.ts, prisma/schema.prisma, prisma/migrations/20261209125733_add_ticket_assignment/migration.sql
---

# Contract: ticket-assignment

Admin assigns a support ticket to an active counselor. The author's own counselor
is offered for one-click assignment; any active counselor can be chosen. The
assignee reads and replies to that one ticket; the reply reaches the student.

## Signatures

- `AssignTicketUseCase.execute({ actor, id, counselorId: string | null }) → SupportTicket`
- `ListTicketsUseCase.execute({ actor, status?, q?, page?, assigned? }) → TicketQueueView`
- `ReplyTicketUseCase` / `GetTicketUseCase` signatures unchanged (authorization widened
  to the assignee).
- Port: `PrismaSupportTicketRepositoryPort.setAssignee({ id, from, to, handledBy,
  assignedCounselorId, assignedAt }) → SupportTicket`.
- Server Action: `assignTicketAction` (counselorId omitted = unassign) through `runAction`.

## Errors

- `ForbiddenError` — no `user:support` on assign; assign on `closed`; reply on `closed`.
- `NotFoundError` — unknown ticket; foreign / unassigned ticket for a counselor (no
  existence leak).
- `ValidationError("assignee_invalid")` — assign target not an existing `counselor`
  (student, admin, unknown id) → Persian «مشاور انتخاب‌شده معتبر نیست».
- `ValidationError("status_transition")` — unassign with no current assignee.
- `ConflictError` — stale `from` status on `setAssignee` (concurrent move updates 0 rows).

## Invariant 1 — assignee scope

A counselor reaches ONLY tickets where `assignedCounselorId === actor.id` (plus their
own authored tickets). The `?assigned=1` URL parameter can never widen it: students and
support ignore it, and the assigned list WHERE filters on `assignedCounselorId`.

## Invariant 2 — lifecycle

Assignment writes `status / handledBy / assignedCounselorId / assignedAt` in ONE
transaction guarded by the `from` status. Assign (from `open | in_review | answered`)
→ status `in_review`, `handledBy` = admin. Re-assign overwrites assignee + `assignedAt`.
Unassign clears assignee + `assignedAt`, keeps status and `handledBy`. `closed` accepts
no assignment and no reply; a closed ticket keeps its last assignment as history.

## Edge cases

- Assign target is student/admin/unknown → `assignee_invalid`.
- Re-assign overwrites `assignedCounselorId` + `assignedAt`.
- Unassign keeps status + `handledBy`.
- Ticket closed → assignment kept as history.
- Author replies after a counselor answer → `open`.
- Student with `?assigned=1` → param ignored (author list).
- Assignee reply → `answered`, `handledBy` = counselor.

## Verify

```text
pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "assigned-scope"
pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "assign"
pnpm vitest run src/modules/advising/application/support-ticket.test.ts
pnpm vitest run src/modules/advising/presentation/messages.test.ts -t "assignee"
```
