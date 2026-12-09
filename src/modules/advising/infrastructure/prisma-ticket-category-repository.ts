/**
 * Prisma implementation of TicketCategoryRepositoryPort.
 *
 * `label` is the natural key (`P2002` → `slug_conflict`); a category is only
 * retired (`active=false`) or reactivated, never deleted, so existing tickets
 * keep rendering its label through the FK join.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/shared/prisma";
import { NotFoundError, SlugConflictError } from "@/modules/advising/domain/errors";
import type { Page } from "@/modules/advising/domain/models";
import type {
  PageQuery,
  TicketCategory,
  TicketCategoryListQuery,
  TicketCategoryRepositoryPort,
} from "@/modules/advising/domain/ports";

const CATEGORY_SELECT = {
  id: true,
  label: true,
  active: true,
  sortOrder: true,
} as const;

function range(query: PageQuery): { skip: number; take: number } {
  return { skip: (query.page - 1) * query.pageSize, take: query.pageSize };
}

function isP2002(error: unknown): error is { code: "P2002" } {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function isP2025(error: unknown): error is { code: "P2025" } {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2025"
  );
}

export class PrismaTicketCategoryRepository implements TicketCategoryRepositoryPort {
  constructor(private readonly client: PrismaClient = prisma) {}

  async listActive(): Promise<TicketCategory[]> {
    return this.client.ticketCategory.findMany({
      where: { active: true },
      select: CATEGORY_SELECT,
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    });
  }

  async listAll(query: TicketCategoryListQuery): Promise<Page<TicketCategory>> {
    const where = {
      ...(query.q ? { label: { contains: query.q, mode: "insensitive" as const } } : {}),
      ...(query.active === undefined ? {} : { active: query.active }),
    };
    const [items, total] = await Promise.all([
      this.client.ticketCategory.findMany({
        where,
        select: CATEGORY_SELECT,
        orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
        ...range(query),
      }),
      this.client.ticketCategory.count({ where }),
    ]);
    return { items, page: query.page, pageSize: query.pageSize, total };
  }

  async findByLabel(label: string): Promise<TicketCategory | null> {
    return this.client.ticketCategory.findUnique({
      where: { label },
      select: CATEGORY_SELECT,
    });
  }

  async create(input: {
    label: string;
    sortOrder?: number;
  }): Promise<TicketCategory> {
    try {
      return await this.client.ticketCategory.create({
        data: {
          label: input.label,
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        select: CATEGORY_SELECT,
      });
    } catch (error) {
      if (isP2002(error)) throw new SlugConflictError(error);
      throw error;
    }
  }

  async update(input: {
    id: string;
    label: string;
    sortOrder?: number;
  }): Promise<TicketCategory> {
    try {
      return await this.client.ticketCategory.update({
        where: { id: input.id },
        data: {
          label: input.label,
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        select: CATEGORY_SELECT,
      });
    } catch (error) {
      if (isP2025(error)) throw new NotFoundError("موضوع پشتیبانی", error);
      if (isP2002(error)) throw new SlugConflictError(error);
      throw error;
    }
  }

  async setActive(id: string, active: boolean): Promise<void> {
    try {
      await this.client.ticketCategory.update({
        where: { id },
        data: { active },
        select: { id: true },
      });
    } catch (error) {
      if (isP2025(error)) throw new NotFoundError("موضوع پشتیبانی", error);
      throw error;
    }
  }
}
