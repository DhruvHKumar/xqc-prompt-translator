import { NextRequest, NextResponse } from "next/server";
import {
  buildAuthorizeUrl,
  COOKIE_TX,
  cookieOptions,
  encryptCookiePayload,
  generatePkcePair,
  generateRandomToken,
  getOriginFromRequest,
  resolveClientConfig,
  type OAuthTransaction,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  const origin = getOriginFromRequest(req);
  const redirectUri = `${origin}/api/auth/callback`;
  const { clientId, hostId, isDynamicBootstrap } = await resolveClientConfig(req);

  const hostname = new URL(origin).hostname;
  const isLoopback = hostname === "localhost" || hostname === "127.0.0.1";
  if (isDynamicBootstrap && !isLoopback) {
    const target = new URL("/", origin);
    target.searchParams.set(
      "auth_error",
      `OPENAI_CLIENT_ID is not set for ${hostname}. Register ${redirectUri} in OpenAI Platform OAuth apps and add OPENAI_CLIENT_ID in Vercel env vars.`,
    );
    return NextResponse.redirect(target);
  }
  const { codeVerifier, codeChallenge } = generatePkcePair();
  const state = generateRandomToken(24);
  const nonce = generateRandomToken(24);

  const tx: OAuthTransaction = {
    codeVerifier,
    state,
    nonce,
    redirectUri,
    requestedClientId: clientId,
    hostId,
    isDynamicBootstrap,
  };

  const authorizeUrl = buildAuthorizeUrl({
    clientId,
    redirectUri,
    codeChallenge,
    state,
    nonce,
    hostId,
    isDynamicBootstrap,
  });

  const encryptedTx = await encryptCookiePayload(tx, 600);
  const res = NextResponse.redirect(authorizeUrl);
  res.cookies.set(COOKIE_TX, encryptedTx, cookieOptions(req, 600));
  return res;
}
