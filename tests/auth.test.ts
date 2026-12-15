import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildAuthorizeUrl,
  COOKIE_CLIENT,
  decryptCookiePayload,
  encryptCookiePayload,
  generatePkcePair,
  resolveClientConfig,
  safeEqual,
} from "@/lib/auth";

describe("auth helpers", () => {
  const originalClientId = process.env.OPENAI_CLIENT_ID;

  afterEach(() => {
    if (originalClientId === undefined) {
      delete process.env.OPENAI_CLIENT_ID;
    } else {
      process.env.OPENAI_CLIENT_ID = originalClientId;
    }
  });

  it("generates a valid S256 PKCE verifier and challenge pair", () => {
    const { codeVerifier, codeChallenge } = generatePkcePair();
    const expected = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
    expect(codeChallenge).toBe(expected);
  });

  it("encrypts and decrypts cookie payloads securely", async () => {
    const token = await encryptCookiePayload({ hello: "world", count: 42 }, 60);
    const decrypted = await decryptCookiePayload<{ hello: string; count: number }>(token);
    expect(decrypted?.hello).toBe("world");
    expect(decrypted?.count).toBe(42);

    const tampered = `${token.slice(0, -3)}xxx`;
    expect(await decryptCookiePayload(tampered)).toBeNull();
  });

  it("builds dynamic bootstrap authorize URL vs registered oaiapp URL", () => {
    const bootstrapUrl = new URL(
      buildAuthorizeUrl({
        clientId: "dynamic_agent_client",
        redirectUri: "http://localhost:3000/api/auth/callback",
        codeChallenge: "abc",
        state: "state1",
        nonce: "nonce1",
        hostId: "urn:uuid:1234",
        isDynamicBootstrap: true,
      }),
    );

    expect(bootstrapUrl.searchParams.get("client_id")).toBe("dynamic_agent_client");
    expect(bootstrapUrl.searchParams.get("agent_name_hint")).toBe("xQc Prompt Translator");
    expect(bootstrapUrl.searchParams.get("ext_agent_host_id")).toBe("urn:uuid:1234");
    expect(bootstrapUrl.searchParams.get("scope")).toContain("chatgpt.tokens.use.direct");
    expect(bootstrapUrl.searchParams.get("resource")).toBe("https://api.openai.com/v1");

    const registeredUrl = new URL(
      buildAuthorizeUrl({
        clientId: "oaiapp_real123",
        redirectUri: "http://localhost:3000/api/auth/callback",
        codeChallenge: "abc",
        state: "state1",
        nonce: "nonce1",
        hostId: "urn:uuid:1234",
        isDynamicBootstrap: false,
      }),
    );

    expect(registeredUrl.searchParams.get("client_id")).toBe("oaiapp_real123");
    expect(registeredUrl.searchParams.has("agent_name_hint")).toBe(false);
    expect(registeredUrl.searchParams.has("ext_agent_host_id")).toBe(false);
  });

  it("resolves client config priority (env -> persisted cookie -> dynamic bootstrap)", async () => {
    delete process.env.OPENAI_CLIENT_ID;
    const reqNoCookie = new NextRequest("http://localhost:3000/api/auth/login");
    const dyn = await resolveClientConfig(reqNoCookie);
    expect(dyn.clientId).toBe("dynamic_agent_client");
    expect(dyn.isDynamicBootstrap).toBe(true);

    const encryptedClient = await encryptCookiePayload(
      { clientId: "oaiapp_saved999", hostId: "urn:uuid:host-1" },
      60,
    );
    const reqCookie = new NextRequest("http://localhost:3000/api/auth/login", {
      headers: { cookie: `${COOKIE_CLIENT}=${encryptedClient}` },
    });
    const saved = await resolveClientConfig(reqCookie);
    expect(saved.clientId).toBe("oaiapp_saved999");
    expect(saved.isDynamicBootstrap).toBe(false);

    process.env.OPENAI_CLIENT_ID = "oaiapp_env777";
    const envCfg = await resolveClientConfig(reqCookie);
    expect(envCfg.clientId).toBe("oaiapp_env777");
    expect(envCfg.isDynamicBootstrap).toBe(false);
  });

  it("performs constant-time string equality", () => {
    expect(safeEqual("abc123", "abc123")).toBe(true);
    expect(safeEqual("abc123", "abc124")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
