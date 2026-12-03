/**
 * Prisma implementation of ProposalRepositoryPort.
 *
 * Append-only audit trail: `create` is the only write, and no update/delete
 * method exists on purpose. Explicit `select`; rows map to domain models.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { prisma } from "@/shared/prisma";
import {
  PROPOSAL_STATUSES,
  type NewStudyPlanProposal,
  type ProposalStatus,
  type StudyPlanProposal,
} from "@/modules/advising/domain/models";
import type { ProposalRepositoryPort } from "@/modules/advising/domain/ports";

const SELECT = {
  id: true,
  studentId: true,
  generatedBy: true,
  status: true,
  rawOutput: true,
  failureReason: true,
  missingBlocks: true,
  appliedAt: true,
  createdAt: true,
} as const;

type ProposalRow = {
  id: string;
  studentId: string;
  generatedBy: string;
  status: string;
  rawOutput: string;
  failureReason: string | null;
  missingBlocks: string[];
  appliedAt: Date | null;
  createdAt: Date;
};

function toStatus(value: string): ProposalStatus {
  return (PROPOSAL_STATUSES as readonly string[]).includes(value)
    ? (value as ProposalStatus)
    : "failed";
}

function mapRow(row: ProposalRow): StudyPlanProposal {
  return { ...row, status: toStatus(row.status) };
}

export class PrismaProposalRepository implements ProposalRepositoryPort {
  constructor(private readonly client: PrismaClient = prisma) {}

  async create(input: NewStudyPlanProposal): Promise<StudyPlanProposal> {
    const row = await this.client.studyPlanProposal.create({
      data: {
        studentId: input.studentId,
        generatedBy: input.generatedBy,
        status: input.status,
        rawOutput: input.rawOutput,
        failureReason: input.failureReason,
        missingBlocks: input.missingBlocks,
        appliedAt: input.appliedAt,
      },
      select: SELECT,
    });
    return mapRow(row);
  }

  async listForStudent(
    studentId: string,
    take: number,
  ): Promise<StudyPlanProposal[]> {
    const rows = await this.client.studyPlanProposal.findMany({
      where: { studentId },
      select: SELECT,
      orderBy: { createdAt: "desc" },
      take,
    });
    return rows.map(mapRow);
  }
}
