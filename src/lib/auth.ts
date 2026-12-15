import crypto from "node:crypto";
import { createRemoteJWKSet, EncryptJWT, jwtDecrypt, jwtVerify } from "jose";
import type { NextRequest, NextResponse } from "next/server";
import type { AuthSessionPublic } from "./types";

export const OPENAI_ISSUER = "https://auth.openai.com";
export const OPENAI_AUTHORIZE_URL = `${OPENAI_ISSUER}/api/accounts/authorize`;
export const OPENAI_TOKEN_URL = `${OPENAI_ISSUER}/api/accounts/oauth/token`;
export const OPENAI_JWKS_URL = `${OPENAI_ISSUER}/.well-known/jwks.json`;
export const OPENAI_RESOURCE_API = "https://api.openai.com/v1";
export const OPENAI_SCOPES =
  "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";

export const COOKIE_TX = "xqc_oauth_tx";
export const COOKIE_CLIENT = "xqc_oauth_client";
export const COOKIE_SESSION = "xqc_oauth_session";

const APP_DISPLAY_NAME = "Promptimise";
const DYNAMIC_CLIENT_PLACEHOLDER = "dynamic_agent_client";

export interface OAuthTransaction {
  codeVerifier: string;
  state: string;
  nonce: string;
  redirectUri: string;
  requestedClientId: string;
  hostId: string;
  isDynamicBootstrap: boolean;
}

export interface PersistedClientInfo {
  clientId: string;
  hostId: string;
}

export interface OAuthSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  clientId: string;
  hasDirectPlanScope: boolean;
  user: {
    sub: string;
    name?: string;
    email?: string;
  };
}

declare global {
  var __xqcTranslatorSessionKey: Uint8Array | undefined;
}

function getSessionSecretKey(): Uint8Array {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) {
    return crypto.createHash("sha256").update(configured).digest();
  }
  if (!globalThis.__xqcTranslatorSessionKey) {
    globalThis.__xqcTranslatorSessionKey = crypto.randomBytes(32);
  }
  return globalThis.__xqcTranslatorSessionKey;
}

/**
 * Encrypts a JSON-serializable payload as an authenticated JWE string.
 */
export async function encryptCookiePayload<T>(payload: T, maxAgeSeconds: number): Promise<string> {
  return new EncryptJWT(payload as Record<string, unknown>)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds}s`)
    .encrypt(getSessionSecretKey());
}

/**
 * Decrypts and validates an encrypted JWE cookie payload.
 */
export async function decryptCookiePayload<T>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtDecrypt(token, getSessionSecretKey());
    return payload as unknown as T;
  } catch {
    return null;
  }
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function generateRandomToken(byteLength = 24): string {
  return crypto.randomBytes(byteLength).toString("base64url");
}

/**
 * Resolves the active OpenAI OAuth client configuration for the current request.
 */
export async function resolveClientConfig(req: NextRequest): Promise<{
  clientId: string;
  hostId: string;
  isDynamicBootstrap: boolean;
}> {
  const envClientId = process.env.OPENAI_CLIENT_ID?.trim();
  const persisted = await decryptCookiePayload<PersistedClientInfo>(
    req.cookies.get(COOKIE_CLIENT)?.value,
  );
  const hostId = persisted?.hostId || `urn:uuid:${crypto.randomUUID()}`;

  if (envClientId) {
    return { clientId: envClientId, hostId, isDynamicBootstrap: false };
  }

  if (persisted?.clientId && persisted.clientId.startsWith("oaiapp_")) {
    return { clientId: persisted.clientId, hostId, isDynamicBootstrap: false };
  }

  return {
    clientId: DYNAMIC_CLIENT_PLACEHOLDER,
    hostId,
    isDynamicBootstrap: true,
  };
}

/**
 * Builds the OpenAI OAuth 2.0 + PKCE authorization redirect URL.
 */
export function buildAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state: string;
  nonce: string;
  hostId: string;
  isDynamicBootstrap: boolean;
}): string {
  const url = new URL(OPENAI_AUTHORIZE_URL);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", OPENAI_SCOPES);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("state", params.state);
  url.searchParams.set("nonce", params.nonce);
  url.searchParams.set("resource", OPENAI_RESOURCE_API);

  if (params.isDynamicBootstrap) {
    url.searchParams.set("agent_name_hint", APP_DISPLAY_NAME);
    url.searchParams.set("ext_agent_host_id", params.hostId);
  }

  return url.toString();
}

export interface TokenEndpointResponse {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  token_type?: string;
  expires_in?: number;
  scope?: string;
  client_id?: string;
}

/**
 * Exchanges an authorization code for tokens and verifies the OIDC ID token.
 */
export async function exchangeCodeForSession(params: {
  code: string;
  tx: OAuthTransaction;
}): Promise<OAuthSession> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: params.code,
    redirect_uri: params.tx.redirectUri,
    client_id: params.tx.requestedClientId,
    code_verifier: params.tx.codeVerifier,
  });

  const clientSecret = process.env.OPENAI_CLIENT_SECRET?.trim();
  if (clientSecret && !params.tx.isDynamicBootstrap) {
    body.set("client_secret", clientSecret);
  }

  let res: Response;
  try {
    res = await fetch(OPENAI_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : "network error";
    throw new Error(`Could not reach auth.openai.com (${detail}).`);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI token exchange failed (${res.status}): ${errText}`);
  }

  const tokenData = (await res.json()) as TokenEndpointResponse;
  if (!tokenData.access_token) {
    throw new Error("OpenAI token response omitted access_token.");
  }

  const verifiedUser = await verifyIdToken(tokenData.id_token, {
    nonce: params.tx.nonce,
    expectedClientId: params.tx.isDynamicBootstrap
      ? tokenData.client_id
      : params.tx.requestedClientId,
  });

  const issuedClientId =
    tokenData.client_id ||
    verifiedUser.audClientId ||
    params.tx.requestedClientId;

  const grantedScope = tokenData.scope || "";
  const hasDirectPlanScope =
    grantedScope === ""
      ? true
      : grantedScope.split(/\s+/).includes("chatgpt.tokens.use.direct");

  const expiresInSec = typeof tokenData.expires_in === "number" ? tokenData.expires_in : 3600;

  return {
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token,
    expiresAt: Date.now() + expiresInSec * 1000,
    clientId: issuedClientId,
    hasDirectPlanScope,
    user: {
      sub: verifiedUser.sub,
      name: verifiedUser.name,
      email: verifiedUser.email,
    },
  };
}

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks() {
  if (!cachedJwks) {
    cachedJwks = createRemoteJWKSet(new URL(OPENAI_JWKS_URL));
  }
  return cachedJwks;
}

