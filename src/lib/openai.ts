import type { OAuthSession } from "./auth";
import {
  normalizeModelSegments,
  renderFinalPromptText,
  resolveNonOverlappingSpans,
} from "./spans";
import type {
  LintResult,
  LintSpan,
  PromptimiseResult,
  PromptScore,
  Severity,
} from "./types";
import {
  analyzePromptLocally,
  extractLintCandidates,
  translatePromptLocally,
} from "./xqcRules";

const OPENAI_DECISIONS_URL = "https://api.openai.com/v1/decisions";
const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";
const GPT_LUNA_MODEL = "gpt-6-luna";

const VALID_SCORES = new Set<PromptScore>([
  "Slop / Chaotic",
  "Rough Draft",
  "Usable",
  "Production Prompt",
]);

class OpenAIRequestError extends Error {
  status: number;
  quotaExceeded: boolean;

  constructor(status: number, message: string, quotaExceeded = false) {
    super(message);
    this.status = status;
    this.quotaExceeded = quotaExceeded;
  }
}

async function postOpenAIJson<T>(
  url: string,
  accessToken: string,
  payload: unknown,
): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    const quotaExceeded =
      res.status === 429 && bodyText.includes("subscription_sharing_usage_limit_exceeded");
    throw new OpenAIRequestError(
      res.status,
      `OpenAI ${new URL(url).pathname} failed (${res.status}): ${bodyText.slice(0, 240)}`,
      quotaExceeded,
    );
  }

  return (await res.json()) as T;
}

interface DecisionsResponse {
  model?: string;
  answers?: Array<{
    type?: string;
    name?: string;
    choice?: string;
    score?: string;
    level?: string;
    probability?: number;
  }>;
}

/**
 * Classifies rough prompt spans using OpenAI Decisions API (`gpt-6-luna`).
 */
export async function lintWithDecisionsApi(
  prompt: string,
  accessToken: string,
): Promise<LintResult> {
  const candidates = extractLintCandidates(prompt);
  if (candidates.length === 0) {
    return analyzePromptLocally(prompt);
  }

  const questions: Array<Record<string, unknown>> = candidates.map((cand, i) => ({
    type: "choice",
    name: `span_${i}`,
    instructions:
      `Classify the highlighted phrase "${cand.text}" (chars ${cand.start}..${cand.end}) in this prompt.`,
    choices: [
      {
        value: "red",
        description:
          "Rage-filler, contradiction, profanity, or broken/unusable command missing an actionable target.",
      },
      {
        value: "yellow",
        description:
          "Informal slang or vague wording that should be upgraded to precise technical or prompt-engineering vocabulary.",
      },
      {
        value: "ok",
        description: "Already clear, concrete, and unambiguous.",
      },
    ],
  }));

  questions.push({
    type: "score",
    name: "prompt_clarity",
    instructions: "Rate how structured and usable this prompt is for a coding or AI agent.",
    levels: ["Slop / Chaotic", "Rough Draft", "Usable", "Production Prompt"],
  });

  questions.push({
    type: "predicate",
    name: "has_contradictions",
    instructions: "Does the prompt contain conflicting requirements or contradictory goals?",
  });

  const data = await postOpenAIJson<DecisionsResponse>(OPENAI_DECISIONS_URL, accessToken, {
    model: GPT_LUNA_MODEL,
    input: prompt,
    questions,
  });

  const answerMap = new Map<string, NonNullable<DecisionsResponse["answers"]>[number]>();
  for (const ans of data.answers ?? []) {
    if (ans.name) answerMap.set(ans.name, ans);
  }

  const spans: LintSpan[] = [];
  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    const ans = answerMap.get(`span_${i}`);
    const verdict = ans?.choice;

    if (verdict === "red" || verdict === "yellow") {
      spans.push({
        id: `dec-${i}-${cand.start}`,
        start: cand.start,
        end: cand.end,
        text: cand.text,
        severity: verdict,
        reason:
          cand.localHint?.reason ||
          (verdict === "red"
            ? "Unclear, noisy, or non-actionable phrasing detected by Decisions API."
            : "Vague or casual phrasing upgradable to precise technical terminology."),
        suggestion: cand.localHint?.suggestion,
        source: "decisions-api",
      });
    } else if (!ans && cand.localHint) {
      spans.push(cand.localHint);
    }
  }

  const scoreAnswer = answerMap.get("prompt_clarity");
  const rawScore = scoreAnswer?.choice || scoreAnswer?.score || scoreAnswer?.level;
  const promptScore: PromptScore =
    rawScore && VALID_SCORES.has(rawScore as PromptScore)
      ? (rawScore as PromptScore)
      : analyzePromptLocally(prompt).promptScore;

  const contradictionProb = answerMap.get("has_contradictions")?.probability ?? 0;

  return {
    spans: resolveNonOverlappingSpans(spans),
    promptScore,
    hasContradictions: contradictionProb >= 0.65,
    engine: "decisions-api",
  };
}

