import { afterEach, describe, expect, it, vi } from "vitest";
import type { OAuthSession } from "@/lib/auth";
import {
  lintPromptWithFallback,
  lintWithDecisionsApi,
  promptimiseWithFallback,
  promptimiseWithResponsesLuna,
} from "@/lib/openai";

const ACTIVE_SESSION: OAuthSession = {
  accessToken: "tok_test_123",
  expiresAt: Date.now() + 3600_000,
  clientId: "oaiapp_test",
  hasDirectPlanScope: true,
  user: { sub: "user_1", name: "Dhruv" },
};

describe("OpenAI Decisions & GPT-6 Luna clients", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("queries POST /v1/decisions with gpt-6-luna and maps span answers", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          model: "gpt-6-luna",
          answers: [
            { type: "choice", name: "span_0", choice: "yellow" },
            { type: "score", name: "prompt_clarity", choice: "Rough Draft" },
            { type: "predicate", name: "has_contradictions", probability: 0.85 },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await lintWithDecisionsApi("Make lighting better.", "tok_test_123");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/decisions");
    const sent = JSON.parse(init.body as string);
    expect(sent.model).toBe("gpt-6-luna");
    expect(res.engine).toBe("decisions-api");
    expect(res.promptScore).toBe("Rough Draft");
    expect(res.hasContradictions).toBe(true);
    expect(res.spans[0].severity).toBe("yellow");
  });

  it("falls back from Decisions API to Responses Luna and handles weekly quota caps", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Forbidden", { status: 403 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            output_text: JSON.stringify({
              promptScore: "Usable",
              hasContradictions: false,
              spans: [
                {
                  text: "lighting",
                  severity: "yellow",
                  reason: "Use graphics term",
                  suggestion: "global illumination",
                },
              ],
            }),
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const fallbackRes = await lintPromptWithFallback("Fix lighting.", ACTIVE_SESSION);
    expect(fallbackRes.engine).toBe("responses-luna");
    expect(fallbackRes.spans[0].suggestion).toBe("global illumination");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: { code: "subscription_sharing_usage_limit_exceeded" } }),
          { status: 429 },
        ),
      ),
    );

    const capped = await lintPromptWithFallback("Yo fix lighting", ACTIVE_SESSION);
    expect(capped.engine).toBe("local-heuristic");
    expect(capped.quotaExceeded).toBe(true);
  });

  it("optimizes prompt via POST /v1/responses with gpt-6-luna structured segments", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          output_text: JSON.stringify({
            segments: [
              { kind: "text", text: "Enable ", original: null, replacement: null, severity: null, reason: null },
              {
                kind: "change",
                text: null,
                original: "better lighting",
                replacement: "physically accurate global illumination",
                severity: "yellow",
                reason: "Specifies exact rendering method.",
              },
              { kind: "text", text: ".", original: null, replacement: null, severity: null, reason: null },
            ],
          }),
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await promptimiseWithResponsesLuna("Enable better lighting.", "tok_test_123");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/responses");
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe("gpt-6-luna");
    expect(body.reasoning).toEqual({ effort: "low" });
    expect(result.engine).toBe("responses-luna");
    expect(result.optimizedPrompt).toBe("Enable physically accurate global illumination.");
    expect(result.segments).toHaveLength(3);
  });

  it("falls back to local optimizer when unauthenticated", async () => {
    const res = await promptimiseWithFallback("Make lighting better and mega cook.", null);
    expect(res.engine).toBe("local-heuristic");
    expect(res.optimizedPrompt).toContain("global illumination");
  });
});
