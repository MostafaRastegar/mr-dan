/**
 * OpenRouter adapter for the advisor's single prompt → text call.
 *
 * Plain `fetch`, same endpoint and keys as the RAG chat adapter. No SDK and no
 * new dependency. Every failure (missing key, HTTP non-2xx, timeout/abort,
 * malformed payload) is wrapped in `PlanModelError`; the provider body and the
 * original error stay in `cause`, never in the Persian user message.
 */

import { env } from "@/shared/env";
import { PlanModelError } from "@/modules/advising/domain/errors";
import type { PlanModelPort } from "@/modules/advising/domain/ports";

export interface OpenRouterPlanModelOptions {
  baseURL?: string;
  model?: string;
  apiKey?: string;
  timeoutSeconds?: number;
  maxRetries?: number;
  maxTokens?: number;
  /** Test seam only; production uses the global fetch. */
  fetchImpl?: typeof fetch;
}

type ChatMessage = { role: "system" | "user"; content: string };

type ChatPayload = {
  choices?: Array<{ message?: { content?: unknown } }>;
};

export class OpenRouterPlanModel implements PlanModelPort {
  private readonly baseURL: string;
  private readonly model: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly maxTokens: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OpenRouterPlanModelOptions = {}) {
    this.baseURL = options.baseURL ?? env.OPENROUTER_BASE_URL;
    this.model = options.model ?? env.LLM_MODEL;
    this.apiKey = options.apiKey ?? env.OPENROUTER_API_KEY;
    this.timeoutMs = (options.timeoutSeconds ?? env.LLM_TIMEOUT_SECONDS) * 1000;
    this.maxRetries = options.maxRetries ?? env.LLM_RETRY_ATTEMPTS;
    this.maxTokens = options.maxTokens ?? env.LLM_MAX_TOKENS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async complete(
    prompt: string,
    options: { retryFeedback?: string } = {},
  ): Promise<string> {
    if (!this.apiKey) throw new PlanModelError("missing_api_key");

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        return await this.once(prompt, options.retryFeedback);
      } catch (error) {
        lastError = error;
        if (attempt < this.maxRetries) {
          await new Promise((resolve) =>
            setTimeout(resolve, Math.pow(2, attempt) * 1000),
          );
        }
      }
    }
    throw lastError instanceof PlanModelError
      ? lastError
      : new PlanModelError(lastError);
  }

  private async once(prompt: string, retryFeedback?: string): Promise<string> {
    const messages: ChatMessage[] = retryFeedback
      ? [
          { role: "system", content: retryFeedback },
          { role: "user", content: prompt },
        ]
      : [{ role: "user", content: prompt }];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(
        `${this.baseURL.replace(/\/$/, "")}/chat/completions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model: this.model,
            messages,
            temperature: 0,
            max_tokens: this.maxTokens,
            // Reasoning models would burn the whole completion budget on hidden
            // reasoning and return empty content; the prompt already asks for
            // the JSON plan directly. Non-reasoning models ignore this flag.
            reasoning: { enabled: false },
            stream: false,
          }),
          signal: controller.signal,
        },
      );
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new PlanModelError({ status: response.status, body });
      }
      const payload = (await response.json()) as ChatPayload;
      const content = payload.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.trim().length === 0) {
        throw new PlanModelError("empty_completion");
      }
      return content;
    } catch (error) {
      // Already wrapped (HTTP/malformed) keeps its own cause; everything else
      // (network failure, abort) is wrapped here.
      throw error instanceof PlanModelError ? error : new PlanModelError(error);
    } finally {
      clearTimeout(timer);
    }
  }
}
