---
review_level: full
feature: support-ticketing
last_verified: 2026-12-08
---

# Contract — support-ticketing

Plan: [`.opencode/plans/support-ticketing.md`](../../.opencode/plans/support-ticketing.md)
Behavior: [`docs/behaviors/support-ticketing.md`](../behaviors/support-ticketing.md)

## Use cases (`src/modules/advising/application/support-ticket.ts`)

- `CreateTicketUseCase.execute({actor, title, content, categoryId}) → SupportTicket`
  - `actor` needs `ticket:write`; `title` 5..120, `content` 1..2000 after trim.
  - `categoryId` must reference an **active** category, else `ValidationError`
    (`category_invalid`).
- `ListTicketsUseCase.execute({actor, status?, q?, page?}) → {page: Page<SupportTicket>, canManage}`
  - author scope = `{kind:"author", authorId}`, support scope gated by `user:support`;
    a URL param never widens the scope.
- `GetTicketUseCase.execute({actor, id}) → {ticket, messages, canReply, canManage}`
  - a foreign ticket id is `NotFoundError` (no existence leak).
- `ReplyTicketUseCase.execute({actor, id, content}) → SupportTicket`
  - author reply → `open`; support reply → `answered` + `handledBy`; on `closed` → `ForbiddenError`.
- `UpdateTicketStatusUseCase.execute({actor, id, to}) → SupportTicket`
  - `user:support` only; `open | answered → in_review`, any non-closed → `closed`
    (`closedAt` set); illegal move → `ValidationError`.
- `TicketStatsUseCase.execute({actor}) → {open, in_review, answered, closed}`
  - `user:support` only.
- `ListActiveTicketCategoriesUseCase.execute() → TicketCategory[]`
  - any signed-in user; active only, ordered by `sortOrder`, `label`.
- `ManageTicketCategoriesUseCase` (`user:support` only)
  - `list(actor, {page?, pageSize?, q?, active?}) → Page<TicketCategory>`
  - `create(actor, {label, sortOrder?}) → {id}`
  - `update(actor, {id, label, sortOrder?}) → {id}`
  - `retire(actor, id)`, `reactivate(actor, id)`

## Errors

| Code | Cause | Persian message |
|---|---|---|
| `forbidden` | no capability, foreign ticket where ownership is required, reply on `closed` | `دسترسی به این عملیات مجاز نیست` |
| `not_found` | unknown ticket id (also foreign author id) | `موردی یافت نشد` |
| `category_invalid` | empty select, unknown or retired category | `موضوع پشتیبانی نامعتبر است` |
| `invalid_input` (`title`/`content`/`status_transition`/`category_label` keys) | title/content bounds, illegal status transition, bad category label | `اطلاعات وارد شده معتبر نیست` (keyed variants: title/content/status/label) |
| `slug_conflict` | duplicate category label | `این شناسه یا برچسب قبلاً ثبت شده است` |
| `conflict` | concurrent status move (`from` guard updated 0 rows) | `این مورد هم‌زمان تغییر کرد؛ صفحه را تازه کنید و دوباره تلاش کنید` |

Server Actions map them through `messages.ts` into `ActionState.error`; internal
text never reaches the client.

## Invariants

1. **Scope** — the author scope returns only `authorId === actor.id`; support is
   gated by `user:support`; a URL param can never widen it. Foreign ticket →
   `NotFoundError`.
2. **Lifecycle** — status changes only through `ReplyTicketUseCase` /
   `UpdateTicketStatusUseCase` legal transitions with a `from` guard; `closed`
   accepts nothing.
3. **Filters** — `status`/`q` are URL → use case → DB WHERE for both the slice
   and the total; absent args return the unfiltered result.
4. **Categories** — a category is only ever retired, never deleted. A retired
   category cannot be chosen for a new ticket but keeps rendering its label on
   existing tickets through the FK join (rename is retroactive).

## Acceptance

AC-1..AC-19 in the plan. Verification evidence is recorded in the plan file.
