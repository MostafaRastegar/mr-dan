# Plan: support-ticketing

Feature: in-app support channel — students and counselors open tickets and talk to the
support unit (admin + operator). Author sees the ticket status; the support side gets a
dedicated dashboard page with stats (**بدون پاسخ / در حال بررسی / پاسخ داده‌شده / بسته**),
a table + filters, and reply. Human constraints: happy-path tests only, no e2e.

Prior findings: none (grep of `.opencode/reviews/` for ticket/پشتیبانی found nothing).

Skills loaded: `mro-project-stack`, `mro-data-model`, `mr-dan-feature-workflow`,
`mr-dan-architecture`, `mr-dan-persistence`, `mr-dan-frontend`, `mr-dan-form-design`.
Not loaded (no match): `mr-dan-api` (no new HTTP route — mutations are Server Actions),
`mr-dan-devops` (no env/docker change), `mr-dan-testing-parity` (no RAG surface).
No conflict with `AGENTS.md`.

## Baseline (verified)

- Roles live in `User.role` (string, zod-validated) + `src/modules/advising/domain/capabilities.ts`
  (`CAPABILITIES`, one row per role, default deny). Tickets must reuse this — no new role system.
- Closest precedent: `PlanReviewRequest` (`application/review-request.ts`,
  `prisma-review-request-repository.ts`) — scope object, status string lifecycle, stats port,
  `Page<T>` list. Statuses there are lowercase strings (`open | in_review | resolved`) → follow.
- Container mock pattern: `UI_MOCK=1` (`env.UI_MOCK && NODE_ENV !== "production"`) branches to
  `test/fakes/*`; `UI_MOCK_EMPTY=1` / `UI_MOCK_FAIL=1` demo empty/fail states. `CONTAINER_VERSION`
  must bump (currently 28).
- Table filters invariant (`.opencode/plans/table-filters.md`): filter state in the URL
  (`searchParams`) → use case → DB WHERE; no `useMemo` row filtering in any `.vm`.
- Data reads: use the `<x>.read.ts` idiom, **not** the self-wiring `*.server.tsx` the
  architecture-skill pitfall flags (`requests.server.tsx`).
- Nav is config: `advising-nav.config.ts` (`NAV_GROUPS`, roles locked to capability holders)
  + `admin-nav.config.ts` (`ADMIN_LINKS`); every href needs a `NAV_ICONS` entry.

## Design decisions & trade-offs

1. **Module: `src/modules/advising`**, not a new module — tickets reuse `Actor`, `Page<T>`,
   `hasCapability`, guards, `messages.ts`. A new module would duplicate the role machinery.
2. **Capabilities**: add ONE capability `ticket:write` (roles: `student`, `counselor` — the
   ticket authors). Support side reuses the existing `user:support` (admin + operator) —
   operator *is* the support unit per `capabilities.ts:45`. No new role row.
3. **Statuses**: `open | in_review | answered | closed` (lowercase strings, matching
   `PlanReviewRequest`). Persian labels + antd `Tag` colors (text always present, never
   colour alone): open «بدون پاسخ» · in_review «در حال بررسی» · answered «پاسخ داده‌شده» ·
   closed «بسته».
4. **Lifecycle (the stored-derivative rule)**: status is written by the same writer that
   adds the message, in one `$transaction` — never recomputed by a reader:
   - create → `open`
   - author reply (any non-closed status) → `open` (re-opens the queue)
   - support reply → `answered`, `handledBy = actor.id`
   - support «شروع بررسی»: `open | answered` → `in_review`
   - support «بستن تیکت»: any non-closed → `closed`, `closedAt` set
   - `closed` is terminal: no replies, no transitions (author cannot reply).
5. **Attachments: none** (default; OQ-1). No upload infrastructure exists; asking before
   inventing storage.
6. **Message thread, not a `response` column** — a conversation can go multiple rounds
   (`SupportTicketMessage[]`). Title is a short subject (required).
7. **Author cannot close own ticket, no auto-refresh** (defaults; OQ-2/OQ-3).
8. **Server Actions only** — no new route handler; the thin-route rule is not triggered.
9. **Where data lives**: tickets fully in Postgres (Prisma 7). Chroma untouched.

## Data model (Stage Backend — after UI gate)

