/**
 * In-memory batch generation for the `UI_MOCK=1` branch (UI gate only).
 *
 * The button's honest mechanism is "click again for the rest", so the fake
 * keeps the remaining count between calls: 12 → 2 → 0. `empty` starts at zero;
 * `fail` rejects both reads and writes so the disabled/error state is reachable.
 */

import type {
  BatchGeneration,
  BatchGenerationSummary,
} from "@/modules/advising/application/ai-advisor";

export const MOCK_BATCH_LIMIT = 10;

export interface BatchGenerationMockOptions {
  /** `UI_MOCK_EMPTY=1`: no eligible students. */
  empty?: boolean;
  /** `UI_MOCK_FAIL=1`: reads and the action reject. */
  fail?: boolean;
}

export class InMemoryBatchGeneration implements BatchGeneration {
  private remainingCount: number;
  private readonly fail: boolean;

  constructor(options: BatchGenerationMockOptions = {}) {
    this.remainingCount = options.empty ? 0 : 12;
    this.fail = options.fail ?? false;
  }

  async remaining(): Promise<number> {
    if (this.fail) throw new Error("mock: batch status failed");
    return this.remainingCount;
  }

  async execute(): Promise<BatchGenerationSummary> {
    if (this.fail) throw new Error("mock: batch generation failed");
    const generated = Math.min(MOCK_BATCH_LIMIT, this.remainingCount);
    this.remainingCount -= generated;
    return { generated, failed: [], remaining: this.remainingCount };
  }
}
