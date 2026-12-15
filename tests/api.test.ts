import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET as callbackHandler } from "@/app/api/auth/callback/route";
import { GET as loginHandler } from "@/app/api/auth/login/route";
import { POST as logoutHandler } from "@/app/api/auth/logout/route";
import { GET as sessionHandler } from "@/app/api/auth/session/route";
import { POST as lintHandler } from "@/app/api/lint/route";
import { POST as promptimiseHandler } from "@/app/api/promptimise/route";
import { COOKIE_TX } from "@/lib/auth";

describe("API routes", () => {
  it("validates lint and promptimise request payloads", async () => {
    const badLint = await lintHandler(
      new NextRequest("http://localhost:3000/api/lint", {
        method: "POST",
        body: "{not-json",
      }),
    );
    expect(badLint.status).toBe(400);

    const emptyPromptimise = await promptimiseHandler(
      new NextRequest("http://localhost:3000/api/promptimise", {
        method: "POST",
        body: JSON.stringify({ prompt: "   " }),
      }),
    );
    expect(emptyPromptimise.status).toBe(400);

    const okPromptimise = await promptimiseHandler(
      new NextRequest("http://localhost:3000/api/promptimise", {
        method: "POST",
        body: JSON.stringify({ prompt: "Yo fix lighting and mega cook." }),
      }),
    );
    expect(okPromptimise.status).toBe(200);
    const json = await okPromptimise.json();
    expect(json.engine).toBe("local-heuristic");
    expect(json.optimizedPrompt).toContain("global illumination");
  });

  it("initiates PKCE redirect on /api/auth/login and guards state on callback", async () => {
    const loginRes = await loginHandler(new NextRequest("http://localhost:3000/api/auth/login"));
    expect(loginRes.status).toBe(307);
    const location = loginRes.headers.get("location");
    expect(location).toContain("https://auth.openai.com/api/accounts/authorize");
    expect(loginRes.cookies.get(COOKIE_TX)?.value).toBeTruthy();

    const badCallback = await callbackHandler(
      new NextRequest("http://localhost:3000/api/auth/callback?code=abc&state=wrong"),
    );
    expect(badCallback.status).toBe(307);
    expect(badCallback.headers.get("location")).toContain("auth_error=invalid_oauth_state");

    const hostedMissingClient = await loginHandler(
      new NextRequest("https://promptimise.vercel.app/api/auth/login"),
    );
    expect(hostedMissingClient.status).toBe(307);
    expect(hostedMissingClient.headers.get("location")).toContain("OPENAI_CLIENT_ID");
  });

  it("reports unauthenticated session and clears cookies on logout", async () => {
    const sessionRes = await sessionHandler(
      new NextRequest("http://localhost:3000/api/auth/session"),
    );
    expect(sessionRes.status).toBe(200);
    expect(await sessionRes.json()).toEqual({
      authenticated: false,
      hasDirectPlanScope: false,
    });

    const logoutRes = await logoutHandler(
      new NextRequest("http://localhost:3000/api/auth/logout", { method: "POST" }),
    );
    expect(logoutRes.status).toBe(200);
    expect(await logoutRes.json()).toEqual({ ok: true });
  });
});