```prisma
/// Support tickets: author (student/counselor) ↔ support unit (admin/operator).
/// Status lifecycle open → (in_review | answered) → closed is enforced in the
/// use cases with a `from` guard; the writer updates status in the same
/// transaction that appends the message.
model SupportTicket {
  id        String   @id @default(uuid())
  authorId  String
  author    User     @relation("TicketAuthor", fields: [authorId], references: [id], onDelete: Cascade)
  title     String   // 5..120 chars, zod-validated at the boundary
  status    String   @default("open") // open | in_review | answered | closed
  handledBy String?  // last support-side handler (admin/operator id)
  closedAt  DateTime?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  messages  SupportTicketMessage[]
  @@index([authorId, createdAt])
  @@index([status, createdAt])
}

model SupportTicketMessage {
  id        String        @id @default(uuid())
  ticketId  String
  ticket    SupportTicket @relation(fields: [ticketId], references: [id], onDelete: Cascade)
  authorId  String
  author    User          @relation("TicketMessageAuthor", fields: [authorId], references: [id], onDelete: Cascade)
  content   String        // 1..2000 chars
  createdAt DateTime      @default(now())
  @@index([ticketId, createdAt])
}
```

`User` gains two back-relations (`tickets SupportTicket[] @relation("TicketAuthor")`,
`ticketMessages SupportTicketMessage[] @relation("TicketMessageAuthor")`). Migration:
`pnpm prisma migrate dev --name add_support_tickets` then `pnpm prisma generate`.
No soft delete (project rule); cascade matches `Homework`/`PlanReviewRequest` ownership.

## Files

| Stage | File |
|---|---|
| UI | `src/modules/advising/domain/ports.ts` — `SupportTicketRepositoryPort`, `TicketListQuery`, `TicketScope`, `TicketStatus` (types only) |
| UI | `src/modules/advising/application/support-ticket.ts` — use cases (below); mock-backed in `UI_MOCK=1` |
| UI | `src/modules/advising/application/support-ticket.test.ts` — happy-path test (backend stage reuses it) |
| UI | `test/fakes/in-memory-support-tickets.ts` — fake store (list+detail+reply+stats, `empty`/`fail` options) |
| UI | `src/server/container.ts` — `advising.tickets` group `{create, list, get, reply, status, stats} \| null`; mock branch `buildTicketMock()`; `CONTAINER_VERSION` 29 |
| UI | `src/app/(advising)/support/` — `page.tsx` (≤40 lines, guard + awaited searchParams + read.ts) · `support.read.ts` · `support.vm.tsx` · `support.view.tsx` · `loading.tsx` · `error.tsx` · `support.actions.ts` |
| UI | `src/app/(advising)/support/_components/new-ticket-sheet.vm.tsx` + `.view.tsx` — «تیکت جدید» opens the shared `FormSheet` |
| UI | `src/app/(advising)/support/[ticketId]/` — `page.tsx` · `ticket.read.ts` · `ticket.vm.tsx` · `ticket.view.tsx` · `loading.tsx` · `error.tsx` |
| UI | `src/app/admin/support/` — `page.tsx` (stats cards + table) · `support.read.ts` · `support.vm.tsx` · `support.view.tsx` · `loading.tsx` · `error.tsx` · `support.actions.ts` |
| UI | `src/app/admin/support/[ticketId]/` — `page.tsx` · `ticket.read.ts` · `ticket.vm.tsx` · `ticket.view.tsx` · `loading.tsx` · `error.tsx` (thread + reply + «شروع بررسی»/«بستن تیکت») |
| UI | `src/app/_components/ticket-thread.view.tsx` (+ `.vm.tsx`) — shared thread list (author name + role tag + time + content), used by both detail routes |
| UI | `src/modules/advising/presentation/ticket-schemas.ts` (zod), `ticket-format.ts` (Persian labels/tag colors/status→URL values) |
| UI | `src/modules/advising/presentation/messages.ts` — Persian messages for `ticket_*` error codes |
| UI | `src/modules/advising/domain/capabilities.ts` — `ticket:write` for student + counselor |
| UI | `src/modules/advising/domain/errors.ts`/`models.ts` — `TicketNotFoundError` if needed; domain types |
| UI | `src/constants/test-ids.ts` — `SUPPORT_TICKET` registry entries |
| UI | `src/app/(advising)/advising-nav.config.ts` («پشتیبانی» in «حساب», capability `ticket:write`, roles student+counselor) · `src/app/admin/admin-nav.config.ts` («تیکت‌های پشتیبانی», capability `user:support`) · `NAV_ICONS` entries for `/support` and `/admin/support` |
| BE | `prisma/schema.prisma` + `prisma/migrations/<ts>_add_support_tickets/` |
| BE | `src/modules/advising/infrastructure/prisma-support-ticket-repository.ts` — explicit `select`, `$transaction` for create-with-message and reply-with-status |
| BE | `src/server/container.ts` — real wiring (UI_MOCK branch retained for unit tests) |
| BE | `docs/contracts/support-ticketing.md` (review_level `full`) |

