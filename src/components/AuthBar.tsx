"use client";

import { AlertCircle, LogOut, ShieldCheck, Sparkles } from "lucide-react";
import type { AuthSessionPublic, LintEngine, PromptimiseEngine } from "@/lib/types";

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
  "decisions-api": "Decisions API · GPT-6 Luna",
  "responses-luna": "Responses API · GPT-6 Luna",
  "local-heuristic": "Local xQc Rules (Offline)",
};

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
    <header className="w-full space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-amber-300 shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                xQc Prompt Translator
              </h1>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 shadow-2xs">
                {ENGINE_LABELS[activeEngine]}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Paste rough rage-prompts → spot red/yellow underlines → Promptimise → hover words to revert
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {session.authenticated ? (
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-3 pr-1.5 shadow-2xs">
              <ShieldCheck
                className={`h-4 w-4 ${
                  session.hasDirectPlanScope ? "text-emerald-600" : "text-amber-500"
                }`}
              />
              <div className="flex flex-col leading-tight">
                <span className="text-xs font-medium text-slate-800">
                  {session.user?.name || session.user?.email || "ChatGPT User"}
                </span>
                <span className="text-[10px] text-slate-500">
                  {session.hasDirectPlanScope ? "ChatGPT plan active" : "Identity only"}
                </span>
              </div>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                className="ml-1 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <a
              href="/api/auth/login"
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-4 w-4 fill-current"
              >
                <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9A5.98 5.98 0 0 0 13.26 24a6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.75-7.07ZM13.26 22.43a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.79.79 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.06v5.58a4.5 4.5 0 0 1-4.49 4.49ZM3.6 18.3a4.47 4.47 0 0 1-.54-3.01l.14.08 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06l-4.84 2.79a4.5 4.5 0 0 1-6.13-1.64ZM2.34 7.89A4.49 4.49 0 0 1 4.68 5.92V11.6a.77.77 0 0 0 .39.67l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0L3.96 14a4.5 4.5 0 0 1-1.62-6.11Zm16.6 3.86-5.84-3.37 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.5 4.5 0 0 1-.69 8.12v-5.68a.79.79 0 0 0-.39-.7Zm2.01-3.02-.14-.08-4.78-2.78a.78.78 0 0 0-.78 0L9.41 9.24V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66ZM8.31 12.86 6.29 11.7a.08.08 0 0 1-.04-.06V6.06a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.79.79 0 0 0-.39.68Zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5Z" />
              </svg>
              <span>Continue with ChatGPT</span>
            </a>
          )}
        </div>
      </div>

      {(authError || quotaExceeded || statusNote) && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-xs ${
            authError || quotaExceeded
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-slate-200 bg-white/80 text-slate-600"
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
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
              className="font-medium underline underline-offset-2 hover:text-amber-950"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
    </header>
  );
}
