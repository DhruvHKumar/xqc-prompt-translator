"use client";

import { AlertCircle, ArrowUpRight, LogOut, ShieldCheck } from "lucide-react";
import type { AuthSessionPublic, LintEngine, PromptimiseEngine } from "@/lib/types";
import { BrandLogo } from "./BrandLogo";

interface AuthBarProps {
  session: AuthSessionPublic;
  authError: string | null;
  quotaExceeded: boolean;
  activeEngine: LintEngine | PromptimiseEngine;
  statusNote: string | null;
  onDismissError: () => void;
  onLogout: () => Promise<void>;
}

const ENGINE_LABELS: Record<LintEngine | PromptimiseEngine, string> = {
  "decisions-api": "DECISIONS API · GPT-6 LUNA",
  "responses-luna": "RESPONSES API · GPT-6 LUNA",
  "local-heuristic": "LOCAL ENGINE · OFFLINE",
};

const XQC_STREAM_VIDEO_URL = "https://www.youtube.com/watch?v=C3nuKQN_JUE";

export function AuthBar({
  session,
  authError,
  quotaExceeded,
  activeEngine,
  statusNote,
  onDismissError,
  onLogout,
}: AuthBarProps) {
  return (
    <header className="w-full space-y-5">
      {/* Top editorial bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-900/15 pb-5">
        <div className="flex items-center gap-3.5">
          <BrandLogo className="h-10 w-10 shrink-0 shadow-xs" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-[-0.03em] text-neutral-950">
                Promptimise
              </h1>
              <span className="font-mono-meta border border-neutral-300 bg-white px-2 py-0.5 text-[10px] font-medium tracking-wider text-neutral-700">
                {ENGINE_LABELS[activeEngine]}
              </span>
            </div>
            <p className="text-xs text-neutral-600">
              Grammarly-grade prompt linter inspired by{" "}
              <a
                href={XQC_STREAM_VIDEO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-neutral-950 underline decoration-[#FF5500] decoration-2 underline-offset-4 transition hover:text-[#FF5500]"
              >
                <span>xQc&apos;s AI prompt translator stream</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
              .
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {session.authenticated ? (
            <div className="flex items-center gap-2.5 border border-neutral-900 bg-white py-1.5 pl-3 pr-2">
              <ShieldCheck
                className={`h-4 w-4 ${
                  session.hasDirectPlanScope ? "text-emerald-600" : "text-amber-500"
                }`}
              />
              <div className="flex flex-col leading-tight">
                <span className="text-xs font-semibold text-neutral-950">
                  {session.user?.name || session.user?.email || "ChatGPT User"}
                </span>
                <span className="font-mono-meta text-[10px] uppercase tracking-wider text-neutral-500">
                  {session.hasDirectPlanScope ? "Plan quota active" : "Identity only"}
                </span>
              </div>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                className="font-mono-meta ml-1 inline-flex items-center gap-1 border border-neutral-200 px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-neutral-700 transition hover:border-neutral-900 hover:bg-neutral-950 hover:text-white"
              >
                <LogOut className="h-3 w-3" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <a
              href="/api/auth/login"
              className="inline-flex items-center gap-2 border border-neutral-950 bg-neutral-950 px-4 py-2 text-xs font-semibold tracking-tight text-white transition hover:bg-[#FF5500] hover:border-[#FF5500]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5 fill-current"
              >
                <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9A5.98 5.98 0 0 0 13.26 24a6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.75-7.07ZM13.26 22.43a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.79.79 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.06v5.58a4.5 4.5 0 0 1-4.49 4.49ZM3.6 18.3a4.47 4.47 0 0 1-.54-3.01l.14.08 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06l-4.84 2.79a4.5 4.5 0 0 1-6.13-1.64ZM2.34 7.89A4.49 4.49 0 0 1 4.68 5.92V11.6a.77.77 0 0 0 .39.67l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0L3.96 14a4.5 4.5 0 0 1-1.62-6.11Zm16.6 3.86-5.84-3.37 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.5 4.5 0 0 1-.69 8.12v-5.68a.79.79 0 0 0-.39-.7Zm2.01-3.02-.14-.08-4.78-2.78a.78.78 0 0 0-.78 0L9.41 9.24V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66ZM8.31 12.86 6.29 11.7a.08.08 0 0 1-.04-.06V6.06a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.79.79 0 0 0-.39.68Zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5Z" />
              </svg>
              <span>Continue with ChatGPT</span>
            </a>
          )}
        </div>
      </div>

      {/* Editorial headline + studious pitch */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
        <h2 className="text-xl font-bold tracking-[-0.025em] text-neutral-950 sm:text-2xl">
          Turn chaotic drafts into usable prompts.
        </h2>
        <span className="font-mono-meta shrink-0 text-[10px] uppercase tracking-wider text-neutral-500">
          Red = noise · Yellow = upgrade · Hover = revert
        </span>
      </div>

      {(authError || quotaExceeded || statusNote) && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 border px-3.5 py-2 text-xs ${
            authError || quotaExceeded
              ? "border-[#FF5500]/40 bg-[#FF5500]/5 text-neutral-900"
              : "border-neutral-200 bg-white text-neutral-700"
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#FF5500]" />
            <span>
              {authError
                ? `ChatGPT sign-in issue: ${authError}`
                : statusNote || "ChatGPT weekly per-app quota reached."}
            </span>
          </div>
          {authError && (
            <button
              type="button"
              onClick={onDismissError}
              className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider underline underline-offset-2 hover:text-[#FF5500]"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
    </header>
  );
}
