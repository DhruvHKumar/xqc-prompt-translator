import type { NextRequest } from "next/server";
import { lintPromptWithFallback } from "@/lib/openai";
import { handlePromptApiRequest } from "@/lib/routeHelpers";

export async function POST(req: NextRequest) {
  return handlePromptApiRequest(req, { requireNonEmpty: false }, (prompt, session) =>
    lintPromptWithFallback(prompt, session),
  );
}
