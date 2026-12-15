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
    <section className="overflow-hidden border border-neutral-900 bg-white shadow-[4px_4px_0px_0px_rgba(10,10,10,0.08)]">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-[#F4F3EF] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onEditRaw}
            className="inline-flex items-center gap-1.5 border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 transition hover:border-neutral-950 hover:bg-neutral-950 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Edit prompt</span>
          </button>
          <span className="font-mono-meta text-[11px] uppercase tracking-wider text-neutral-500">
            02 // HOVER ANY WORD TO REVERT
          </span>
        </div>

        <div className="font-mono-meta flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider">
          <span className="border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-emerald-800">
            {activeCount} upgraded
          </span>
          {revertedCount > 0 && (
            <span className="border border-neutral-300 bg-white px-2.5 py-0.5 text-neutral-700">
              {revertedCount} reverted
            </span>
          )}
        </div>
      </div>

      {/* Interactive token-mapped prompt */}
      <div className="font-editor min-h-64 whitespace-pre-wrap break-words p-6 text-neutral-950 sm:min-h-72">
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
                className="font-mono-meta mx-0.5 inline-flex cursor-pointer select-none items-center border border-dashed border-red-400 bg-red-50 px-1.5 py-0 text-[10px] font-semibold uppercase text-red-700 align-baseline hover:bg-red-100"
              >
                × filler
              </span>
            );
          }

          const words = displayText.split(/(\s+)/);
          const spanStyle = seg.reverted
            ? "border-b-2 border-dashed border-neutral-400 bg-neutral-100 text-neutral-700"
            : seg.severity === "red"
              ? "border-b-2 border-sky-500 bg-sky-50/90 text-neutral-950"
              : "border-b-2 border-emerald-500 bg-emerald-50/90 text-neutral-950";

          return (
            <span
              key={seg.id}
              data-segment-id={seg.id}
              className={`px-0.5 transition-colors ${spanStyle}`}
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
                    className="cursor-pointer hover:bg-amber-200/80 focus:bg-amber-200/80 focus:outline-none"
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 bg-[#F4F3EF] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600">
          {changeSegments.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => onSetAllReverted(true)}
                disabled={activeCount === 0}
                className="inline-flex items-center gap-1 border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-800 transition hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Revert all</span>
              </button>
              <button
                type="button"
                onClick={() => onSetAllReverted(false)}
                disabled={revertedCount === 0}
                className="inline-flex items-center gap-1 border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-800 transition hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-40"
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
          className="inline-flex items-center gap-2 bg-neutral-950 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#FF5500]"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-400" />
              <span>Copied</span>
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