interface ResponsesApiPayload {
  output_text?: string;
  output?: Array<{
    content?: Array<{
      type?: string;
      text?: string;
    }>;
  }>;
}

function extractResponsesText(res: ResponsesApiPayload): string {
  if (typeof res.output_text === "string" && res.output_text.trim()) {
    return res.output_text;
  }
  const chunks: string[] = [];
  for (const item of res.output ?? []) {
    for (const part of item.content ?? []) {
      if (typeof part.text === "string") {
        chunks.push(part.text);
      }
    }
  }
  return chunks.join("");
}

/**
 * Fallback lint pass using `gpt-6-luna` on `/v1/responses` when `/v1/decisions`
 * rejects direct-plan OAuth tokens or is unavailable.
 */
export async function lintWithResponsesLuna(
  prompt: string,
  accessToken: string,
): Promise<LintResult> {
  const payload = {
    model: GPT_LUNA_MODEL,
    reasoning: { effort: "none" },
    instructions:
      "Analyze the user's rough AI prompt like Grammarly for prompt engineering. Flag problematic spans with severity 'red' (filler/rage-rants, contradictions, missing target) or 'yellow' (vague words or slang upgradable to technical terms). Return exact verbatim substrings from the input.",
    input: prompt,
    text: {
      format: {
        type: "json_schema",
        name: "prompt_lint",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["promptScore", "hasContradictions", "spans"],
          properties: {
            promptScore: {
              type: "string",
              enum: ["Slop / Chaotic", "Rough Draft", "Usable", "Production Prompt"],
            },
            hasContradictions: { type: "boolean" },
            spans: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["text", "severity", "reason", "suggestion"],
                properties: {
                  text: { type: "string" },
                  severity: { type: "string", enum: ["red", "yellow"] },
                  reason: { type: "string" },
                  suggestion: { type: ["string", "null"] },
                },
              },
            },
          },
        },
      },
    },
  };

  const res = await postOpenAIJson<ResponsesApiPayload>(
    OPENAI_RESPONSES_URL,
    accessToken,
    payload,
  );
  const parsed = JSON.parse(extractResponsesText(res)) as {
    promptScore: PromptScore;
    hasContradictions: boolean;
    spans: Array<{
      text: string;
      severity: Severity;
      reason: string;
      suggestion: string | null;
    }>;
  };

  const localBaseline = analyzePromptLocally(prompt);
  const located: LintSpan[] = [];
  let searchFrom = 0;

  for (let i = 0; i < (parsed.spans ?? []).length; i++) {
    const item = parsed.spans[i];
    if (!item.text) continue;

    let idx = prompt.indexOf(item.text, searchFrom);
    if (idx === -1) idx = prompt.indexOf(item.text);
    if (idx === -1) continue;

    searchFrom = idx + item.text.length;
    located.push({
      id: `resp-${i}-${idx}`,
      start: idx,
      end: idx + item.text.length,
      text: item.text,
      severity: item.severity === "red" ? "red" : "yellow",
      reason: item.reason,
      suggestion: item.suggestion ?? undefined,
      source: "responses-luna",
    });
  }

  const nonOverlappingLocal = localBaseline.spans.filter(
    (local) => !located.some((m) => local.start < m.end && local.end > m.start),
  );

  return {
    spans: resolveNonOverlappingSpans([...located, ...nonOverlappingLocal]),
    promptScore: VALID_SCORES.has(parsed.promptScore)
      ? parsed.promptScore
      : localBaseline.promptScore,
    hasContradictions: Boolean(parsed.hasContradictions),
    engine: "responses-luna",
  };
}

/**
 * Runs the Decisions API linter when authenticated with direct plan scope,
 * falling back cleanly to Responses Luna or local heuristics on quota/auth gaps.
 */