## Stage UI (mock) — what is built

**Author side** (`/support`, `max-w-4xl`): list of the actor's own tickets — columns
عنوان، وضعیت (Tag)، آخرین بروزرسانی، عملیات (row link). Filter bar via shared `TableFilter`
(وضعیت `Select` + «اعمال»/«ریست»; label block-stacked above control) → URL `?status=&page=`.
Empty «هنوز تیکتی ثبت نکرده‌اید»، loading skeleton, error page. «تیکت جدید» button opens
`FormSheet` with title + content form. Detail `/support/[ticketId]`: title + status Tag +
thread (shared `TicketThread`) + reply form (reply hidden on `closed`, replaced by a notice).

**Support side** (`/admin/support`, `max-w-6xl`): four stat cards — بدون پاسخ، در حال بررسی،
پاسخ داده‌شده، بسته — each a real `Link` applying its status filter (counselor-dashboard
stat-card pattern). Table of all tickets: عنوان، نویسنده (name + role)، وضعیت، آخرین
بروزرسانی، عملیات. Filters: وضعیت `Select` + `q` (author name/username contains) via
`TableFilter` → URL `?status=&q=&page=`. Detail `/admin/support/[ticketId]`: thread +
reply form + status buttons (visible only for legal transitions per decision 4).

**Mock seam**: types are the real domain types; data flows through the same
`advising.tickets` use cases behind `UI_MOCK=1` → `test/fakes/in-memory-support-tickets.ts`;
`UI_MOCK_EMPTY=1` honest empties; `UI_MOCK_FAIL=1` read-failed state. No DB write, no
migration, no `prisma/schema.prisma` touch, no real Server Action execution path (actions
exist but resolve through the fake store in mock mode — the Stage-Backend swap is the
adapter, not a rebuild).

**Human demo checkpoint (blocking):** `UI_MOCK=1 pnpm dev` (+ `UI_MOCK_EMPTY=1`,
`UI_MOCK_FAIL=1`) → author and support pages demoed, RTL, 360px, all four states;
**written human approval** before Stage Backend starts.

## Stage Backend — what changes

1. Schema + migration (above).
2. `PrismaSupportTicketRepository` implements the port: `create` (ticket + first message,
   one transaction), `findById`/`listMessages`, `list` (WHERE status + author-name
   contains via join, `take/skip/orderBy updatedAt desc`, same WHERE for total),
   `addMessage` (message + status update + `handledBy`/`closedAt` in one transaction,
   `from` guard → `ConflictError` on a concurrent move), `stats` (group-by status).
3. Container: real wiring behind the same use cases; fakes stay for tests.

## Use cases (`application/support-ticket.ts`)

- `CreateTicketUseCase` — actor holds `ticket:write`; trims; title 5..120, content 1..2000.
- `ListTicketsUseCase` — `scopeFor(actor)`: `student`/`counselor` → `{kind:"author",
  authorId}`; `user:support` → `{kind:"support"}`; else `ForbiddenError`. Args:
  `status?: TicketStatus | "all"`, `q?: string`, `page`, `pageSize` (10).
- `GetTicketUseCase` — detail `{ticket, messages, canReply, canManage}`; author sees own
  only (`NotFoundError` for a foreign ticket — no existence leak); support sees all.
- `ReplyTicketUseCase` — author or support on own/non-closed ticket; next status per
  decision 4; support sets `handledBy`.
- `UpdateTicketStatusUseCase` — `user:support` only; legal transitions with `from` guard.
- `TicketStatsUseCase` — support scope; `{open, in_review, answered, closed}` counts.

## Contract: support-ticketing

