import type { LintSpan, PromptSegment, Severity } from "./types";

const SEVERITY_PRIORITY: Record<Severity, number> = {
  red: 2,
  yellow: 1,
};

/**
 * Sorts and resolves overlapping lint spans, preferring higher severity
 * (`red` over `yellow`) and longer spans when start positions tie.
 */
export function resolveNonOverlappingSpans(spans: LintSpan[]): LintSpan[] {
  const valid = spans.filter(
    (s) => Number.isInteger(s.start) && Number.isInteger(s.end) && s.start >= 0 && s.end > s.start,
  );

  const sorted = [...valid].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const sevDiff = SEVERITY_PRIORITY[b.severity] - SEVERITY_PRIORITY[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return b.end - b.start - (a.end - a.start);
  });

  const resolved: LintSpan[] = [];
  for (const span of sorted) {
    const prev = resolved[resolved.length - 1];
    if (!prev || span.start >= prev.end) {
      resolved.push(span);
      continue;
    }

    const replacesPrev =
      SEVERITY_PRIORITY[span.severity] > SEVERITY_PRIORITY[prev.severity] &&
      span.end - span.start >= prev.end - prev.start;
    if (replacesPrev) {
      resolved[resolved.length - 1] = span;
    }
  }

  return resolved;
}

/**
 * Converts a prompt and non-overlapping lint spans into ordered `PromptSegment[]`.
 */
export function buildSegmentsFromSpans(prompt: string, spans: LintSpan[]): PromptSegment[] {
  const ordered = resolveNonOverlappingSpans(spans);
  const segments: PromptSegment[] = [];
  let cursor = 0;

  for (let i = 0; i < ordered.length; i++) {
    const span = ordered[i];
    if (span.start > cursor) {
      segments.push({
        id: `txt-${cursor}-${span.start}`,
        kind: "text",
        text: prompt.slice(cursor, span.start),
      });
    }

    const original = prompt.slice(span.start, span.end);
    const replacement = span.suggestion ?? original;
    if (replacement === original) {
      segments.push({
        id: `txt-${span.start}-${span.end}`,
        kind: "text",
        text: original,
      });
    } else {
      segments.push({
        id: `chg-${i}-${span.start}`,
        kind: "change",
        original,
        replacement,
        severity: span.severity,
        reason: span.reason,
        reverted: false,
      });
    }
    cursor = span.end;
  }

  if (cursor < prompt.length) {
    segments.push({
      id: `txt-${cursor}-${prompt.length}`,
      kind: "text",
      text: prompt.slice(cursor),
    });
  }

  return mergeAdjacentTextSegments(segments);
}

/**
 * Merges neighboring unchanged text segments to keep rendering clean.
 */
export function mergeAdjacentTextSegments(segments: PromptSegment[]): PromptSegment[] {
  const merged: PromptSegment[] = [];
  for (const seg of segments) {
    if (seg.kind === "text" && seg.text.length === 0) continue;

    const prev = merged[merged.length - 1];
    if (seg.kind === "text" && prev && prev.kind === "text") {
      prev.text += seg.text;
      continue;
    }
    merged.push({ ...seg });
  }
  return merged;
}

/**
 * Normalizes structured segments emitted by an LLM into safe `PromptSegment[]`.
 */
export function normalizeModelSegments(rawSegments: unknown): PromptSegment[] {
  if (!Array.isArray(rawSegments)) return [];

  const out: PromptSegment[] = [];
  for (let i = 0; i < rawSegments.length; i++) {
    const item = rawSegments[i];
    if (!item || typeof item !== "object") continue;

    const rec = item as Record<string, unknown>;
    const kind = rec.type === "change" || rec.kind === "change" ? "change" : "text";

    if (kind === "text") {
      const text = typeof rec.text === "string" ? rec.text : "";
      if (text) {
        out.push({ id: `txt-${i}`, kind: "text", text });
      }
      continue;
    }

    const original = typeof rec.original === "string" ? rec.original : "";
    const replacement = typeof rec.replacement === "string" ? rec.replacement : "";
    const severity: Severity = rec.severity === "red" ? "red" : "yellow";
    const reason =
      typeof rec.reason === "string" && rec.reason.trim()
        ? rec.reason.trim()
        : "Upgraded to clearer technical phrasing.";

    if (!original && !replacement) continue;
    if (original === replacement) {
      out.push({ id: `txt-${i}`, kind: "text", text: replacement });
      continue;
    }

    out.push({
      id: `chg-${i}`,
      kind: "change",
      original,
      replacement,
      severity,
      reason,
      reverted: false,
    });
  }

  return mergeAdjacentTextSegments(out);
}

/**
 * Reconstructs the clean prompt string from segments, preserving newlines while
 * tidying extra inline spaces around reverted or removed filler spans.
 */
export function renderFinalPromptText(segments: PromptSegment[]): string {
  const raw = segments
    .map((seg) => {
      if (seg.kind === "text") return seg.text;
      return seg.reverted ? seg.original : seg.replacement;
    })
    .join("");

  return raw
    .split("\n")
    .map((line) =>
      line
        .replace(/[ \t]{2,}/g, " ")
        .replace(/\s+([,.;:!?])/g, "$1")
        .trim(),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Toggles `reverted` state for a single change segment.
 */
export function toggleSegmentRevert(
  segments: PromptSegment[],
  segmentId: string,
): PromptSegment[] {
  return segments.map((seg) =>
    seg.kind === "change" && seg.id === segmentId ? { ...seg, reverted: !seg.reverted } : seg,
  );
}

/**
 * Sets `reverted` state across all change segments.
 */
export function setAllSegmentsReverted(
  segments: PromptSegment[],
  reverted: boolean,
): PromptSegment[] {
  return segments.map((seg) => (seg.kind === "change" ? { ...seg, reverted } : seg));
}
