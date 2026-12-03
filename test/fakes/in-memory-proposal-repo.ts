/**
 * In-memory proposal repository for the advisor tests.
 *
 * Append-only, like the Prisma adapter: `create` pushes a row and hands back a
 * copy. `listForStudent` is newest-first. No update/delete exists by design.
 */

import type { ProposalRepositoryPort } from "@/modules/advising/domain/ports";
import type {
  NewStudyPlanProposal,
  StudyPlanProposal,
} from "@/modules/advising/domain/models";

export class InMemoryProposalRepository implements ProposalRepositoryPort {
  readonly rows: StudyPlanProposal[] = [];
  private nextId = 1;

  async create(input: NewStudyPlanProposal): Promise<StudyPlanProposal> {
    const row: StudyPlanProposal = {
      ...input,
      id: `proposal-${this.nextId++}`,
      createdAt: new Date(Date.now() + this.nextId),
    };
    this.rows.push(row);
    return { ...row };
  }

  async listForStudent(
    studentId: string,
    take: number,
  ): Promise<StudyPlanProposal[]> {
    return this.rows
      .filter((row) => row.studentId === studentId)
      .slice()
      .reverse()
      .slice(0, take)
      .map((row) => ({ ...row }));
  }
}
