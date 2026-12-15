import { NextRequest, NextResponse } from "next/server";
import {
  attachSessionCookie,
  COOKIE_CLIENT,
  COOKIE_TX,
  cookieOptions,
  decryptCookiePayload,
  encryptCookiePayload,
  exchangeCodeForSession,
  getOriginFromRequest,
  safeEqual,
  type OAuthTransaction,
  type PersistedClientInfo,
} from "@/lib/auth";

function redirectWithAuthError(origin: string, code: string): NextResponse {
  const target = new URL("/", origin);
  target.searchParams.set("auth_error", code);
  const res = NextResponse.redirect(target);
  res.cookies.delete(COOKIE_TX);
  return res;
}

export async function GET(req: NextRequest) {
  const origin = getOriginFromRequest(req);
  const search = req.nextUrl.searchParams;

  const errorParam = search.get("error");
  if (errorParam) {
    return redirectWithAuthError(origin, errorParam);
  }

  const code = search.get("code");
  const state = search.get("state");
  if (!code || !state) {
    return redirectWithAuthError(origin, "missing_code_or_state");
  }

  const tx = await decryptCookiePayload<OAuthTransaction>(req.cookies.get(COOKIE_TX)?.value);
  if (!tx || !safeEqual(state, tx.state)) {
    return redirectWithAuthError(origin, "invalid_oauth_state");
  }

  try {
    const session = await exchangeCodeForSession({ code, tx });
    const res = NextResponse.redirect(new URL("/", origin));
    res.cookies.delete(COOKIE_TX);

    await attachSessionCookie(req, res, session);

    if (session.clientId.startsWith("oaiapp_")) {
      const clientPayload: PersistedClientInfo = {
        clientId: session.clientId,
        hostId: tx.hostId,
      };
      const encryptedClient = await encryptCookiePayload(clientPayload, 60 * 60 * 24 * 180);
      res.cookies.set(COOKIE_CLIENT, encryptedClient, cookieOptions(req, 60 * 60 * 24 * 180));
    }

    return res;
  } catch (err) {
    const reason = err instanceof Error ? err.message.slice(0, 120) : "token_exchange_failed";
    return redirectWithAuthError(origin, reason);
  }
}
