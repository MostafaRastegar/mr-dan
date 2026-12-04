/**
 * Prisma implementation of TermRepositoryPort.
 *
 * Same lifecycle as `Need`: labels are unique, rows are retired instead of
 * deleted, and a unique violation maps to `slug_conflict`.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/shared/prisma";
import type { Page, Term } from "@/modules/advising/domain/models";
import type { CatalogListQuery, TermRepositoryPort } from "@/modules/advising/domain/ports";
import { NotFoundError, SlugConflictError } from "@/modules/advising/domain/errors";

const TERM_SELECT = {
  id: true,
  label: true,
  active: true,
} as const;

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

export class PrismaTermRepository implements TermRepositoryPort {
  constructor(private readonly client: PrismaClient = prisma) {}

  async listTerms(query: CatalogListQuery): Promise<Page<Term>> {
    const where = {
      ...(query.q ? { label: { contains: query.q, mode: "insensitive" as const } } : {}),
      ...(query.active === undefined ? {} : { active: query.active }),
    };
    const [items, total] = await Promise.all([
      this.client.term.findMany({
        where,
        select: TERM_SELECT,
        orderBy: { label: "asc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.client.term.count({ where }),
    ]);
    return { items, page: query.page, pageSize: query.pageSize, total };
  }

  async listActiveTerms(): Promise<Term[]> {
    return this.client.term.findMany({
      where: { active: true },
      select: TERM_SELECT,
      orderBy: { label: "asc" },
    });
  }

  async findTermByLabel(label: string): Promise<Term | null> {
    return this.client.term.findUnique({ where: { label }, select: TERM_SELECT });
  }

  async upsertTerm(input: { id?: string; label: string }): Promise<Term> {
    try {
      if (input.id) {
        return await this.client.term.update({
          where: { id: input.id },
          data: { label: input.label },
          select: TERM_SELECT,
        });
      }
      return await this.client.term.create({
        data: { label: input.label },
        select: TERM_SELECT,
      });
    } catch (error) {
      if (isP2025(error)) throw new NotFoundError("term", error);
      if (isP2002(error)) throw new SlugConflictError(error);
      throw error;
    }
  }

  async retireTerm(id: string): Promise<void> {
    await this.setActive(id, false);
  }

  async reactivateTerm(id: string): Promise<void> {
    await this.setActive(id, true);
  }

  private async setActive(id: string, active: boolean): Promise<void> {
    try {
      await this.client.term.update({
        where: { id },
        data: { active },
        select: { id: true },
      });
    } catch (error) {
      if (isP2025(error)) throw new NotFoundError("term", error);
      throw error;
    }
  }
}