export async function lintPromptWithFallback(
  prompt: string,
  session: OAuthSession | null,
): Promise<LintResult> {
  if (!prompt.trim()) {
    return analyzePromptLocally(prompt);
  }

  if (!session) {
    return {
      ...analyzePromptLocally(prompt),
      note: "Offline local linter active. Continue with ChatGPT for Decisions API + GPT-6 Luna.",
    };
  }

  if (!session.hasDirectPlanScope) {
    return {
      ...analyzePromptLocally(prompt),
      note: "Signed in without ChatGPT direct plan usage scope; running local linter.",
    };
  }

  try {
    return await lintWithDecisionsApi(prompt, session.accessToken);
  } catch (err) {
    if (err instanceof OpenAIRequestError && err.quotaExceeded) {
      return {
        ...analyzePromptLocally(prompt),
        quotaExceeded: true,
        note: "ChatGPT weekly per-app quota reached; using instant local linter.",
      };
    }

    try {
      const fallback = await lintWithResponsesLuna(prompt, session.accessToken);
      return {
        ...fallback,
        note: "Decisions API unavailable for this token; linted via GPT-6 Luna Responses API.",
      };
    } catch (innerErr) {
      const quotaExceeded = innerErr instanceof OpenAIRequestError && innerErr.quotaExceeded;
      return {
        ...analyzePromptLocally(prompt),
        quotaExceeded,
        note: quotaExceeded
          ? "ChatGPT weekly per-app quota reached; using instant local linter."
          : "OpenAI lint temporarily unavailable; using local heuristic linter.",
      };
    }
  }
}

/**
 * Optimizes a rough prompt into structured engineering instructions using `gpt-6-luna`
 * on `/v1/responses`, returning word/phrase-aligned segments for hover-to-revert.
 */
export async function promptimiseWithResponsesLuna(
  prompt: string,
  accessToken: string,
): Promise<PromptimiseResult> {
  const payload = {
    model: GPT_LUNA_MODEL,
    reasoning: { effort: "low" },
    instructions: [
      "You are the xQc Prompt Translator: convert chaotic, stream-of-consciousness, slang-filled, or vague prompts into crisp, usable engineering/AI prompts.",
      "Upgrade vague terms and slang into accurate technical terminology (for example: 'better lighting' -> 'physically accurate global illumination', 'mega cook' -> 'apply maximum reasoning depth and verify edge cases', 'swarm' -> 'orchestrate parallel sub-agents').",
      "Return an ordered `segments` array that concatenates cleanly into the improved prompt.",
      "Keep unaltered connecting words as `kind: 'text'`.",
      "Emit every improved/replaced/removed word or short phrase as `kind: 'change'` with `original`, `replacement`, `severity` ('red' for rage-filler/contradictions/broken commands, 'yellow' for vague/slang upgrades), and a brief `reason`.",
      "Keep change spans granular (word or short phrase level) so the user can hover individual upgraded terms and revert them independently.",
    ].join(" "),
    input: prompt,
    text: {
      format: {
        type: "json_schema",
        name: "promptimise_segments",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["segments"],
          properties: {
            segments: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["kind", "text", "original", "replacement", "severity", "reason"],
                properties: {
                  kind: { type: "string", enum: ["text", "change"] },
                  text: { type: ["string", "null"] },
                  original: { type: ["string", "null"] },
                  replacement: { type: ["string", "null"] },
                  severity: { type: ["string", "null"], enum: ["red", "yellow", null] },
                  reason: { type: ["string", "null"] },
                },
              },
            },
          },
        },
      },
    },
  };

  const res = await postOpenAIJson<ResponsesApiPayload>(
    OPENAI_RESPONSES_URL,
    accessToken,
    payload,
  );

  const parsed = JSON.parse(extractResponsesText(res)) as { segments?: unknown };
  const segments = normalizeModelSegments(parsed.segments);
  if (segments.length === 0) {
    return translatePromptLocally(prompt, "Model returned empty diff; applied local optimizer.");
  }

  return {
    segments,
    optimizedPrompt: renderFinalPromptText(segments),
    engine: "responses-luna",
  };
}

/**
 * Optimizes a prompt via `gpt-6-luna` when authenticated, with clean fallback
 * to the deterministic local translator.
 */
export async function promptimiseWithFallback(
  prompt: string,
  session: OAuthSession | null,
): Promise<PromptimiseResult> {
  if (!session) {
    return translatePromptLocally(
      prompt,
      "Offline optimizer used. Continue with ChatGPT to use GPT-6 Luna.",
    );
  }

  if (!session.hasDirectPlanScope) {
    return translatePromptLocally(
      prompt,
      "Direct ChatGPT plan usage not granted; using local optimizer.",
    );
  }

  try {
    return await promptimiseWithResponsesLuna(prompt, session.accessToken);
  } catch (err) {
    const quotaExceeded = err instanceof OpenAIRequestError && err.quotaExceeded;
    return translatePromptLocally(
      prompt,
      quotaExceeded
        ? "ChatGPT weekly per-app quota reached; used local optimizer."
        : "OpenAI request failed; used local optimizer.",
      quotaExceeded,
    );
  }
}
