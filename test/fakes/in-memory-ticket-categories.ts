/**
 * In-memory ticket-category store for the `UI_MOCK=1` branch.
 *
 * Implements the real port with real domain types; `empty` demos an empty
 * option list and `fail` rejects every call so the read-failed state is honest.
 */

import {
  NotFoundError,
  SlugConflictError,
} from "@/modules/advising/domain/errors";
import type { Page } from "@/modules/advising/domain/models";
import type {
  TicketCategory,
  TicketCategoryListQuery,
  TicketCategoryRepositoryPort,
} from "@/modules/advising/domain/ports";

const SEED: ReadonlyArray<{ label: string; sortOrder: number }> = [
  { label: "مشکل ورود و حساب", sortOrder: 0 },
  { label: "خطای سامانه", sortOrder: 1 },
  { label: "درخواست راهنمایی", sortOrder: 2 },
  { label: "سایر", sortOrder: 3 },
];

export interface TicketCategoryMockOptions {
  empty?: boolean;
  fail?: boolean;
}

export class InMemoryTicketCategories implements TicketCategoryRepositoryPort {
  private readonly rows: TicketCategory[];
  private readonly fail: boolean;
  private nextId = 1;

  constructor(options: TicketCategoryMockOptions = {}) {
    this.fail = options.fail ?? false;
    this.rows = options.empty
      ? []
      : SEED.map((row) => ({
          id: `mock-category-${this.nextId++}`,
          label: row.label,
          active: true,
          sortOrder: row.sortOrder,
        }));
  }

  /** Synchronous snapshot so a wiring-time ticket mock can join labels. */
  entries(): TicketCategory[] {
    return this.rows.map((row) => ({ ...row }));
  }

  async listActive(): Promise<TicketCategory[]> {
    this.guard();
    return [...this.rows]
      .filter((row) => row.active)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));
  }

  async listAll(query: TicketCategoryListQuery): Promise<Page<TicketCategory>> {
    this.guard();
    const q = query.q?.trim();
    const matching = this.rows.filter(
      (row) =>
        (query.active === undefined || row.active === query.active) &&
        (!q || row.label.includes(q)),
    );
    const start = (query.page - 1) * query.pageSize;
    return {
      items: matching.slice(start, start + query.pageSize),
      page: query.page,
      pageSize: query.pageSize,
      total: matching.length,
    };
  }

  async findByLabel(label: string): Promise<TicketCategory | null> {
    this.guard();
    return this.rows.find((row) => row.label === label) ?? null;
  }

  async create(input: {
    label: string;
    sortOrder?: number;
  }): Promise<TicketCategory> {
    this.guard();
    if (this.rows.some((row) => row.label === input.label)) {
      throw new SlugConflictError();
    }
    const row: TicketCategory = {
      id: `mock-category-${this.nextId++}`,
      label: input.label,
      active: true,
      sortOrder: input.sortOrder ?? 0,
    };
    this.rows.push(row);
    return { ...row };
  }

  async update(input: {
    id: string;
    label: string;
    sortOrder?: number;
  }): Promise<TicketCategory> {
    this.guard();
    const index = this.rows.findIndex((row) => row.id === input.id);
    if (index < 0) throw new NotFoundError("موضوع پشتیبانی");
    if (this.rows.some((row) => row.label === input.label && row.id !== input.id)) {
      throw new SlugConflictError();
    }
    const next = {
      ...this.rows[index],
      label: input.label,
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    };
    this.rows[index] = next;
    return { ...next };
  }

  async setActive(id: string, active: boolean): Promise<void> {
    this.guard();
    const index = this.rows.findIndex((row) => row.id === id);
    if (index < 0) throw new NotFoundError("موضوع پشتیبانی");
    this.rows[index] = { ...this.rows[index], active };
  }

  private guard(): void {
    if (this.fail) throw new Error("mock: ticket-category store failed");
  }
}
