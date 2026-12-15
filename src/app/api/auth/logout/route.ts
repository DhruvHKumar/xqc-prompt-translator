import { NextRequest, NextResponse } from "next/server";
import { COOKIE_SESSION, COOKIE_TX } from "@/lib/auth";

export async function POST(req: NextRequest) {
  void req;
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_SESSION);
  res.cookies.delete(COOKIE_TX);
  return res;
}
