---
last_verified: 2026-12-09
source_files: src/modules/advising/application/support-ticket.ts, src/modules/advising/application/support-ticket.test.ts, src/modules/advising/application/admin-users.ts, src/modules/advising/domain/models.ts, src/modules/advising/domain/ports.ts, src/modules/advising/domain/capabilities.ts, src/modules/advising/domain/errors.ts, src/modules/advising/infrastructure/prisma-support-ticket-repository.ts, src/modules/advising/infrastructure/prisma-ticket-category-repository.ts, src/modules/advising/infrastructure/prisma-admin-users-repository.ts, src/modules/advising/presentation/ticket-schemas.ts, src/modules/advising/presentation/ticket-format.ts, src/modules/advising/presentation/messages.ts, src/server/container.ts, prisma/schema.prisma, prisma/migrations/20261208144944_add_support_tickets/migration.sql, prisma/migrations/20261209125733_add_ticket_assignment/migration.sql, scripts/seed-advising.ts, test/fakes/in-memory-support-tickets.ts, test/fakes/in-memory-ticket-categories.ts, test/fakes/admin-users.ts, src/app/(advising)/support/page.tsx, src/app/(advising)/support/support.read.ts, src/app/(advising)/support/support.vm.tsx, src/app/(advising)/support/support.view.tsx, src/app/(advising)/support/support.actions.ts, src/app/(advising)/support/_components/new-ticket-sheet.vm.tsx, src/app/(advising)/support/_components/new-ticket-sheet.view.tsx, src/app/(advising)/support/[ticketId]/page.tsx, src/app/(advising)/support/[ticketId]/ticket.read.ts, src/app/(advising)/support/[ticketId]/ticket.vm.tsx, src/app/(advising)/support/[ticketId]/ticket.view.tsx, src/app/admin/support/page.tsx, src/app/admin/support/support.read.ts, src/app/admin/support/support.vm.tsx, src/app/admin/support/support.view.tsx, src/app/admin/support/support.actions.ts, src/app/admin/support/[ticketId]/page.tsx, src/app/admin/support/[ticketId]/ticket.read.ts, src/app/admin/support/[ticketId]/ticket.vm.tsx, src/app/admin/support/[ticketId]/ticket.view.tsx, src/app/admin/support/categories/page.tsx, src/app/admin/support/categories/categories.read.ts, src/app/admin/support/categories/categories.actions.ts, src/app/admin/_components/catalog-configs.ts, src/app/admin/admin-nav.config.ts, src/app/(advising)/advising-nav.config.ts, src/app/_components/ticket-thread.vm.tsx, src/app/_components/ticket-thread.view.tsx, src/constants/test-ids.ts, src/modules/advising/domain/capabilities.test.ts, test/architecture.test.ts
---

# Behavior — support tickets

An in-app support channel between a ticket author (student or counselor) and
the support unit (admin or operator). Tickets and their message thread live in
Postgres; the actor's capability decides the scope, never a URL parameter.

## Author side (`/support`, `/support/[ticketId]`)

Capability `ticket:write` (student, counselor). The page lists only the actor's
own tickets — a foreign ticket id is a not-found page, not a permission error,
so existence never leaks. Columns: «عنوان»، «موضوع» (category label)، «وضعیت»
(Tag + text)، «آخرین بروزرسانی»، «عملیات». The status filter lives in the URL
(`?status=&page=`); an unknown status degrades to «همه» and a bad page to 1.

«تیکت جدید» opens a sheet with a required «موضوع پشتیبانی» Select (active
categories only), a title (5..120 chars) and a message (1..2000 chars). The
ticket is created `open` and the first message is written in the same
transaction. The detail page shows the title, status Tag, category label, the
thread, and a reply form; on a `closed` ticket the reply form is replaced by a
notice. An author reply on any non-closed ticket re-opens it (`open`).

## Support side (`/admin/support`, `/admin/support/[ticketId]`)

Capability `user:support` (admin, operator). The dashboard shows four stat cards
— «بدون پاسخ»، «در حال بررسی»، «پاسخ داده‌شده»، «بسته» — each a link applying
its status filter, and a table of every ticket (عنوان، موضوع، نویسنده + نقش،
وضعیت، آخرین بروزرسانی). Filters `status` and `q` (author name/username
contains) live in the URL and reach the database WHERE for both the rows and the
total. The detail page shows the thread, a reply form, and «شروع بررسی»
(`open | answered → in_review`) / «بستن تیکت» (any non-closed → `closed`) buttons
rendered only for legal transitions.

## Status lifecycle

`open → (in_review | answered) → closed`, written by the same call that appends
a message or by an explicit support transition, always guarded by the `from`
status the reader saw. A concurrent move updates 0 rows and becomes
`ConflictError`. `closed` is terminal: no reply, no transition. Support a reply
sets `answered` and `handledBy`; closing sets `closedAt`.

## Assignment to a counselor

The support unit can assign a ticket to any active counselor (`AssignTicketUseCase`,
capability `user:support`). On `/admin/support/[ticketId]` the assignment block
shows the author's own counselor («مشاور دانش‌آموز») with a one-click
«ارجاع به این مشاور» button (only when the author has one), a `Select` of active
counselors for «ارجاع به مشاور دیگر», the current «ارجاع‌شده به: <name>» and
«لغو ارجاع»; the whole block is hidden on a `closed` ticket. Assigning sets
`assignedCounselorId` + `assignedAt`, moves the ticket to `in_review` and records
`handledBy` = admin; re-assign overwrites the assignee and `assignedAt`;
unassign clears both but keeps the status and `handledBy` as history. A closed
ticket cannot be assigned and keeps its last assignment.

The assigned counselor reaches that one ticket without `user:support`: on
`/support` a counselor gets a second tab «ارجاع‌شده به من» (`?assigned=1`) that
lists only tickets where `assignedCounselorId === actor.id` (author rows
excluded), and the detail page lets them read the thread and reply. Their reply
sets `answered` and `handledBy` = counselor; the author's next reply re-opens it.
A counselor who is not the assignee gets `NotFoundError` on a foreign ticket
(no existence leak), and the assignee gains no admin transitions
(«شروع بررسی»/«بستن»). Students and support ignore `?assigned=1`.

## Categories (`/admin/support/categories`)

The category catalog (`TicketCategory`: unique `label`, `active`, `sortOrder`)
is seeded by `seedTicketCategories()` in `scripts/seed-advising.ts` (idempotent
upsert by label). The support unit creates, renames, reorders, retires and
reactivates categories through the shared `CatalogManager` pattern. There is no
delete: «کم» sets `active=false`, which removes it from the create-form option
list but keeps the label rendering on existing tickets (retroactive rename via
FK join). A duplicate label is `slug_conflict`; an empty/unknown/retired
`categoryId` on create is `category_invalid` → «موضوع پشتیبانی نامعتبر است».

## Mock seam

`UI_MOCK=1` swaps in `InMemorySupportTickets` and `InMemoryTicketCategories`
behind the same use cases and real domain types; `UI_MOCK_EMPTY=1` shows the
honest empty tables/zero stats, `UI_MOCK_FAIL=1` shows the read-failed states.
Production and the backend stage always use the Prisma adapters.

## Verification

```text
pnpm vitest run src/modules/advising/application/support-ticket.test.ts   exit 0 (17 tests)
pnpm vitest run src/modules/advising/presentation/messages.test.ts         exit 0 (new codes covered)
test/architecture.test.ts                                                  exit 0
```
