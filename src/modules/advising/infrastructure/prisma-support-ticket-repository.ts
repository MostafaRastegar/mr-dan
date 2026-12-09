/**
 * Prisma implementation of SupportTicketRepositoryPort.
 *
 * The status is written by the same transaction that appends a message, and
 * every status move is guarded by the `from` value the reader saw: a concurrent
 * move updates 0 rows and becomes a ConflictError. A foreign ticket never leaks
 * because `findById` is always checked against the use-case scope.
 */

import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/shared/prisma";
import { ConflictError } from "@/modules/advising/domain/errors";
import { toRole } from "@/modules/advising/domain/models";
import type {
  Page,
  SupportTicket,
  SupportTicketMessage,
  TicketStats,
  TicketStatus,
} from "@/modules/advising/domain/models";
import type {
  SupportTicketRepositoryPort,
  TicketListQuery,
  TicketScope,
} from "@/modules/advising/domain/ports";

const TICKET_SELECT = {
  id: true,
  authorId: true,
  categoryId: true,
  title: true,
  status: true,
  handledBy: true,
  assignedCounselorId: true,
  assignedAt: true,
  closedAt: true,
  createdAt: true,
  updatedAt: true,
  author: {
    select: {
      fullName: true,
      role: true,
      counselorId: true,
      counselor: { select: { fullName: true } },
    },
  },
  assignedCounselor: { select: { fullName: true } },
  category: { select: { label: true } },
} as const;

const MESSAGE_SELECT = {
  id: true,
  ticketId: true,
  authorId: true,
  content: true,
  createdAt: true,
  author: { select: { fullName: true, role: true } },
} as const;

type TicketRow = Prisma.SupportTicketGetPayload<{ select: typeof TICKET_SELECT }>;
type MessageRow = Prisma.SupportTicketMessageGetPayload<{ select: typeof MESSAGE_SELECT }>;

/** Four-member whitelist; an unexpected stored value degrades to `open`. */
function toTicketStatus(value: string): TicketStatus {
  return value === "in_review" || value === "answered" || value === "closed"
    ? value
    : "open";
}

