# Promptimise — xQc Prompt Translator

Single-page AI prompt translator inspired by [xQc's AI prompt stream](https://www.youtube.com/watch?v=C3nuKQN_JUE): paste chaotic, stream-of-consciousness prompts, inspect live red/yellow Word/Grammarly-style underlines, **Promptimise** into structured technical instructions, and hover any upgraded word to revert it back in place.

## Features

- **Live Red & Yellow Underlines:** Instant heuristic analysis plus OpenAI **Decisions API** (`POST /v1/decisions` with `gpt-6-luna`) when signed in, flagging rage-filler/broken phrasing (**red**) and upgradeable slang/vague words (**yellow**).
- **One-Key Promptimise:** Press `Enter` (`Shift+Enter` for newline) or click **Promptimise** to rewrite via OpenAI **Responses API** (`gpt-6-luna`).
- **Hover-to-Revert:** Hover over any upgraded word/phrase in the optimized prompt to inspect `Was` → `Now` + explanation and revert or re-apply that individual span in place.
- **Zero-API-Key OpenAI OAuth:** Uses **Sign in with ChatGPT** (OAuth 2.0 + PKCE `S256` with `chatgpt.tokens.use.direct`) stored in encrypted `HttpOnly` cookies, with automatic `dynamic_agent_client` bootstrap on localhost and an offline local fallback engine.

## Quick Start

```bash
npm install
cp .env.example .env.local # optional: set OPENAI_CLIENT_ID / SESSION_SECRET
npm run dev
```

Open `http://localhost:3000`.

## Scripts

- `npm run dev` — start Next.js dev server
- `npm run build` — production build (`next build --webpack`)
- `npm test` — run Vitest suite
- `npm run typecheck` — run `tsc --noEmit`
- `npm run lint` — run ESLint
