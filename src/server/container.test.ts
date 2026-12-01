/**
 * Composition-root guard: the `UI_MOCK` fake wiring is a dev-only seam.
 *
 * The test spies on the two constructors that tell the branches apart — the
 * Prisma exam-entry adapter and the in-memory fake store — so a regression that
 * lets `UI_MOCK=1` through in production fails here instead of shipping fakes.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  prismaExamEntries: 0,
  inMemoryExamData: 0,
}));

vi.mock("@/modules/advising/infrastructure/prisma-exam-entry-repository", () => ({
  PrismaExamEntryRepository: class {
    constructor() {
      state.prismaExamEntries += 1;
    }
  },
}));

vi.mock("../../test/fakes/in-memory-exam-data", () => ({
  InMemoryExamData: class {
    constructor() {
      state.inMemoryExamData += 1;
    }
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  delete (globalThis as unknown as { __mrDanContainer?: unknown })
    .__mrDanContainer;
});

describe("container", () => {
  it("ignores UI_MOCK=1 when NODE_ENV is production", async () => {
    vi.resetModules();
    vi.stubEnv("UI_MOCK", "1");
    vi.stubEnv("NODE_ENV", "production");

    const { getContainer } = await import("@/server/container");
    getContainer();

    expect(state.inMemoryExamData).toBe(0);
    expect(state.prismaExamEntries).toBe(1);
  });
});