- Signatures: `CreateTicketUseCase.execute({actor, title, content}) → SupportTicket`;
  `ListTicketsUseCase.execute({actor, status?, q?, page?}) → {page: Page<SupportTicket>,
  canManage: boolean}`; `GetTicketUseCase.execute({actor, id}) → TicketDetailView`;
  `ReplyTicketUseCase.execute({actor, id, content}) → SupportTicket`;
  `UpdateTicketStatusUseCase.execute({actor, id, to}) → SupportTicket`;
  `TicketStatsUseCase.execute({actor}) → TicketStats`.
- Errors: `ForbiddenError` (no capability / foreign ticket / closed reply), `NotFoundError`,
  `ValidationError` (title/content bounds), `ConflictError` (concurrent transition).
  Server Actions map them to `ActionState.error` via `messages.ts` — Persian, no internals.
- Invariant 1 (scope): the author scope returns only rows with `authorId === actor.id`;
  the support scope is gated by `user:support`; a URL param can never widen it.
  — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "scope"`
- Invariant 2 (lifecycle): status changes only through `ReplyTicketUseCase` /
  `UpdateTicketStatusUseCase` legal transitions with a `from` guard; `closed` accepts
  nothing. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "status"`
- Invariant 3 (filters): `status`/`q` are URL → use case → DB WHERE; no client row
  filtering; absent args return the unfiltered result. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "filter"`
- Edge cases: empty list → empty state; unknown `status` in URL → degrades to «همه»;
  bad `page` → 1; reply on closed → forbidden; concurrent double transition → second
  loses with `ConflictError`; empty `q` → no WHERE; author delete → tickets cascade.
  — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts`
- review_level: **full** — new tables + migration + authorization surface + new action
  contract (precedent: `admin-panel-catalog`, `exam-data-foundation`). Contract doc
  `docs/contracts/support-ticketing.md` written at implementation.

## Manual Smoke Test Scenario

1. `pnpm dev`; log in as a student → `/support` → «تیکت جدید» → submit «تیکتی آزمایشی» →
   the row appears with Tag «بدون پاسخ». Expected: ticket created, status visible.
2. Log in as operator → `/admin/support` → «بدون پاسخ» card shows 1 → open the ticket →
   reply → status becomes «پاسخ داده‌شده». Log back in as the student → the ticket detail
   shows the reply and the Tag «پاسخ داده‌شده».
- verify: `manual: run steps 1–2 and confirm the statuses on both sides` (AC-14, manual)

## Tests (happy path only — human constraint)

`src/modules/advising/application/support-ticket.test.ts`, one chained scenario over the
in-memory fake (vitest; no e2e): student creates (→ `open`) → support lists it and stats
show `open: 1` → support replies (→ `answered`, `handledBy` set) → author sees `answered`
and replies (→ `open`) → support closes (→ `closed`, `closedAt` set) → author reply on
closed → `ForbiddenError`; plus the scope and filter cases referenced by the contract.
No per-getter tests; no test that only re-proves the implementation. Architecture test
must stay green (`pnpm test architecture`).

## Acceptance Criteria

