/**
 * Admin ترم catalog. Same lifecycle as the label catalogs: validate, reject a
 * duplicate label, retire instead of delete. Every entry point asserts
 * `catalog:manage` server-side.
 */

import { hasCapability } from "@/modules/advising/domain/capabilities";
import {
  ForbiddenError,
  SlugConflictError,
  ValidationError,
} from "@/modules/advising/domain/errors";
import type { Page, Term } from "@/modules/advising/domain/models";
import type { TermRepositoryPort } from "@/modules/advising/domain/ports";
import { clampPage } from "./pagination";
import type { Actor } from "./planning-access";

function requireLabel(value: string): string {
  const label = value.trim();
  if (!label) throw new ValidationError("برچسب الزامی است");
  return label;
}

function assertCatalogManage(actor: Actor): void {
  if (!hasCapability(actor.role, "catalog:manage")) throw new ForbiddenError();
}

export class ManageTermsUseCase {
  constructor(private readonly repo: TermRepositoryPort) {}

  async list(input: {
    actor: Actor;
    page?: number;
    pageSize?: number;
    q?: string;
    active?: boolean;
  }): Promise<Page<Term>> {
    assertCatalogManage(input.actor);
    const q = input.q?.trim();
    return this.repo.listTerms({
      ...clampPage(input),
      ...(q ? { q } : {}),
      ...(typeof input.active === "boolean" ? { active: input.active } : {}),
    });
  }

  async create(input: { actor: Actor; label: string }): Promise<{ id: string }> {
    assertCatalogManage(input.actor);
    const label = requireLabel(input.label);
    if (await this.repo.findTermByLabel(label)) throw new SlugConflictError();
    const row = await this.repo.upsertTerm({ label });
    return { id: row.id };
  }

  async update(input: {
    actor: Actor;
    id: string;
    label: string;
  }): Promise<{ id: string }> {
    assertCatalogManage(input.actor);
    const label = requireLabel(input.label);
    const existing = await this.repo.findTermByLabel(label);
    if (existing && existing.id !== input.id) throw new SlugConflictError();
    const row = await this.repo.upsertTerm({ id: input.id, label });
    return { id: row.id };
  }

  async retire(input: { actor: Actor; id: string }): Promise<void> {
    assertCatalogManage(input.actor);
    return this.repo.retireTerm(input.id);
  }

  async reactivate(input: { actor: Actor; id: string }): Promise<void> {
    assertCatalogManage(input.actor);
    return this.repo.reactivateTerm(input.id);
  }
}
