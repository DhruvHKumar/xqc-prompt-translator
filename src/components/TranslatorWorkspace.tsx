"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { setAllSegmentsReverted, toggleSegmentRevert } from "@/lib/spans";
import type {
  AuthSessionPublic,
  LintEngine,
  LintResult,
  PromptimiseEngine,
  PromptimiseResult,
  PromptSegment,
} from "@/lib/types";
import { analyzePromptLocally } from "@/lib/xqcRules";
import { AuthBar } from "./AuthBar";
import { OptimizedPromptView } from "./OptimizedPromptView";
import { PromptEditor } from "./PromptEditor";

interface TranslatorWorkspaceProps {
  initialAuthError?: string | null;
}

const REPO_URL = "https://github.com/DhruvHKumar/xqc-prompt-translator";
const LINKEDIN_URL = "https://www.linkedin.com/in/dhruvhkumar19/";
const XQC_VIDEO_URL = "https://www.youtube.com/watch?v=C3nuKQN_JUE";

export function TranslatorWorkspace({ initialAuthError = null }: TranslatorWorkspaceProps) {
  const [session, setSession] = useState<AuthSessionPublic>({
    authenticated: false,
    hasDirectPlanScope: false,
  });
  const [authError, setAuthError] = useState<string | null>(initialAuthError);
  const [prompt, setPrompt] = useState("");
  const [remoteLintState, setRemoteLintState] = useState<{
    prompt: string;
    result: LintResult;
  } | null>(null);
  const [isLinting, setIsLinting] = useState(false);

  const [optimizedSegments, setOptimizedSegments] = useState<PromptSegment[] | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [activeEngine, setActiveEngine] = useState<LintEngine | PromptimiseEngine>("local-heuristic");
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const lintAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("auth_error")) {
      params.delete("auth_error");
      const cleanUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, "", cleanUrl);
    }

    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AuthSessionPublic | null) => {
        if (data) {
          setSession(data);
          if (data.authenticated && data.hasDirectPlanScope) {
            setActiveEngine("decisions-api");
          }
        }
      })
      .catch(() => undefined);
  }, []);

  const localLint = useMemo(() => analyzePromptLocally(prompt), [prompt]);

  useEffect(() => {
    lintAbortRef.current?.abort();

    if (!prompt.trim() || !session.authenticated || !session.hasDirectPlanScope) {
      return;
    }

    const controller = new AbortController();
    lintAbortRef.current = controller;

    const timer = setTimeout(async () => {
      setIsLinting(true);
      try {
        const res = await fetch("/api/lint", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt }),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as LintResult;
        setRemoteLintState({ prompt, result: data });
        setActiveEngine(data.engine);
        if (data.quotaExceeded) setQuotaExceeded(true);
        if (data.note) setStatusNote(data.note);
      } catch {
        // Ignore aborted or transient network errors; localLint remains active.
      } finally {
        if (!controller.signal.aborted) {
          setIsLinting(false);
        }
      }
    }, 320);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [prompt, session.authenticated, session.hasDirectPlanScope]);

  const effectiveLint =
    session.authenticated &&
    session.hasDirectPlanScope &&
    remoteLintState?.prompt === prompt
      ? remoteLintState.result
      : localLint;

  const activeLinting =
    isLinting && session.authenticated && session.hasDirectPlanScope && Boolean(prompt.trim());

  async function handlePromptimise() {
    if (!prompt.trim() || isOptimizing) return;
    setIsOptimizing(true);
    setStatusNote(null);

    try {
      const res = await fetch("/api/promptimise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        setStatusNote(err?.error || "Failed to optimize prompt.");
        return;
      }

      const data = (await res.json()) as PromptimiseResult;
      setOptimizedSegments(data.segments);
      setActiveEngine(data.engine);
      if (data.quotaExceeded) setQuotaExceeded(true);
      if (data.note) setStatusNote(data.note);
    } finally {
      setIsOptimizing(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setSession({ authenticated: false, hasDirectPlanScope: false });
    setRemoteLintState(null);
    setActiveEngine("local-heuristic");
    setQuotaExceeded(false);
    setStatusNote(null);
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#FAFAF8]">
      <div className="h-1 w-full bg-[#FF5500]" aria-hidden="true" />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-6 px-4 py-10 sm:px-6">
        <AuthBar
          session={session}
          authError={authError}
          quotaExceeded={quotaExceeded}
          activeEngine={activeEngine}
          statusNote={statusNote}
          onDismissError={() => setAuthError(null)}
          onLogout={handleLogout}
        />

        {optimizedSegments ? (
          <OptimizedPromptView
            segments={optimizedSegments}
            onToggleRevert={(id) =>
              setOptimizedSegments((prev) => (prev ? toggleSegmentRevert(prev, id) : prev))
            }
            onSetAllReverted={(reverted) =>
              setOptimizedSegments((prev) => (prev ? setAllSegmentsReverted(prev, reverted) : prev))
            }
            onEditRaw={() => setOptimizedSegments(null)}
          />
        ) : (
          <PromptEditor
            value={prompt}
            spans={effectiveLint.spans}
            promptScore={effectiveLint.promptScore}
            hasContradictions={effectiveLint.hasContradictions}
            isLinting={activeLinting}
            isOptimizing={isOptimizing}
            onChange={(next) => {
              setPrompt(next);
              if (!next.trim()) setIsLinting(false);
            }}
            onPromptimise={handlePromptimise}
          />
        )}
      </main>

      <footer className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 border-t border-neutral-900/15 px-4 py-5 text-xs text-neutral-600 sm:px-6">
        <span className="font-mono-meta text-[11px] uppercase tracking-wider text-neutral-500">
          PROMPTIMISE · OPEN SOURCE PROMPT TRANSLATOR
        </span>

        <nav aria-label="Project links" className="flex flex-wrap items-center gap-5 font-medium">
          <Link
            href="/privacy"
            className="text-neutral-900 transition hover:text-[#FF5500]"
          >
            Privacy &amp; Data
          </Link>
          <a
            href={XQC_VIDEO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-neutral-900 transition hover:text-[#FF5500]"
          >
            <span>xQc Stream Clip</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-neutral-900 transition hover:text-[#FF5500]"
          >
            <span>GitHub Repo</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <a
            href={LINKEDIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-neutral-900 transition hover:text-[#FF5500]"
          >
            <span>LinkedIn</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </nav>
      </footer>
    </div>
  );
}
