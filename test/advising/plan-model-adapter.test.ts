/**
 * ۵.۱۱ OpenRouter plan-model adapter.
 *
 * Every case runs through the injected `fetchImpl`; no test touches the
 * network or `OPENROUTER_API_KEY`. The point is the error contract: any
 * provider failure must surface as `PlanModelError` carrying the original
 * error in `cause`, never a leaked provider body in the user message.
 */

import { describe, expect, it } from "vitest";

import { PlanModelError } from "@/modules/advising/domain/errors";
import { OpenRouterPlanModel } from "@/modules/advising/infrastructure/openrouter-plan-model";
import { env } from "@/shared/env";

function model(
  fetchImpl: typeof fetch,
  overrides: Partial<{ timeoutSeconds: number; apiKey: string }> = {},
): OpenRouterPlanModel {
  return new OpenRouterPlanModel({
    apiKey: overrides.apiKey ?? "test-key",
    baseURL: "https://example.test/v1",
    model: "test-model",
    timeoutSeconds: overrides.timeoutSeconds ?? 5,
    maxRetries: 0,
    fetchImpl,
  });
}

describe("plan model adapter", () => {
  it("complete: returns the message content on a 200", async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "## برنامه ماشینی\n- شنبه | زیست | ۹۰" } }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );

    await expect(model(fetchImpl).complete("prompt")).resolves.toContain(
      "برنامه ماشینی",
    );
  });

  it("request: explicit max_tokens, and retry feedback as a system message", async () => {
    let captured: Record<string, unknown> | undefined;
    const fetchImpl: typeof fetch = async (_input, init) => {
      captured = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(
        JSON.stringify({ choices: [{ message: { content: "{}" } }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };

    await model(fetchImpl).complete("prompt", { retryFeedback: "validator says no" });

    expect(captured).toMatchObject({
      max_tokens: env.LLM_MAX_TOKENS,
      reasoning: { enabled: false },
      messages: [
        { role: "system", content: "validator says no" },
        { role: "user", content: "prompt" },
      ],
    });
  });

  it("cause: HTTP 500 is a PlanModelError with the response in cause", async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response("upstream boom", { status: 500 });

    const error = await model(fetchImpl).complete("prompt").catch((e) => e);
    expect(error).toBeInstanceOf(PlanModelError);
    expect(error.cause).toEqual({ status: 500, body: "upstream boom" });
  });

  it("cause: a network rejection is wrapped, not swallowed", async () => {
    const network = new Error("ECONNREFUSED");
    const fetchImpl: typeof fetch = async () => {
      throw network;
    };

    const error = await model(fetchImpl).complete("prompt").catch((e) => e);
    expect(error).toBeInstanceOf(PlanModelError);
    expect(error.cause).toBe(network);
  });

  it("cause: an aborted request (timeout) becomes PlanModelError", async () => {
    const fetchImpl: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
        });
      });

    const error = await model(fetchImpl, { timeoutSeconds: 0.01 })
      .complete("prompt")
      .catch((e) => e);
    expect(error).toBeInstanceOf(PlanModelError);
    expect((error.cause as Error).name).toBe("AbortError");
  });

  it("cause: a missing api key fails before any fetch", async () => {
    const fetchImpl: typeof fetch = async () => {
      throw new Error("should not be called");
    };

    const error = await model(fetchImpl, { apiKey: "" })
      .complete("prompt")
      .catch((e) => e);
    expect(error).toBeInstanceOf(PlanModelError);
    expect(error.cause).toBe("missing_api_key");
  });
});
