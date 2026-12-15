import type { NextRequest } from "next/server";
import { promptimiseWithFallback } from "@/lib/openai";
import { handlePromptApiRequest } from "@/lib/routeHelpers";

export async function POST(req: NextRequest) {
  return handlePromptApiRequest(req, { requireNonEmpty: true }, (prompt, session) =>
    promptimiseWithFallback(prompt, session),
  );
}
