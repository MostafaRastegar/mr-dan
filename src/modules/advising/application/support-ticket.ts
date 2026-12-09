/**
 * کانال پشتیبانی use cases.
 *
 * Ownership and lifecycle live here, never in a view: the author scope returns
 * only their own rows, the support scope is gated by `user:support`, and the
 * status is written by the same call that appends the message (decision 4).
 * A foreign ticket id is a NotFoundError, never a leak of its existence.
 */

import { hasCapability } from "@/modules/advising/domain/capabilities";
import {
  ForbiddenError,
  NotFoundError,
  SlugConflictError,
  ValidationError,
} from "@/modules/advising/domain/errors";
import {
  SUPPORT_TICKET_CONTENT_MAX,
  SUPPORT_TICKET_TITLE_MAX,
  SUPPORT_TICKET_TITLE_MIN,
  TICKET_CATEGORY_LABEL_MAX,
  TICKET_CATEGORY_LABEL_MIN,
  type Page,
  type SupportTicket,
  type SupportTicketMessage,
  type TicketStats,
  type TicketStatus,
} from "@/modules/advising/domain/models";
import type {
  SupportTicketRepositoryPort,
  TicketCategory,
  TicketCategoryListQuery,
  TicketCategoryRepositoryPort,
  TicketScope,
} from "@/modules/advising/domain/ports";
import type { AdminUsersRepositoryPort } from "@/modules/advising/domain/ports";
import type { Actor } from "@/modules/advising/application/planning-access";
import { clampPage } from "@/modules/advising/application/pagination";

/** One queue page; 10 is the house table size. */
export const TICKET_PAGE_SIZE = 10;

export type TicketQueueView = {
  page: Page<SupportTicket>;
  /** Support scope may reply and change status; the author scope may not. */
  canManage: boolean;
};

export type TicketDetailView = {
  ticket: SupportTicket;
  messages: SupportTicketMessage[];
  canReply: boolean;
  canManage: boolean;
};

/** Default deny: the role decides the scope, never a URL param. */
function scopeFor(actor: Actor): TicketScope | null {
  if (hasCapability(actor.role, "user:support")) return { kind: "support" };
  if (hasCapability(actor.role, "ticket:write")) {
    return { kind: "author", authorId: actor.id };
  }
  return null;
}

function assertContent(content: string): string {
  const text = content.trim();
  if (text.length === 0 || text.length > SUPPORT_TICKET_CONTENT_MAX) {
    throw new ValidationError("content");
  }
  return text;
}

export class CreateTicketUseCase {
  constructor(
    private readonly tickets: SupportTicketRepositoryPort,
    private readonly categories: TicketCategoryRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    title: string;
    content: string;
    categoryId: string;
  }): Promise<SupportTicket> {
    if (!hasCapability(input.actor.role, "ticket:write")) {
      throw new ForbiddenError();
    }
    const title = input.title.trim();
    if (
      title.length < SUPPORT_TICKET_TITLE_MIN ||
      title.length > SUPPORT_TICKET_TITLE_MAX
    ) {
      throw new ValidationError("title");
    }
    const content = assertContent(input.content);
    const categoryId = input.categoryId.trim();
    // A retired or unknown category cannot be chosen for a new ticket.
    const active = (await this.categories.listActive()).some(
      (row) => row.id === categoryId,
    );
    if (!active) throw new ValidationError("category_invalid");
    return this.tickets.create({
      authorId: input.actor.id,
      categoryId,
      title,
      content,
    });
  }
}

export class ListTicketsUseCase {
  constructor(private readonly tickets: SupportTicketRepositoryPort) {}

