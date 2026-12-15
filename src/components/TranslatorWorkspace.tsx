"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center gap-6 px-4 py-10 sm:px-6">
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
  );
}
