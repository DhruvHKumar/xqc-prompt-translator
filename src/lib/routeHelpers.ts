import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie, readActiveSession, type OAuthSession } from "./auth";

const MAX_PROMPT_LENGTH = 12_000;

/**
 * Shared request parser, validation, and session-refresh wrapper for prompt API routes.
 */
export async function handlePromptApiRequest<T>(
  req: NextRequest,
  opts: { requireNonEmpty?: boolean },
  handler: (prompt: string, session: OAuthSession | null) => Promise<T>,
): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const prompt =
    body && typeof body === "object" && typeof (body as { prompt?: unknown }).prompt === "string"
      ? (body as { prompt: string }).prompt
      : "";

  if (opts.requireNonEmpty && !prompt.trim()) {
    return NextResponse.json({ error: "Please enter a prompt first." }, { status: 400 });
  }

  if (prompt.length > MAX_PROMPT_LENGTH) {
    return NextResponse.json(
      { error: `Prompt exceeds ${MAX_PROMPT_LENGTH.toLocaleString()} character limit.` },
      { status: 400 },
    );
  }

  const { session, refreshed } = await readActiveSession(req);
  const result = await handler(prompt, session);

  const res = NextResponse.json(result);
  if (session && refreshed) {
    await attachSessionCookie(req, res, session);
  }
  return res;
}