  async execute(input: {
    actor: Actor;
    status?: TicketStatus | "all";
    q?: string;
    page?: number;
    /** Counselor-only: `?assigned=1` narrows to tickets assigned to them. */
    assigned?: boolean;
  }): Promise<TicketQueueView> {
    const base = scopeFor(input.actor);
    if (!base) throw new ForbiddenError();

    const scope: TicketScope =
      input.assigned && input.actor.role === "counselor"
        ? { kind: "assigned", counselorId: input.actor.id }
        : base;

    const page = Math.max(1, Math.floor(input.page ?? 1));
    const q = input.q?.trim();
    const result = await this.tickets.list({
      scope,
      status: input.status ?? "all",
      q: q ? q : undefined,
      page,
      pageSize: TICKET_PAGE_SIZE,
    });
    return { page: result, canManage: scope.kind === "support" };
  }
}

export class GetTicketUseCase {
  constructor(private readonly tickets: SupportTicketRepositoryPort) {}

  async execute(input: {
    actor: Actor;
    id: string;
  }): Promise<TicketDetailView> {
    const scope = scopeFor(input.actor);
    if (!scope) throw new ForbiddenError();

    const ticket = await this.tickets.findById(input.id);
    const canManage = scope.kind === "support";
    const isAuthor = ticket?.authorId === input.actor.id;
    const isAssignee = ticket?.assignedCounselorId === input.actor.id;
    // A foreign ticket is not-found: the author never learns it exists.
    if (!ticket) throw new NotFoundError("support_ticket");
    if (!canManage && !isAuthor && !isAssignee) {
      throw new NotFoundError("support_ticket");
    }

    const messages = await this.tickets.listMessages(ticket.id);
    const canReply =
      ticket.status !== "closed" && (canManage || isAuthor || isAssignee);
    return { ticket, messages, canReply, canManage };
  }
}

export class ReplyTicketUseCase {
  constructor(private readonly tickets: SupportTicketRepositoryPort) {}

  async execute(input: {
    actor: Actor;
    id: string;
    content: string;
  }): Promise<SupportTicket> {
    const scope = scopeFor(input.actor);
    if (!scope) throw new ForbiddenError();

    const ticket = await this.tickets.findById(input.id);
    if (!ticket) throw new NotFoundError("support_ticket");
    const canManage = scope.kind === "support";
    const isAuthor = ticket.authorId === input.actor.id;
    const isAssignee = ticket.assignedCounselorId === input.actor.id;
    if (!canManage && !isAuthor && !isAssignee) {
      throw new NotFoundError("support_ticket");
    }
    if (ticket.status === "closed") {
      throw new ForbiddenError();
    }

    const content = assertContent(input.content);
    // Author reply re-opens the queue; a support or assignee reply marks it
    // answered. Precedence: support → assignee → author.
    const handled = canManage || isAssignee;
    const to: TicketStatus = handled ? "answered" : "open";
    return this.tickets.addMessage({
      id: ticket.id,
      authorId: input.actor.id,
      content,
      from: ticket.status,
      to,
      handledBy: handled ? input.actor.id : ticket.handledBy,
    });
  }
}

/**
 * Support-unit assignment: assign/re-assign to a counselor or clear it.
 * Assign flips the ticket to `in_review`; unassign keeps the current status and
 * handler (history). A closed ticket accepts no assignment move.
 */
export class AssignTicketUseCase {
  constructor(
    private readonly tickets: SupportTicketRepositoryPort,
    private readonly users: AdminUsersRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    id: string;
    counselorId: string | null;
  }): Promise<SupportTicket> {
    assertSupport(input.actor);
    const ticket = await this.tickets.findById(input.id);
    if (!ticket) throw new NotFoundError("support_ticket");
    if (ticket.status === "closed") throw new ForbiddenError();

    if (input.counselorId === null) {
      if (!ticket.assignedCounselorId) {
        throw new ValidationError("status_transition");
      }
      return this.tickets.setAssignee({
        id: ticket.id,
        from: ticket.status,
        to: ticket.status,
        handledBy: ticket.handledBy,
        assignedCounselorId: null,
        assignedAt: null,
      });
    }

    const target = await this.users.findById(input.counselorId);
    if (!target || target.role !== "counselor") {
      throw new ValidationError("assignee_invalid");
    }
    return this.tickets.setAssignee({
      id: ticket.id,
      from: ticket.status,
      to: "in_review",
      handledBy: input.actor.id,
      assignedCounselorId: target.id,
      assignedAt: new Date(),
    });
  }
}

