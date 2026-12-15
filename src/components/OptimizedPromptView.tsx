"use client";

import { useRef, useState } from "react";
import { ArrowLeft, Check, Copy, RotateCcw, Sparkles } from "lucide-react";
import { renderFinalPromptText } from "@/lib/spans";
import type { ChangeSegment, PromptSegment } from "@/lib/types";
import { HoverRevertCard } from "./HoverRevertCard";

interface OptimizedPromptViewProps {
  segments: PromptSegment[];
  onToggleRevert: (segmentId: string) => void;
  onSetAllReverted: (reverted: boolean) => void;
  onEditRaw: () => void;
}

export function OptimizedPromptView({
  segments,
  onToggleRevert,
  onSetAllReverted,
  onEditRaw,
}: OptimizedPromptViewProps) {
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hovered, setHovered] = useState<{
    segmentId: string;
    top: number;
    left: number;
    placement: "above" | "below";
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const changeSegments = segments.filter((s): s is ChangeSegment => s.kind === "change");
  const revertedCount = changeSegments.filter((s) => s.reverted).length;
  const activeCount = changeSegments.length - revertedCount;

  const hoveredSegment = hovered
    ? changeSegments.find((s) => s.id === hovered.segmentId) ?? null
    : null;

  function cancelClose() {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function scheduleClose() {
    cancelClose();
    closeTimerRef.current = setTimeout(() => setHovered(null), 130);
  }

  function openForTarget(segmentId: string, el: HTMLElement) {
    cancelClose();
    const rect = el.getBoundingClientRect();
    const clampedLeft = Math.min(Math.max(rect.left + rect.width / 2, 160), window.innerWidth - 160);
    const placeAbove = rect.top > 220;
    setHovered({
      segmentId,
      top: placeAbove ? rect.top - 2 : rect.bottom + 2,
      left: clampedLeft,
      placement: placeAbove ? "above" : "below",
    });
  }

  async function handleCopy() {
    const text = renderFinalPromptText(segments);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEditRaw}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Edit prompt</span>
          </button>
          <span className="text-xs text-slate-500">
            Hover any highlighted word to revert it
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
            {activeCount} upgraded
          </span>
          {revertedCount > 0 && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              {revertedCount} reverted
            </span>
          )}
        </div>
      </div>

      {/* Interactive token-mapped prompt */}
      <div className="font-editor min-h-64 whitespace-pre-wrap break-words p-5 text-slate-900 sm:min-h-72">
        {segments.map((seg) => {
          if (seg.kind === "text") {
            return <span key={seg.id}>{seg.text}</span>;
          }

          const displayText = seg.reverted ? seg.original : seg.replacement;

          if (!displayText) {
            return (
              <span
                key={seg.id}
                tabIndex={0}
                data-segment-id={seg.id}
                onMouseEnter={(e) => openForTarget(seg.id, e.currentTarget)}
                onMouseLeave={scheduleClose}
                onFocus={(e) => openForTarget(seg.id, e.currentTarget)}
                onBlur={scheduleClose}
                className="mx-0.5 inline-flex cursor-pointer select-none items-center rounded border border-dashed border-red-300 bg-red-50 px-1.5 py-0 text-[11px] font-medium text-red-600 align-baseline hover:bg-red-100"
              >
                × filler
              </span>
            );
          }

          const words = displayText.split(/(\s+)/);
          const spanStyle = seg.reverted
            ? "border-b-2 border-dashed border-slate-400 bg-slate-100/80 text-slate-700"
            : seg.severity === "red"
              ? "border-b-2 border-sky-400 bg-sky-50/90 text-slate-900"
              : "border-b-2 border-emerald-400 bg-emerald-50/90 text-slate-900";

          return (
            <span
              key={seg.id}
              data-segment-id={seg.id}
              className={`rounded-xs px-0.5 transition-colors ${spanStyle}`}
            >
              {words.map((token, idx) =>
                /^\s+$/.test(token) ? (
                  <span key={idx}>{token}</span>
                ) : (
                  <span
                    key={idx}
                    tabIndex={0}
                    onMouseEnter={(e) => openForTarget(seg.id, e.currentTarget)}
                    onMouseLeave={scheduleClose}
                    onFocus={(e) => openForTarget(seg.id, e.currentTarget)}
                    onBlur={scheduleClose}
                    className="cursor-pointer rounded-xs hover:bg-amber-200/70 focus:bg-amber-200/70 focus:outline-none"
                  >
                    {token}
                  </span>
                ),
              )}
            </span>
          );
        })}
      </div>

      {/* Footer actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {changeSegments.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => onSetAllReverted(true)}
                disabled={activeCount === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-45"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Revert all</span>
              </button>
              <button
                type="button"
                onClick={() => onSetAllReverted(false)}
                disabled={revertedCount === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-45"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Re-apply all</span>
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-400" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>Copy Prompt</span>
            </>
          )}
        </button>
      </div>

      {hovered && hoveredSegment && (
        <HoverRevertCard
          segment={hoveredSegment}
          position={{
            top: hovered.top,
            left: hovered.left,
            placement: hovered.placement,
          }}
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          onToggleRevert={(id) => {
            onToggleRevert(id);
          }}
        />
      )}
    </section>
  );
}
