/**
 * Adapter-boundary guards for PrismaExamBudgetRepository.
 *
 * The use case pre-checks the derived code, but a concurrent create can still
 * hit the unique constraint; that must surface as `code_conflict`, not
 * `internal_error`, and the unknown-exam guards must return `not_found`.
 */

import { describe, expect, it } from "vitest";

import type { PrismaClient } from "@/generated/prisma/client";
import { ExamCodeConflictError } from "@/modules/advising/domain/errors";
import { NotFoundError } from "@/shared/errors";

import { PrismaExamBudgetRepository } from "./prisma-exam-budget-repository";

const P2002 = Object.assign(new Error("Unique constraint failed"), {
  code: "P2002",
});

function clientStub(overrides: Record<string, unknown>): PrismaClient {
  return overrides as unknown as PrismaClient;
}

describe("PrismaExamBudgetRepository", () => {
  it("maps a duplicate code to code_conflict and keeps the cause", async () => {
    const repo = new PrismaExamBudgetRepository(
      clientStub({
        exam: {
          create: async () => {
            throw P2002;
          },
        },
      }),
    );

    const promise = repo.createOccurrence({
      code: "dup",
      label: "x",
      publisher: "x",
      grade: "دوازدهم",
      field: "علوم تجربی",
      examDate: new Date("2027-01-01T00:00:00+03:30"),
      volume: null,
    });

    await expect(promise).rejects.toBeInstanceOf(ExamCodeConflictError);
    await expect(promise).rejects.toMatchObject({
      code: "code_conflict",
      cause: P2002,
    });
  });

  it("returns not_found when replacing rows of an unknown exam", async () => {
    const repo = new PrismaExamBudgetRepository(
      clientStub({
        exam: { findUnique: async () => null },
      }),
    );

    await expect(repo.replaceRows("missing", [])).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(repo.replaceWeights("missing", [])).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