export class UpdateTicketStatusUseCase {
  constructor(private readonly tickets: SupportTicketRepositoryPort) {}

  async execute(input: {
    actor: Actor;
    id: string;
    to: TicketStatus;
  }): Promise<SupportTicket> {
    if (!hasCapability(input.actor.role, "user:support")) {
      throw new ForbiddenError();
    }
    const ticket = await this.tickets.findById(input.id);
    if (!ticket) throw new NotFoundError("support_ticket");

    const legal =
      (input.to === "in_review" &&
        (ticket.status === "open" || ticket.status === "answered")) ||
      (input.to === "closed" && ticket.status !== "closed");
    if (!legal) throw new ValidationError("status_transition");

    return this.tickets.setStatus({
      id: ticket.id,
      from: ticket.status,
      to: input.to,
      handledBy: input.actor.id,
      closedAt: input.to === "closed" ? new Date() : null,
    });
  }
}

export class TicketStatsUseCase {
  constructor(private readonly tickets: SupportTicketRepositoryPort) {}

  async execute(input: { actor: Actor }): Promise<TicketStats> {
    if (!hasCapability(input.actor.role, "user:support")) {
      throw new ForbiddenError();
    }
    return this.tickets.stats({ kind: "support" });
  }
}

/** Any signed-in user: the create-ticket form's option list. */
export class ListActiveTicketCategoriesUseCase {
  constructor(private readonly categories: TicketCategoryRepositoryPort) {}

  async execute(): Promise<TicketCategory[]> {
    return this.categories.listActive();
  }
}

/** Support-unit category CRUD: retire/reactivate, never delete. */
export class ManageTicketCategoriesUseCase {
  constructor(private readonly categories: TicketCategoryRepositoryPort) {}

  async list(
    actor: Actor,
    input?: { page?: number; pageSize?: number; q?: string; active?: boolean },
  ): Promise<Page<TicketCategory>> {
    assertSupport(actor);
    const q = input?.q?.trim();
    const query: TicketCategoryListQuery = {
      ...clampPage(input),
      ...(q ? { q } : {}),
      ...(typeof input?.active === "boolean" ? { active: input.active } : {}),
    };
    return this.categories.listAll(query);
  }

  async create(
    actor: Actor,
    input: { label: string; sortOrder?: number },
  ): Promise<{ id: string }> {
    assertSupport(actor);
    const label = assertLabel(input.label);
    const existing = await this.categories.findByLabel(label);
    if (existing) throw new SlugConflictError();
    const row = await this.categories.create({ label, sortOrder: input.sortOrder });
    return { id: row.id };
  }

  async update(
    actor: Actor,
    input: { id: string; label: string; sortOrder?: number },
  ): Promise<{ id: string }> {
    assertSupport(actor);
    const label = assertLabel(input.label);
    const existing = await this.categories.findByLabel(label);
    if (existing && existing.id !== input.id) throw new SlugConflictError();
    const row = await this.categories.update({
      id: input.id,
      label,
      sortOrder: input.sortOrder,
    });
    return { id: row.id };
  }

  async retire(actor: Actor, id: string): Promise<void> {
    assertSupport(actor);
    await this.categories.setActive(id, false);
  }

  async reactivate(actor: Actor, id: string): Promise<void> {
    assertSupport(actor);
    await this.categories.setActive(id, true);
  }
}

function assertSupport(actor: Actor): void {
  if (!hasCapability(actor.role, "user:support")) throw new ForbiddenError();
}

function assertLabel(value: string): string {
  const label = value.trim();
  if (
    label.length < TICKET_CATEGORY_LABEL_MIN ||
    label.length > TICKET_CATEGORY_LABEL_MAX
  ) {
    throw new ValidationError("category_label");
  }
  return label;
}
