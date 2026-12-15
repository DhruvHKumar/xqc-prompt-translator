import { describe, expect, it } from "vitest";
import {
  analyzePromptLocally,
  DEMO_PROMPTS,
  extractLintCandidates,
  translatePromptLocally,
} from "@/lib/xqcRules";

describe("xqcRules", () => {
  it("flags red and yellow underlines on chaotic xQc demo prompt", () => {
    const result = analyzePromptLocally(DEMO_PROMPTS[0].prompt);

    const redSpans = result.spans.filter((s) => s.severity === "red");
    const yellowSpans = result.spans.filter((s) => s.severity === "yellow");

    expect(redSpans.length).toBeGreaterThanOrEqual(2);
    expect(yellowSpans.length).toBeGreaterThanOrEqual(3);
    expect(result.promptScore).toBe("Slop / Chaotic");

    // Ensure spans are strictly non-overlapping and match exact substrings
    for (let i = 0; i < result.spans.length; i++) {
      const span = result.spans[i];
      expect(DEMO_PROMPTS[0].prompt.slice(span.start, span.end)).toBe(span.text);
      if (i > 0) {
        expect(span.start).toBeGreaterThanOrEqual(result.spans[i - 1].end);
      }
    }
  });

  it("scores clean engineering prompts as Production Prompt", () => {
    const clean =
      "Implement a TypeScript REST endpoint using OAuth PKCE verification and return deterministic JSON errors with unit tests.";
    const result = analyzePromptLocally(clean);

    expect(result.spans).toHaveLength(0);
    expect(result.promptScore).toBe("Production Prompt");
  });

  it("extracts novel clauses alongside rule hits for Decisions API", () => {
    const prompt = "Please make the shader kinda shiny and mega cook the shadows.";
    const candidates = extractLintCandidates(prompt);

    expect(candidates.some((c) => c.text.toLowerCase() === "mega cook")).toBe(true);
    expect(candidates.some((c) => c.text.includes("shader kinda shiny"))).toBe(true);
  });

  it("translates rough prompt locally with revertible changes", () => {
    const prompt = "Yo, look! Make lighting better and mega cook.";
    const res = translatePromptLocally(prompt);

    expect(res.engine).toBe("local-heuristic");
    expect(res.optimizedPrompt).toContain("global illumination");
    expect(res.optimizedPrompt).toContain("apply maximum reasoning depth");
    expect(res.segments.some((s) => s.kind === "change")).toBe(true);
  });
});
