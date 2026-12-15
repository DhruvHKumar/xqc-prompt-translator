import { buildSegmentsFromSpans, renderFinalPromptText, resolveNonOverlappingSpans } from "./spans";
import type { LintResult, LintSpan, PromptimiseResult, PromptScore, Severity } from "./types";

interface RuleEntry {
  pattern: RegExp;
  severity: Severity;
  reason: string;
  suggestion: string;
}

const XQC_RULES: RuleEntry[] = [
  // Red: rage-prompting filler, interjections, non-actionable imperatives
  {
    pattern: /\byo,?\s*(look,?\s*)+/gi,
    severity: "red",
    reason: "Stream filler adds noise without technical context.",
    suggestion: "",
  },
  {
    pattern: /\b(dude|bro|man),?\s*/gi,
    severity: "red",
    reason: "Conversational interjection distracts from prompt constraints.",
    suggestion: "",
  },
  {
    pattern: /\b(i don'?t care,?\s*just do it|just do it|before i get really mad|everybody back to work|fire yourself)\b/gi,
    severity: "red",
    reason: "Rage-prompting pressure; replace with explicit prioritization or verification constraints.",
    suggestion: "prioritize reliability and verify output before finishing",
  },
  {
    pattern: /\b(totally bugged|completely broken|dogshit|trash)\b/gi,
    severity: "red",
    reason: "Emotional bug label lacks reproducible failure symptoms.",
    suggestion: "experiencing reproducible runtime failures",
  },
  {
    pattern: /\bfix the physics\b/gi,
    severity: "red",
    reason: "Ambiguous target; specify physics variables (mass, gravity, colliders, damping).",
    suggestion: "stabilize rigidbody physics, lower center of mass, and clamp suspension forces",
  },
  {
    pattern: /\bfix it\b/gi,
    severity: "red",
    reason: "Unclear target; state the failing component and expected behavior.",
    suggestion: "resolve the failing behavior with deterministic validation",
  },
  {
    pattern: /\bmake it work\b/gi,
    severity: "red",
    reason: "Missing success criteria; define observable acceptance behavior.",
    suggestion: "ensure end-to-end execution passes acceptance checks",
  },

  // Yellow: xQc slang & imprecise wording upgradable to sharp engineering terms
  {
    pattern: /\b(mega\s*cook|cook hard)\b/gi,
    severity: "yellow",
    reason: "xQc slang: maps to high-effort reasoning and thorough verification.",
    suggestion: "apply maximum reasoning depth and verify edge cases",
  },
  {
    pattern: /\bswarm all the tasks\b/gi,
    severity: "yellow",
    reason: "xQc slang for multi-agent execution; specify parallel sub-agent orchestration.",
    suggestion: "orchestrate parallel sub-agents across independent subtasks",
  },
  {
    pattern: /\b(swarming|swarm)\b/gi,
    severity: "yellow",
    reason: "Colloquial term; clarify as parallel sub-agent execution.",
    suggestion: "execute via parallel sub-agents",
  },
  {
    pattern: /\b(make\s+(?:the\s+)?lighting\s+(?:way\s+|much\s+)?better|fix\s+(?:the\s+)?lighting)\b/gi,
    severity: "yellow",
    reason: "Vague lighting request; specify physically based rendering / global illumination.",
    suggestion: "enable physically accurate global illumination and balanced shadow cascades",
  },
  {
    pattern: /\b(better lighting|lighting)\b/gi,
    severity: "yellow",
    reason: "Vague visual term; specify physically based rendering / global illumination.",
    suggestion: "physically accurate global illumination and balanced shadow cascades",
  },
  {
    pattern: /\bflipping over like crazy\b/gi,
    severity: "yellow",
    reason: "Observed symptom; translate to vehicle physics parameters.",
    suggestion: "exhibiting excessive roll instability due to a high center of mass",
  },
  {
    pattern: /\bwheels are falling off into the void\b/gi,
    severity: "yellow",
    reason: "Casual bug description; specify wheel colliders and suspension limits.",
    suggestion: "detaching from wheel colliders because suspension travel is unclamped",
  },
  {
    pattern: /\bgo super fast\b/gi,
    severity: "yellow",
    reason: "Unbounded speed modifier; specify torque and velocity curve.",
    suggestion: "deliver high-torque acceleration with a tuned top-speed clamp",
  },
  {
    pattern: /\bmake it feel like\b/gi,
    severity: "yellow",
    reason: "Subjective comparison; frame as target mechanics and physics tuning.",
    suggestion: "replicate the core physics feel and handling loop of",
  },
  {
    pattern: /\b(look good|looks good|prettier)\b/gi,
    severity: "yellow",
    reason: "Subjective UI wording; replace with concrete visual design criteria.",
    suggestion: "clean visual hierarchy, consistent spacing, and WCAG AA contrast",
  },
  {
    pattern: /\b(super fast|really fast|fast)\b/gi,
    severity: "yellow",
    reason: "Vague latency goal; state measurable performance target.",
    suggestion: "low-latency execution (<150ms response budget)",
  },
  {
    pattern: /\b(stuff|things)\b/gi,
    severity: "yellow",
    reason: "Generic noun; name the exact modules, files, or components.",
    suggestion: "target modules and assets",
  },
  {
    pattern: /\b(clean code|not spaghetti)\b/gi,
    severity: "yellow",
    reason: "Informal code preference; specify modularity and typing constraints.",
    suggestion: "modular single-responsibility functions with strict types",
  },
  {
    pattern: /\bsmart\b/gi,
    severity: "yellow",
    reason: "Vague quality adjective; specify reasoning and validation behavior.",
    suggestion: "context-aware with explicit step-by-step constraint validation",
  },
];

const TECH_ACRONYMS = new Set([
  "JSON",
  "HTTP",
  "HTTPS",
  "HTML",
  "REST",
  "GRPC",
  "WCAG",
  "OAUTH",
  "PKCE",
  "OIDC",
  "SAML",
  "JWKS",
  "CORS",
  "CSRF",
  "UUID",
  "CRUD",
  "RBAC",
  "WASM",
  "YAML",
  "TOML",
  "CUDA",
  "VRAM",
  "AJAX",
  "NVME",
]);

const SHORTHAND_CAPS_RE = /\b[A-Z]{4,}\b/g;

/**
 * Runs instant deterministic xQc-slang and prompt-hygiene analysis.
 * Produces non-overlapping red/yellow underline spans and a baseline quality score.
 */
export function analyzePromptLocally(prompt: string): LintResult {
  if (!prompt.trim()) {
    return {
      spans: [],
      promptScore: "Rough Draft",
      hasContradictions: false,
      engine: "local-heuristic",
    };
  }

  const rawSpans: LintSpan[] = [];
  let idx = 0;

  for (const rule of XQC_RULES) {
    rule.pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.pattern.exec(prompt)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      rawSpans.push({
        id: `local-${idx++}`,
        start,
        end,
        text: match[0],
        severity: rule.severity,
        reason: rule.reason,
        suggestion: rule.suggestion,
        source: "local-heuristic",
      });
    }
  }

  SHORTHAND_CAPS_RE.lastIndex = 0;
  let capsMatch: RegExpExecArray | null;
  while ((capsMatch = SHORTHAND_CAPS_RE.exec(prompt)) !== null) {
    const word = capsMatch[0];
    if (TECH_ACRONYMS.has(word)) continue;
    rawSpans.push({
      id: `local-${idx++}`,
      start: capsMatch.index,
      end: capsMatch.index + word.length,
      text: word,
      severity: "red",
      reason: "All-caps emphasis reads as noise; use explicit priority constraints instead.",
      suggestion: word.toLowerCase(),
      source: "local-heuristic",
    });
  }

  const spans = resolveNonOverlappingSpans(rawSpans);
  const redCount = spans.filter((s) => s.severity === "red").length;
  const yellowCount = spans.filter((s) => s.severity === "yellow").length;

  let promptScore: PromptScore = "Production Prompt";
  if (redCount >= 2 || (redCount >= 1 && yellowCount >= 2)) {
    promptScore = "Slop / Chaotic";
  } else if (redCount >= 1 || yellowCount >= 2) {
    promptScore = "Rough Draft";
  } else if (yellowCount === 1 || prompt.trim().length < 25) {
    promptScore = "Usable";
  }

  return {
    spans,
    promptScore,
    hasContradictions: false,
    engine: "local-heuristic",
  };
}

