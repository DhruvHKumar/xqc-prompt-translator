import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie, readActiveSession, toPublicSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { session, refreshed } = await readActiveSession(req);
  const res = NextResponse.json(toPublicSession(session));

  if (session && refreshed) {
    await attachSessionCookie(req, res, session);
  }

  return res;
}
