export type Severity = "red" | "yellow";

export type LintEngine = "decisions-api" | "responses-luna" | "local-heuristic";
export type PromptimiseEngine = "responses-luna" | "local-heuristic";

export type PromptScore =
  | "Slop / Chaotic"
  | "Rough Draft"
  | "Usable"
  | "Production Prompt";

export interface LintSpan {
  id: string;
  start: number;
  end: number;
  text: string;
  severity: Severity;
  reason: string;
  suggestion?: string;
  source: LintEngine;
}

export interface LintResult {
  spans: LintSpan[];
  promptScore: PromptScore;
  hasContradictions: boolean;
  engine: LintEngine;
  quotaExceeded?: boolean;
  note?: string;
}

export interface TextSegment {
  id: string;
  kind: "text";
  text: string;
}

export interface ChangeSegment {
  id: string;
  kind: "change";
  original: string;
  replacement: string;
  severity: Severity;
  reason: string;
  reverted: boolean;
}

export type PromptSegment = TextSegment | ChangeSegment;

export interface PromptimiseResult {
  segments: PromptSegment[];
  optimizedPrompt: string;
  engine: PromptimiseEngine;
  quotaExceeded?: boolean;
  note?: string;
}

export interface AuthSessionPublic {
  authenticated: boolean;
  user?: {
    sub: string;
    name?: string;
    email?: string;
  };
  hasDirectPlanScope: boolean;
  clientId?: string;
  expiresAt?: number;
}