function toTicket(row: TicketRow): SupportTicket {
  return {
    id: row.id,
    authorId: row.authorId,
    authorName: row.author.fullName,
    authorRole: toRole(row.author.role),
    authorCounselorId: row.author.counselorId,
    authorCounselorName: row.author.counselor?.fullName ?? null,
    assignedCounselorId: row.assignedCounselorId,
    assignedCounselorName: row.assignedCounselor?.fullName ?? null,
    assignedAt: row.assignedAt,
    categoryId: row.categoryId,
    categoryLabel: row.category.label,
    title: row.title,
    status: toTicketStatus(row.status),
    handledBy: row.handledBy,
    closedAt: row.closedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toMessage(row: MessageRow): SupportTicketMessage {
  return {
    id: row.id,
    ticketId: row.ticketId,
    authorId: row.authorId,
    authorName: row.author.fullName,
    authorRole: toRole(row.author.role),
    content: row.content,
    createdAt: row.createdAt,
  };
}

function scopeWhere(scope: TicketScope): Prisma.SupportTicketWhereInput {
  if (scope.kind === "author") return { authorId: scope.authorId };
  if (scope.kind === "assigned") {
    return { assignedCounselorId: scope.counselorId };
  }
  return {};
}

function listWhere(query: TicketListQuery): Prisma.SupportTicketWhereInput {
  return {
    ...scopeWhere(query.scope),
    ...(query.status === "all" ? {} : { status: query.status }),
    ...(query.q
      ? {
          author: {
            OR: [
              { fullName: { contains: query.q, mode: "insensitive" as const } },
              { username: { contains: query.q, mode: "insensitive" as const } },
            ],
          },
        }
      : {}),
  };
}

export class PrismaSupportTicketRepository implements SupportTicketRepositoryPort {
  constructor(private readonly client: PrismaClient = prisma) {}

  async create(input: {
    authorId: string;
    categoryId: string;
    title: string;
    content: string;
  }): Promise<SupportTicket> {
    const row = await this.client.supportTicket.create({
      data: {
        authorId: input.authorId,
        categoryId: input.categoryId,
        title: input.title,
        status: "open",
        messages: {
          create: { authorId: input.authorId, content: input.content },
        },
      },
      select: TICKET_SELECT,
    });
    return toTicket(row);
  }

  async findById(id: string): Promise<SupportTicket | null> {
    const row = await this.client.supportTicket.findUnique({
      where: { id },
      select: TICKET_SELECT,
    });
    return row ? toTicket(row) : null;
  }

  async listMessages(ticketId: string): Promise<SupportTicketMessage[]> {
    const rows = await this.client.supportTicketMessage.findMany({
      where: { ticketId },
      select: MESSAGE_SELECT,
      orderBy: { createdAt: "asc" },
    });
    return rows.map(toMessage);
  }

  async list(query: TicketListQuery): Promise<Page<SupportTicket>> {
    const where = listWhere(query);
    const [rows, total] = await Promise.all([
      this.client.supportTicket.findMany({
        where,
        select: TICKET_SELECT,
        orderBy: { updatedAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.client.supportTicket.count({ where }),
    ]);
    return {
      items: rows.map(toTicket),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async addMessage(input: {
    id: string;
    authorId: string;
    content: string;
    from: TicketStatus;
    to: TicketStatus;
    handledBy: string | null;
  }): Promise<SupportTicket> {
    return this.client.$transaction(async (tx) => {
      const moved = await tx.supportTicket.updateMany({
        where: { id: input.id, status: input.from },
        data: { status: input.to, handledBy: input.handledBy },
      });
      if (moved.count === 0) throw new ConflictError();
      await tx.supportTicketMessage.create({
        data: { ticketId: input.id, authorId: input.authorId, content: input.content },
      });
      const row = await tx.supportTicket.findUniqueOrThrow({
        where: { id: input.id },
        select: TICKET_SELECT,
      });
      return toTicket(row);
    });
  }

  async setStatus(input: {
    id: string;
    from: TicketStatus;
    to: TicketStatus;
    handledBy: string | null;
    closedAt: Date | null;
  }): Promise<SupportTicket> {
    const moved = await this.client.supportTicket.updateMany({
      where: { id: input.id, status: input.from },
      data: {
        status: input.to,
        handledBy: input.handledBy,
        closedAt: input.closedAt,
      },
    });
    if (moved.count === 0) throw new ConflictError();
    const row = await this.client.supportTicket.findUniqueOrThrow({
      where: { id: input.id },
      select: TICKET_SELECT,
    });
    return toTicket(row);
  }

  async setAssignee(input: {
    id: string;
    from: TicketStatus;
    to: TicketStatus;
    handledBy: string | null;
    assignedCounselorId: string | null;
    assignedAt: Date | null;
  }): Promise<SupportTicket> {
    return this.client.$transaction(async (tx) => {
      const moved = await tx.supportTicket.updateMany({
        where: { id: input.id, status: input.from },
        data: {
          status: input.to,
          handledBy: input.handledBy,
          assignedCounselorId: input.assignedCounselorId,
          assignedAt: input.assignedAt,
        },
      });
      if (moved.count === 0) throw new ConflictError();
      const row = await tx.supportTicket.findUniqueOrThrow({
        where: { id: input.id },
        select: TICKET_SELECT,
      });
      return toTicket(row);
    });
  }

  async stats(scope: TicketScope): Promise<TicketStats> {
    const groups = await this.client.supportTicket.groupBy({
      by: ["status"],
      where: scopeWhere(scope),
      _count: { _all: true },
    });
    const count = (status: TicketStatus): number =>
      groups.find((group) => group.status === status)?._count._all ?? 0;
    return {
      open: count("open"),
      in_review: count("in_review"),
      answered: count("answered"),
      closed: count("closed"),
    };
  }
}
