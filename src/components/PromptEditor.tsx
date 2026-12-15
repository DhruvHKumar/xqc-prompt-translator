"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowRight, Eraser, Loader2 } from "lucide-react";
import { resolveNonOverlappingSpans } from "@/lib/spans";
import type { LintSpan, PromptScore } from "@/lib/types";
import { DEMO_PROMPTS } from "@/lib/xqcRules";

interface PromptEditorProps {
  value: string;
  spans: LintSpan[];
  promptScore: PromptScore;
  hasContradictions: boolean;
  isLinting: boolean;
  isOptimizing: boolean;
  onChange: (value: string) => void;
  onPromptimise: () => void;
}

const SCORE_BADGE_STYLE: Record<PromptScore, string> = {
  "Slop / Chaotic": "border-red-300 bg-red-50 text-red-700",
  "Rough Draft": "border-amber-300 bg-amber-50 text-amber-800",
  Usable: "border-sky-300 bg-sky-50 text-sky-800",
  "Production Prompt": "border-emerald-300 bg-emerald-50 text-emerald-800",
};

function renderHighlightedSegments(text: string, spans: LintSpan[]) {
  const ordered = resolveNonOverlappingSpans(spans);
  if (ordered.length === 0) {
    return <span>{text || " "}</span>;
  }

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  for (const span of ordered) {
    if (span.start > cursor) {
      nodes.push(<span key={`t-${cursor}`}>{text.slice(cursor, span.start)}</span>);
    }
    nodes.push(
      <mark
        key={span.id}
        className={`text-transparent ${
          span.severity === "red" ? "underline-red" : "underline-yellow"
        }`}
      >
        {text.slice(span.start, span.end)}
      </mark>,
    );
    cursor = span.end;
  }

  if (cursor < text.length) {
    nodes.push(<span key={`t-${cursor}`}>{text.slice(cursor)}</span>);
  }

  if (text.endsWith("\n")) {
    nodes.push(<span key="nl-pad">{"\u200b"}</span>);
  }

  return nodes;
}

export function PromptEditor({
  value,
  spans,
  promptScore,
  hasContradictions,
  isLinting,
  isOptimizing,
  onChange,
  onPromptimise,
}: PromptEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const [caretPos, setCaretPos] = useState(0);

  const orderedSpans = useMemo(() => resolveNonOverlappingSpans(spans), [spans]);
  const redCount = orderedSpans.filter((s) => s.severity === "red").length;
  const yellowCount = orderedSpans.filter((s) => s.severity === "yellow").length;

  const activeSpan = useMemo(
    () => orderedSpans.find((s) => caretPos >= s.start && caretPos <= s.end) ?? null,
    [orderedSpans, caretPos],
  );

  function syncScroll() {
    if (!textareaRef.current || !mirrorRef.current) return;
    mirrorRef.current.scrollTop = textareaRef.current.scrollTop;
  }

  function updateCaret() {
    if (!textareaRef.current) return;
    setCaretPos(textareaRef.current.selectionStart ?? 0);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (value.trim() && !isOptimizing) {
        onPromptimise();
      }
    }
  }

  return (
    <section className="overflow-hidden border border-neutral-900 bg-white shadow-[4px_4px_0px_0px_rgba(10,10,10,0.08)]">
      {/* Studious editorial toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-[#F4F3EF] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono-meta mr-1.5 text-[10px] font-semibold uppercase tracking-widest text-neutral-500">
            01 // SAMPLES
          </span>
          {DEMO_PROMPTS.map((demo) => (
            <button
              key={demo.label}
              type="button"
              onClick={() => {
                onChange(demo.prompt);
                textareaRef.current?.focus();
              }}
              className="border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 transition hover:border-neutral-900 hover:bg-neutral-950 hover:text-white"
            >
              {demo.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="font-mono-meta inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-neutral-500 transition hover:text-neutral-950"
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
          <span
            className={`font-mono-meta border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${SCORE_BADGE_STYLE[promptScore]}`}
          >
            {promptScore}
          </span>
        </div>
      </div>

      {/* Synchronized Grammarly-style Underline Editor */}
      <div className="relative h-64 w-full bg-white sm:h-72">
        <div
          ref={mirrorRef}
          aria-hidden="true"
          className="font-editor pointer-events-none absolute inset-0 overflow-y-auto whitespace-pre-wrap break-words p-6 text-transparent"
          style={{ scrollbarGutter: "stable" }}
        >
          {renderHighlightedSegments(value, orderedSpans)}
        </div>

        <textarea
          id="prompt-input"
          name="prompt"
          ref={textareaRef}
          aria-label="Rough prompt input"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setCaretPos(e.target.selectionStart ?? 0);
          }}
          onScroll={syncScroll}
          onClick={updateCaret}
          onKeyUp={updateCaret}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          placeholder="Paste your raw prompt here... (e.g. 'Yo fix the lighting and make the car go super fast and mega cook this right now')"
          className="font-editor relative z-10 h-full w-full resize-none overflow-y-auto bg-transparent p-6 text-neutral-950 caret-neutral-950 placeholder:text-neutral-400 focus:outline-none"
          style={{ scrollbarGutter: "stable" }}
        />
      </div>

      {/* Diagnostic & Promptimise action footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 bg-[#F4F3EF] px-4 py-3">
        <div className="min-w-0 flex-1 text-xs text-neutral-700">
          {activeSpan ? (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-mono-meta inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  activeSpan.severity === "red"
                    ? "bg-red-100 text-red-700"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {activeSpan.severity}
              </span>
              <span className="font-semibold text-neutral-950">&ldquo;{activeSpan.text}&rdquo;</span>
              <span className="text-neutral-600">— {activeSpan.reason}</span>
              {activeSpan.suggestion && (
                <span className="font-medium text-emerald-700">
                  → {activeSpan.suggestion}
                </span>
              )}
            </div>
          ) : (
            <div className="font-mono-meta flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-wider text-neutral-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                <span>{redCount} red</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                <span>{yellowCount} yellow</span>
              </span>
              {hasContradictions && (
                <span className="bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                  Contradiction
                </span>
              )}
              {isLinting && (
                <span className="inline-flex items-center gap-1 text-neutral-500">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>Decisions API</span>
                </span>
              )}
              <span className="hidden text-neutral-400 sm:inline">
                Enter = Promptimise · Shift+Enter = Newline
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onPromptimise}
          disabled={!value.trim() || isOptimizing}
          className="inline-flex items-center gap-2 bg-[#FF5500] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-neutral-950 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isOptimizing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Promptimising...</span>
            </>
          ) : (
            <>
              <span>Promptimise</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </section>
  );
}