- [x] AC-1 [ui]: When the UI gate is demoed with `UI_MOCK=1 pnpm dev`, the author opens `/support`, sees the ticket table with status Tags and the «تیکت جدید» sheet, and the support opens `/admin/support` with the four stat cards, the table and its filters — all through the real `advising.tickets` use cases behind fakes, never a fixture import in a view. — verify: `manual: written human approval + screenshot recorded at the UI gate` evidence: human UI approval recorded by orchestrator, approvals.ui=2026-12-08T14:10:00Z
- [x] AC-2 [ui]: When `UI_MOCK_EMPTY=1` / `UI_MOCK_FAIL=1` are used, every support/author route shows the honest empty state / read-failed state, and `loading.tsx`/`error.tsx` exist beside each `page.tsx`. — verify: `bash -c 'for d in "src/app/(advising)/support" "src/app/(advising)/support/[ticketId]" "src/app/admin/support" "src/app/admin/support/[ticketId]"; do test -f "$d/loading.tsx" && test -f "$d/error.tsx" || exit 1; done'` evidence: ran the verify loop, exit 0 (all four routes have loading.tsx + error.tsx; empty/fail states via `readTicketList`/`readSupportQueue`/`readTicketDetail`).
- [x] AC-3 [ui]: No support/author table is client-filtered: no `useMemo` row filtering in the new `.vm.tsx` files, and filters are wired through `TableFilter` with labels block-stacked above their controls. — verify: `bash -c '! grep -rln "useMemo" "src/app/(advising)/support" src/app/admin/support --include="*.vm.tsx" && grep -rlq TableFilter "src/app/(advising)/support/support.view.tsx" src/app/admin/support/support.view.tsx'` evidence: ran the verify, exit 0 (no `useMemo` in any new vm; `TableFilter` present in both views, labels block-stacked via the shared component).
- [x] AC-4 [backend]: When the backend stage lands, the migration creates `SupportTicket` + `SupportTicketMessage` with the four statuses and cascading FKs, and `migrate status` reports no drift. — verify: `pnpm exec prisma migrate status && grep -q SupportTicket prisma/schema.prisma` evidence: `pnpm exec prisma migrate status && grep -q SupportTicket prisma/schema.prisma` → exit 0 (migration 20261208144944_add_support_tickets applied, schema up to date)
- [x] AC-5 [backend]: When a student creates a ticket, it is `open`, and the operator's dashboard stats count it under «بدون پاسخ». — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "happy"` evidence: `pnpm vitest run .../support-ticket.test.ts -t "happy"` → exit 0 (8 tests passed; created ticket is open and counted)
- [x] AC-6 [backend]: When the support unit replies, the status becomes `answered` with `handledBy` set, and when the author replies again it re-opens to `open`. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "reply"` evidence: `pnpm vitest run .../support-ticket.test.ts -t "reply"` → exit 0
- [x] AC-7 [backend]: When the support unit closes a ticket, `closedAt` is set and any further reply (author or support) is rejected with `ForbiddenError`. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "closed"` evidence: `pnpm vitest run .../support-ticket.test.ts -t "closed"` → exit 0
- [x] AC-8 [backend]: When a student lists or opens tickets, only their own rows appear (a foreign ticket id → `NotFoundError`); operator and admin see all tickets and can reply. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "scope"` evidence: `pnpm vitest run .../support-ticket.test.ts -t "scope"` → exit 0
- [x] AC-9 [backend]: When a status or `q` filter is set on `/admin/support`, the URL carries `status`/`q`, the adapter applies the WHERE to both the rows and the total, and absent args return the unfiltered result. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "filter"` evidence: `pnpm vitest run .../support-ticket.test.ts -t "filter"` → exit 0
- [x] AC-10 [backend]: While any ticket change is in the tree, the architecture test stays green (layers, triad, ≤40-line pages, capability-locked nav). — verify: `pnpm test architecture` evidence: `pnpm test architecture` → exit 0 (16 tests, layers/triad/≤40-line/capability-locked nav green)
- [x] AC-11 [backend]: When a mutation fires, it runs through `runAction` and returns `ActionState` with Persian messages via `messages.ts`; no `revalidatePath`, no domain logic in a view. — verify: `bash -c 'grep -rq "runAction" "src/app/(advising)/support/support.actions.ts" src/app/admin/support/support.actions.ts && ! grep -rn "revalidatePath" "src/app/(advising)/support" src/app/admin/support'` evidence: `bash -c 'grep -rq runAction ... && ! grep -rn revalidatePath ...'` → exit 0
- [x] AC-12: When the feature is complete, `pnpm typecheck && pnpm lint && pnpm test && pnpm build` are green. — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` evidence: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` → exit 0
- [ ] AC-13: When the feature ships, `docs/behaviors/support-ticketing.md` exists with current `source_files` and README documents the new routes, nav entries, statuses and filters. — verify: `node .opencode/scripts/mro-doctor.mjs --docs`
- [x] AC-14 [manual]: The two smoke runs in `Manual Smoke Test Scenario` show the status flowing both ways between author and support. — verify: `manual: run the two steps in Manual Smoke Test Scenario` evidence: human confirmed the two smoke steps in chat; approvals.manual_smoke=2026-12-09T11:00:00Z recorded by orchestrator

## Documentation impact

- `README.md` — routes/usage table: add `/support` + `/support/[ticketId]` (author side:
  student/counselor) and `/admin/support` + detail (admin/operator); document statuses
  «بدون پاسخ / در حال بررسی / پاسخ داده‌شده / بسته», the URL filters (`status`, `q`,
  `page`), and the nav entries. No new env/config key.
- `docs/behaviors/support-ticketing.md` — **new**; `source_files`: the use case + test,
  the port, the Prisma adapter, the four route folders, `ticket-schemas.ts`,
  `ticket-format.ts`, `container.ts`, `test/fakes/in-memory-support-tickets.ts`,
  both nav configs, `test-ids.ts`.