export interface LintCandidate {
  start: number;
  end: number;
  text: string;
  localHint?: LintSpan;
}

function pushTrimmedGap(
  prompt: string,
  from: number,
  to: number,
  candidates: LintCandidate[],
) {
  if (to <= from || candidates.length >= 32) return;
  const slice = prompt.slice(from, to);
  const offset = slice.search(/\S/);
  if (offset === -1) return;
  const trimmed = slice.trim();
  if (trimmed.length < 6) return;
  candidates.push({
    start: from + offset,
    end: from + offset + trimmed.length,
    text: trimmed,
  });
}

/**
 * Extracts candidate clauses and local rule matches (up to 32 items) so
 * OpenAI Decisions API can classify arbitrary user phrases alongside known slang.
 */
export function extractLintCandidates(prompt: string): LintCandidate[] {
  const local = analyzePromptLocally(prompt);
  const candidates: LintCandidate[] = local.spans.map((span) => ({
    start: span.start,
    end: span.end,
    text: span.text,
    localHint: span,
  }));

  const clauseRe = /[^.!?\n,;]+/g;
  let match: RegExpExecArray | null;
  while ((match = clauseRe.exec(prompt)) !== null && candidates.length < 32) {
    const clauseStart = match.index;
    const clauseEnd = clauseStart + match[0].length;
    const overlappingHints = local.spans.filter(
      (s) => s.start < clauseEnd && s.end > clauseStart,
    );

    if (overlappingHints.length === 0) {
      pushTrimmedGap(prompt, clauseStart, clauseEnd, candidates);
      continue;
    }

    let cursor = clauseStart;
    for (const hint of overlappingHints) {
      pushTrimmedGap(prompt, cursor, hint.start, candidates);
      cursor = Math.max(cursor, hint.end);
    }
    pushTrimmedGap(prompt, cursor, clauseEnd, candidates);
  }

  return candidates.sort((a, b) => a.start - b.start).slice(0, 32);
}

