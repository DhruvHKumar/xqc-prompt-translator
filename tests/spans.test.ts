import { describe, expect, it } from "vitest";
import {
  buildSegmentsFromSpans,
  normalizeModelSegments,
  renderFinalPromptText,
  resolveNonOverlappingSpans,
  setAllSegmentsReverted,
  toggleSegmentRevert,
} from "@/lib/spans";
import type { LintSpan } from "@/lib/types";

describe("spans helpers", () => {
  it("resolves overlapping spans preferring red severity", () => {
    const spans: LintSpan[] = [
      {
        id: "y1",
        start: 3,
        end: 14,
        text: "fix physics",
        severity: "yellow",
        reason: "vague",
        source: "local-heuristic",
      },
      {
        id: "r1",
        start: 3,
        end: 14,
        text: "fix physics",
        severity: "red",
        reason: "broken",
        source: "local-heuristic",
      },
    ];

    const resolved = resolveNonOverlappingSpans(spans);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].id).toBe("r1");
  });

  it("builds ordered segments and toggles single-word revert cleanly", () => {
    const prompt = "Fix the lighting and mega cook this.";
    const spans: LintSpan[] = [
      {
        id: "s1",
        start: 8,
        end: 16,
        text: "lighting",
        severity: "yellow",
        reason: "Use graphics terminology.",
        suggestion: "global illumination",
        source: "local-heuristic",
      },
      {
        id: "s2",
        start: 21,
        end: 30,
        text: "mega cook",
        severity: "yellow",
        reason: "Stream slang.",
        suggestion: "apply maximum reasoning depth",
        source: "local-heuristic",
      },
    ];

    const segments = buildSegmentsFromSpans(prompt, spans);
    expect(renderFinalPromptText(segments)).toBe(
      "Fix the global illumination and apply maximum reasoning depth this.",
    );

    const firstChange = segments.find((s) => s.kind === "change");
    expect(firstChange).toBeDefined();

    const revertedOne = toggleSegmentRevert(segments, firstChange!.id);
    expect(renderFinalPromptText(revertedOne)).toBe(
      "Fix the lighting and apply maximum reasoning depth this.",
    );

    const reappliedOne = toggleSegmentRevert(revertedOne, firstChange!.id);
    expect(renderFinalPromptText(reappliedOne)).toBe(
      "Fix the global illumination and apply maximum reasoning depth this.",
    );

    const revertedAll = setAllSegmentsReverted(segments, true);
    expect(renderFinalPromptText(revertedAll)).toBe(prompt);
  });

  it("normalizes LLM JSON segments and drops empty or no-op entries", () => {
    const normalized = normalizeModelSegments([
      { kind: "text", text: "Update ", original: null, replacement: null, severity: null, reason: null },
      { kind: "change", text: null, original: "yo", replacement: "", severity: "red", reason: "filler" },
      { kind: "change", text: null, original: "the ", replacement: "the ", severity: "yellow", reason: "noop" },
      {
        kind: "change",
        text: null,
        original: "lighting",
        replacement: "global illumination",
        severity: "yellow",
        reason: "precise term",
      },
    ]);

    expect(normalized).toHaveLength(4);
    expect(normalized[0]).toMatchObject({ kind: "text", text: "Update " });
    expect(normalized[1]).toMatchObject({ kind: "change", original: "yo", replacement: "", reverted: false });
    expect(normalized[2]).toMatchObject({ kind: "text", text: "the " });
    expect(normalized[3]).toMatchObject({
      kind: "change",
      original: "lighting",
      replacement: "global illumination",
    });
    expect(renderFinalPromptText(normalized)).toBe("Update the global illumination");
  });
});