- `docs/behaviors/roles-and-access.md` — add the two surfaces (author scope =
  `ticket:write`; support scope = `user:support`; foreign ticket → not-found).
- `docs/contracts/support-ticketing.md` — new (review_level `full`).
- `docs/plan/phases.md` — feature row (next free section).
- CHANGELOG (after final approval, one line): «تیکت پشتیبانی: کانال پشتیبانی درون‌برنامه‌ای
  برای دانش‌آموز/مشاور با داشبورد اپراتور/ادمین و آمار وضعیت».

## Open questions (defaults stated)

1. **Attachments** — default: none (no upload infra; needs a storage decision). Ask the
   human at the UI gate; adding one later is a separate plan.
2. **Author self-close** — default: no (support closes; author just stops replying).
3. **Auto-refresh** — default: none (refresh on navigation; add a polling timer like the
   counselor dashboard only if the human asks).
4. **`/admin/dashboard` integration** — default: a separate dedicated page only; a ticket
   summary block on the admin monitoring dashboard is a later follow-up.
5. **Title requirement** — default: required 5..120 chars; the human can relax at the gate.

## Addendum: ticket categories (approved — no new UI gate)

The human approved the Stage UI demo and requested this addition, explicitly
waiving a new UI gate for it («نیازی به طراحی و گیت ui نیست؛ مستقیم برو برای
پیاده‌سازی»). Everything below ships on top of the approved mock tree together
with Stage Backend, which has not run yet (`SupportTicket` is not in
`prisma/schema.prisma` — so the category FK folds into the pending
`add_support_tickets` migration; no second migration).

Skills loaded for this addendum: `mro-project-stack`, `mro-data-model`,
`mr-dan-feature-workflow`, `mr-dan-persistence`, `mr-dan-frontend`.
Prior findings: none.

### Decisions

1. **Model `TicketCategory`** — follows the `Field`/`Grade` label-catalog shape:
   `label @unique` is the natural key (no separate name/slug column), `active`
   flag, `sortOrder Int @default(0)`. No soft-delete column (project rule).
2. **Remove = retire, never hard delete** (decision). «کم» sets `active=false`
   through the same `retire/reactivate` pattern as `ManageLabelCatalogUseCase`
   (`catalog-admin.ts`). No usage-count port, no delete path — the simpler rule
   that matches the existing admin-panel-catalog precedent; retired categories
   keep rendering on existing tickets.
