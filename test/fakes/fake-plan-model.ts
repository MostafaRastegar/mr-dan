/**
 * Scripted `PlanModelPort` for the advisor tests. No network, no clock; the
 * fixture output is exactly what the parser sees. `throwOnCall` proves the
 * failed path writes zero plan rows.
 */

import { PlanModelError } from "@/modules/advising/domain/errors";
import type { PlanModelPort } from "@/modules/advising/domain/ports";

export class FakePlanModel implements PlanModelPort {
  readonly prompts: string[] = [];
  private readonly output: string;
  private readonly fail: boolean;

  constructor(options: { output?: string; throwOnCall?: boolean } = {}) {
    this.output = options.output ?? "";
    this.fail = options.throwOnCall ?? false;
  }

  async complete(prompt: string): Promise<string> {
    this.prompts.push(prompt);
    if (this.fail) throw new PlanModelError("fixture_failure");
    return this.output;
  }
}