async function verifyIdToken(
  idToken: string | undefined,
  opts: { nonce: string; expectedClientId?: string },
): Promise<{ sub: string; name?: string; email?: string; audClientId?: string }> {
  if (!idToken) {
    throw new Error("OpenAI token response did not include an id_token.");
  }

  const { payload } = await jwtVerify(idToken, getJwks(), {
    issuer: OPENAI_ISSUER,
    audience: opts.expectedClientId || undefined,
  });

  if (payload.nonce !== opts.nonce) {
    throw new Error("ID token nonce mismatch.");
  }

  if (typeof payload.sub !== "string" || !payload.sub) {
    throw new Error("ID token missing sub claim.");
  }

  const audClientId = Array.isArray(payload.aud)
    ? payload.aud[0]
    : typeof payload.aud === "string"
      ? payload.aud
      : undefined;

  return {
    sub: payload.sub,
    name: typeof payload.name === "string" ? payload.name : undefined,
    email: typeof payload.email === "string" ? payload.email : undefined,
    audClientId,
  };
}

/**
 * Refreshes an expired or near-expired OAuth session using `refresh_token`.
 */
export async function refreshOAuthSession(session: OAuthSession): Promise<OAuthSession | null> {
  if (!session.refreshToken) return null;

  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: session.refreshToken,
    client_id: session.clientId,
  });

  const clientSecret = process.env.OPENAI_CLIENT_SECRET?.trim();
  if (clientSecret) {
    body.set("client_secret", clientSecret);
  }

  let res: Response;
  try {
    res = await fetch(OPENAI_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : "network error";
    throw new Error(`Could not reach auth.openai.com (${detail}).`);
  }

  if (!res.ok) return null;
  const data = (await res.json()) as TokenEndpointResponse;
  if (!data.access_token) return null;

  const expiresInSec = typeof data.expires_in === "number" ? data.expires_in : 3600;
  const grantedScope = data.scope || "";
  const hasDirectPlanScope =
    grantedScope === ""
      ? session.hasDirectPlanScope
      : grantedScope.split(/\s+/).includes("chatgpt.tokens.use.direct");

  return {
    ...session,
    accessToken: data.access_token,
    refreshToken: data.refresh_token || session.refreshToken,
    expiresAt: Date.now() + expiresInSec * 1000,
    hasDirectPlanScope,
  };
}

/**
 * Reads and auto-refreshes the caller's session from encrypted HttpOnly cookies.
 */
export async function readActiveSession(req: NextRequest): Promise<{
  session: OAuthSession | null;
  refreshed: boolean;
}> {
  const session = await decryptCookiePayload<OAuthSession>(
    req.cookies.get(COOKIE_SESSION)?.value,
  );
  if (!session) return { session: null, refreshed: false };

  if (session.expiresAt - Date.now() > 60_000) {
    return { session, refreshed: false };
  }

  const renewed = await refreshOAuthSession(session);
  if (!renewed) {
    return { session: null, refreshed: false };
  }
  return { session: renewed, refreshed: true };
}

export function toPublicSession(session: OAuthSession | null): AuthSessionPublic {
  if (!session) {
    return { authenticated: false, hasDirectPlanScope: false };
  }
  return {
    authenticated: true,
    user: session.user,
    hasDirectPlanScope: session.hasDirectPlanScope,
    clientId: session.clientId,
    expiresAt: session.expiresAt,
  };
}

export function cookieOptions(req: NextRequest, maxAgeSeconds: number) {
  const isSecure = req.nextUrl.protocol === "https:";
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecure,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function attachSessionCookie(
  req: NextRequest,
  res: NextResponse,
  session: OAuthSession,
): Promise<void> {
  const encrypted = await encryptCookiePayload(session, 60 * 60 * 24 * 30);
  res.cookies.set(COOKIE_SESSION, encrypted, cookieOptions(req, 60 * 60 * 24 * 30));
}

export function getOriginFromRequest(req: NextRequest): string {
  const forwardedHost = req.headers.get("x-forwarded-host");
  const forwardedProto = req.headers.get("x-forwarded-proto");
  if (forwardedHost) {
    return `${forwardedProto || "https"}://${forwardedHost}`;
  }
  return req.nextUrl.origin;
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