3. **FK, not a label string** (conscious deviation from the exam-catalog "no
   catalog FK to business tables" note): `SupportTicket.categoryId` →
   `TicketCategory` (required, Prisma default restrict). The handoff requires
   the FK, and a support-category rename has no historical value, so showing the
   current label via join (retroactive rename) is desired — unlike `Term`.
4. **No `/admin/support` category filter** — YAGNI, not requested.
   `TicketListQuery` stays unchanged.
5. **Capability**: category management reuses `user:support` (admin + operator —
   operator is the support unit); no new capability. The create-form option list
   needs any signed-in user.
6. **Seed**: extend `scripts/seed-advising.ts` with an idempotent
   `seedTicketCategories()` (upsert by label, ~4 initial Persian categories, e.g.
   «مشکل ورود و حساب»، «خطای سامانه»، «درخواست راهنمایی»، «سایر») — the project's
   existing initial-data path; no SQL inside the migration.

### Schema delta (folds into the pending `add_support_tickets` migration)

```prisma
model TicketCategory {
  id        String          @id @default(cuid())
  label     String          @unique
  active    Boolean         @default(true)
  sortOrder Int             @default(0)
  createdAt DateTime        @default(now())
  updatedAt DateTime        @updatedAt
  tickets   SupportTicket[]
}

// SupportTicket additionally gains:
//   categoryId String
//   category   TicketCategory @relation(fields: [categoryId], references: [id])
//   @@index([categoryId])
```

`SupportTicket` domain model gains `categoryId: string; categoryLabel: string`
(join-filled by the adapter and the fake).

### Port additions (`domain/ports.ts`)

```ts
export interface TicketCategory { id: string; label: string; active: boolean; sortOrder: number; }
export interface TicketCategoryListQuery extends PageQuery { q?: string; active?: boolean; }
export interface TicketCategoryRepositoryPort {
  listActive(): Promise<TicketCategory[]>;   // active only; orderBy sortOrder, label
  listAll(query: TicketCategoryListQuery): Promise<Page<TicketCategory>>; // admin, incl. inactive
  findByLabel(label: string): Promise<TicketCategory | null>;
  create(input: { label: string; sortOrder?: number }): Promise<TicketCategory>;
  update(input: { id: string; label: string; sortOrder?: number }): Promise<TicketCategory>;
  setActive(id: string, active: boolean): Promise<void>; // retire/reactivate
}
```

`SupportTicketRepositoryPort.create` input gains `categoryId: string`.

### Use cases (`application/support-ticket.ts`)

- `ListActiveTicketCategoriesUseCase` — any signed-in user; `repo.listActive()`.
- `ManageTicketCategoriesUseCase` (actor needs `user:support`): `list` (all,
  incl. inactive), `create` (trim, label 2..60; duplicate → `SlugConflictError`),
  `update` (same uniqueness check excluding self), `retire(id)`,
  `reactivate(id)`.
- `CreateTicketUseCase` gains required `categoryId`: must reference an existing
  AND active category, else `ValidationError` → «موضوع پشتیبانی نامعتبر است».

### Files (deltas on top of the approved tree)

New:

| File | Stage |
|---|---|
| `src/modules/advising/infrastructure/prisma-ticket-category-repository.ts` — explicit `select`; unique violation (`driverAdapterError` constraint index) → `SlugConflictError` | BE |
| `src/app/admin/support/categories/page.tsx` + `categories.actions.ts` — admin CRUD via the shared `CatalogManagerWrapper` (reference: `src/app/admin/catalog/fields/page.tsx`) + `runAction` actions | BE |
| `test/fakes/in-memory-ticket-categories.ts` — fake with a few seeded categories | UI |

Edited (minimal):

- `src/modules/advising/domain/ports.ts` + `models.ts` — above types; `SupportTicket` gains category fields.
- `src/modules/advising/application/support-ticket.ts` (+ `.test.ts`) — the three use cases above.
- `src/modules/advising/presentation/ticket-schemas.ts` — `createTicketSchema` gains `categoryId: z.string().trim().min(1)`; new `ticketCategorySchema` (`label: requiredText(60, "برچسب")`, optional `sortOrder` int ≥ 0).
- `src/modules/advising/presentation/messages.ts` — new code `category_invalid` → «موضوع پشتیبانی نامعتبر است»; duplicates reuse the existing `slug_conflict` message («این شناسه یا برچسب قبلاً ثبت شده است»).
- `src/server/container.ts` — `advising.ticketCategories` group `{listActive, list, create, update, setActive} | null` + mock branch; `CONTAINER_VERSION` 29 → 30.
- `src/app/(advising)/support/support.read.ts`/`page.tsx` + `_components/new-ticket-sheet.vm.tsx`/`.view.tsx` — required category `Select` (options passed from the RSC read via `ListActiveTicketCategoriesUseCase`), testid `SUPPORT_TICKET.NEW_CATEGORY`.
- `src/app/(advising)/support/support.view.tsx` + detail view, `src/app/admin/support/support.view.tsx` + detail view — «موضوع» column showing `categoryLabel`; detail header shows it next to the status Tag.
- `src/app/admin/support/support.read.ts` / `[ticketId]/ticket.read.ts` — join categoryLabel into the rows passed to views.
- `src/app/admin/admin-nav.config.ts` — «موضوع‌های پشتیبانی» → `/admin/support/categories` (capability `user:support`) + icon entry.
- `src/app/admin/_components/catalog-configs.ts` — `TICKET_CATEGORY_CONFIG`.
- `src/constants/test-ids.ts` — `NEW_CATEGORY`, `CAT_CATEGORY` registry entries.
- `scripts/seed-advising.ts` — `seedTicketCategories()`.

Deliberately NOT changed: `/admin/support` filters (decision 4), author-side nav grouping, `TicketListQuery`.

### Contract additions (same contract, same doc)

- Signatures: `ListActiveTicketCategoriesUseCase.execute() → TicketCategory[]`;
  `ManageTicketCategoriesUseCase.list/create/update/retire/reactivate` as above;
  `CreateTicketUseCase.execute({actor, title, content, categoryId}) → SupportTicket`.
- Errors: `ForbiddenError` (no `user:support`), `ValidationError` (label bounds;
  empty/unknown/retired `categoryId`), `SlugConflictError` (duplicate label).
- Invariant 4: a category is only ever retired, never deleted; a retired
  category cannot be chosen for a new ticket but keeps rendering on existing
  ones via the FK join.
- Edge cases: duplicate label → `slug_conflict` fieldError on the label field;
  create with retired/unknown `categoryId` → `category_invalid`; empty select →
  required client rule + server zod min(1); rename is retroactive on old
  tickets (desired); list rows with a retired category still show the label.

### Tests (happy path only, fakes)

Extend `src/modules/advising/application/support-ticket.test.ts`:

- create with an active category → returned ticket carries `categoryId` +
  `categoryLabel`; create with unknown or retired id → `ValidationError`;
  create without → zod/required rejection.
- category CRUD over the fake: create → in `listActive`; duplicate label →
  `SlugConflictError`; retire → gone from `listActive`, still labeled on the
  existing ticket; reactivate → back in `listActive`.
- existing happy/scope/filter/status tests unchanged.

### Acceptance Criteria (addendum)

- [x] AC-15 [backend]: When a ticket is created, the category is required and validated: creating with an active category persists `categoryId`/`categoryLabel` on the ticket, and creating with an empty, unknown, or retired category is rejected with the Persian error «موضوع پشتیبانی نامعتبر است». — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "category"` evidence: `pnpm vitest run .../support-ticket.test.ts -t "category"` → exit 0
- [x] AC-16 [backend]: When admin/operator manage categories via the new use cases, create/update work, a duplicate label raises the Persian `slug_conflict` message, and retiring removes the category from `listActive` while existing tickets still show its label. — verify: `pnpm vitest run src/modules/advising/application/support-ticket.test.ts -t "category-crud"` evidence: `pnpm vitest run .../support-ticket.test.ts -t "category-crud"` → exit 0
- [x] AC-17 [backend]: When the migration runs, `TicketCategory` exists with the unique label and the `SupportTicket.categoryId` FK, and `migrate status` reports no drift. — verify: `pnpm exec prisma migrate status && grep -q TicketCategory prisma/schema.prisma` evidence: `pnpm exec prisma migrate status && grep -q TicketCategory prisma/schema.prisma` → exit 0 (unique label + categoryId FK, no drift)
- [x] AC-18: When the seed script runs, `seedTicketCategories()` upserts the initial Persian categories idempotently. — verify: `bash -c 'grep -q seedTicketCategories scripts/seed-advising.ts && grep -q "سایر" scripts/seed-advising.ts'` evidence: `bash -c 'grep -q seedTicketCategories scripts/seed-advising.ts && grep -q "سایر" ...'` → exit 0
- [x] AC-19 [ui]: When the author opens «تیکت جدید», the form shows the required category Select wired through `ListActiveTicketCategoriesUseCase` behind the container mock, and `/admin/support/categories` exists as a page with a nav entry in `admin-nav.config.ts`. — verify: `bash -c 'grep -rq "NEW_CATEGORY" "src/app/(advising)/support/_components" && test -f src/app/admin/support/categories/page.tsx && grep -q "/admin/support/categories" src/app/admin/admin-nav.config.ts'` evidence: `bash -c 'grep NEW_CATEGORY ... && test -f .../categories/page.tsx && grep /admin/support/categories admin-nav.config.ts'` → exit 0

AC-10/AC-12/AC-13 (architecture test, full gates, docs) already cover the shared
gates for the category deltas too. No new `manual:` AC — the two manual slots
(AC-1, AC-14) are spent; the human waived the UI demo for this addition.

### Documentation impact (addendum)

- `README.md` — routes table gains `/admin/support/categories` (admin/operator,
  مدیریت موضوع‌های پشتیبانی) and the `/support` row mentions the required
  «موضوع پشتیبانی» field.
- `docs/behaviors/support-ticketing.md` — `source_files` gains the category
  repository, the categories page/actions, the fake, and the seed function.
- `docs/contracts/support-ticketing.md` — gains the category signatures +
  invariant 4 above.
- CHANGELOG (after final approval, one line, extended): «تیکت پشتیبانی: کانال
  پشتیبانی درون‌برنامه‌ای با داشبورد اپراتور/ادمین و موضوع‌های دسته‌بندی قابل
  مدیریت».

review_level: **full** (unchanged).