/**
 * Deterministic fallback prompt optimizer when OpenAI OAuth is not connected
 * or when subscription quota is reached.
 */
export function translatePromptLocally(prompt: string, note?: string, quotaExceeded?: boolean): PromptimiseResult {
  const { spans } = analyzePromptLocally(prompt);
  const segments = buildSegmentsFromSpans(prompt, spans);
  const optimizedPrompt = renderFinalPromptText(segments);

  return {
    segments,
    optimizedPrompt,
    engine: "local-heuristic",
    quotaExceeded,
    note,
  };
}

export const DEMO_PROMPTS: Array<{ label: string; prompt: string }> = [
  {
    label: "Car Physics Rage",
    prompt:
      "Yo, look, look, look! The car is totally bugged, man, it's flipping over like crazy and the wheels are falling off into the void. Fix the physics, make it feel like Hill Climb Racing, go super fast, swarm all the tasks, and mega cook right now, I don't care, just do it!",
  },
  {
    label: "Lighting & Vibe",
    prompt:
      "Dude make the lighting way better and make the UI look good, not spaghetti, fix it fast so the game feels clean and smart.",
  },
  {
    label: "Agent Swarm Rush",
    prompt:
      "Bro listen, swarm this whole feature, fix the stuff that is completely broken, and mega cook before I get really mad.",
  },
];
