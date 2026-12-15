"use client";

import { RotateCcw, Sparkles } from "lucide-react";
import type { ChangeSegment } from "@/lib/types";

interface HoverRevertCardProps {
  segment: ChangeSegment;
  position: { top: number; left: number; placement: "above" | "below" };
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onToggleRevert: (segmentId: string) => void;
}

export function HoverRevertCard({
  segment,
  position,
  onMouseEnter,
  onMouseLeave,
  onToggleRevert,
}: HoverRevertCardProps) {
  const isReverted = segment.reverted;
  const placementClass =
    position.placement === "above" ? "-translate-y-full pb-2" : "pt-2";

  return (
    <div
      role="dialog"
      aria-label="Word change details"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ top: position.top, left: position.left }}
      className={`fixed z-50 w-72 -translate-x-1/2 ${placementClass}`}
    >
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xl ring-1 ring-slate-950/5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
              segment.severity === "red"
                ? "bg-red-50 text-red-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {segment.severity === "red" ? "Red Fix" : "Yellow Upgrade"}
          </span>
          {isReverted && (
            <span className="text-[10px] font-medium text-slate-400">Reverted</span>
          )}
        </div>

        <div className="space-y-1 text-xs">
          <div className="flex items-start gap-1.5">
            <span className="shrink-0 font-medium text-slate-400">Was:</span>
            <span className="text-slate-500 line-through decoration-red-400/80">
              {segment.original || "(empty)"}
            </span>
          </div>
          <div className="flex items-start gap-1.5">
            <span className="shrink-0 font-medium text-slate-400">Now:</span>
            <span className="font-medium text-emerald-700">
              {segment.replacement || "(removed filler)"}
            </span>
          </div>
          <p className="pt-1 text-[11px] leading-relaxed text-slate-600">{segment.reason}</p>
        </div>

        <button
          type="button"
          onClick={() => onToggleRevert(segment.id)}
          className={`mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            isReverted
              ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
              : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          {isReverted ? (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              <span>Re-apply upgrade</span>
            </>
          ) : (
            <>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>
                Revert {segment.original ? `to "${segment.original}"` : "removal"}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
