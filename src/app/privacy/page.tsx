import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export const metadata: Metadata = {
  title: "Privacy & Data Retention — Promptimise",
  description:
    "How Promptimise handles prompts, OpenAI OAuth tokens, and cookies with zero server-side prompt retention.",
};

const POLICY_SECTIONS = [
  {
    index: "01",
    title: "Zero Prompt Storage or Database Retention",
    body: "Promptimise does not operate a database and does not save, log, or archive any prompts, drafts, underlines, or optimized outputs on its servers. Your text lives only in active browser memory while you edit and is discarded when you clear or close the tab.",
  },
  {
    index: "02",
    title: "Local Offline Mode",
    body: "When you are not signed in with ChatGPT, linting and optimization run via deterministic local rules inside the app without contacting any external AI provider or storing telemetry.",
  },
  {
    index: "03",
    title: "Sign in with ChatGPT (OpenAI OAuth)",
    body: "If you choose Continue with ChatGPT, Promptimise authenticates using OpenAI OAuth 2.0 + PKCE and sends your prompt directly and ephemerally over HTTPS to OpenAI (/v1/decisions and /v1/responses using gpt-6-luna) under your own ChatGPT plan quota. We never ask for or store OpenAI API keys. Handling and retention of requests sent to OpenAI are governed by your ChatGPT account settings and OpenAI's privacy policy.",
  },
  {
    index: "04",
    title: "Strictly Necessary Session Cookies",
    body: "Promptimise uses encrypted HttpOnly cookies solely to complete OAuth login (xqc_oauth_tx, deleted after sign-in), remember your dynamically issued OAuth client ID (xqc_oauth_client), and hold your encrypted OAuth token session (xqc_oauth_session). No advertising, analytics, or cross-site tracking cookies are used. Clicking Sign out deletes the session cookie immediately.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#FAFAF8]">
      <div className="h-1 w-full bg-[#FF5500]" aria-hidden="true" />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-12 sm:px-6">
        <div className="flex items-center justify-between gap-4 border-b border-neutral-900/15 pb-5">
          <Link href="/" className="inline-flex items-center gap-3">
            <BrandLogo className="h-9 w-9 shrink-0" />
            <span className="text-xl font-bold tracking-[-0.03em] text-neutral-950">
              Promptimise
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 transition hover:border-neutral-950 hover:bg-neutral-950 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to editor</span>
          </Link>
        </div>

        <header className="space-y-2">
          <p className="font-mono-meta text-[11px] font-semibold uppercase tracking-widest text-[#FF5500]">
            PRIVACY &amp; DATA RETENTION POLICY
          </p>
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-neutral-950">
            Zero stored prompts. Zero API keys.
          </h1>
          <p className="text-sm leading-relaxed text-neutral-600">
            Effective December 15, 2026 — Promptimise runs statelessly in the app and retains none
            of your prompt content.
          </p>
        </header>

        <div className="divide-y divide-neutral-200 border border-neutral-900 bg-white shadow-[4px_4px_0px_0px_rgba(10,10,10,0.08)]">
          {POLICY_SECTIONS.map((sec) => (
            <section key={sec.index} className="space-y-2 p-6">
              <div className="flex items-baseline gap-3">
                <span className="font-mono-meta text-xs font-bold text-[#FF5500]">
                  {`${sec.index} //`}
                </span>
                <h2 className="text-base font-bold tracking-[-0.015em] text-neutral-950">
                  {sec.title}
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-neutral-700">{sec.body}</p>
            </section>
          ))}
        </div>

        <section className="flex flex-wrap items-center justify-between gap-3 border border-neutral-200 bg-[#F4F3EF] px-5 py-4 text-xs text-neutral-700">
          <span>
            Questions or security reports? Inspect the full open-source code or reach out directly.
          </span>
          <div className="flex items-center gap-4 font-medium">
            <a
              href="https://github.com/DhruvHKumar/xqc-prompt-translator"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-neutral-950 transition hover:text-[#FF5500]"
            >
              <span>GitHub Repo</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <a
              href="https://www.linkedin.com/in/dhruvhkumar19/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-neutral-950 transition hover:text-[#FF5500]"
            >
              <span>LinkedIn</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
