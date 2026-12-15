<div align="left">
  <img src="./src/app/icon.svg" alt="Promptimise logo" width="64" height="64" />
  <h1>Promptimise</h1>
  <p>
    <strong>Studious prompt translator inspired by xQc&apos;s AI coding streams.</strong><br />
    Paste chaotic drafts, inspect red &amp; yellow Grammarly-style underlines, press <code>Enter</code> to optimize via OpenAI Decisions API + GPT-6 Luna, and hover any word to revert.
  </p>
  <p>
    <a href="https://www.youtube.com/watch?v=C3nuKQN_JUE">xQc Stream Clip</a> &middot;
    <a href="https://github.com/DhruvHKumar/xqc-prompt-translator">GitHub Repo</a> &middot;
    <a href="https://www.linkedin.com/in/dhruvhkumar19/">LinkedIn</a> &middot;
    <a href="./src/app/privacy/page.tsx">Privacy &amp; Data Policy</a>
  </p>
</div>

---

## Features

- **Live Red & Yellow Underlines:** Instant heuristic analysis plus OpenAI **Decisions API** (`POST /v1/decisions` with `gpt-6-luna`) when signed in, flagging rage-filler/broken phrasing (**red**) and upgradeable slang/vague wording (**yellow**).
- **One-Key Promptimise:** Press `Enter` (`Shift+Enter` for newline) or click **Promptimise** to rewrite via OpenAI **Responses API** (`gpt-6-luna`).
- **Hover-to-Revert:** Hover over any upgraded word/phrase in the optimized prompt to inspect `Was` → `Now` + reasoning and revert or re-apply individual edits in place.
- **Zero-API-Key OpenAI OAuth:** Uses **Sign in with ChatGPT** (OAuth 2.0 + PKCE `S256` with `chatgpt.tokens.use.direct`) stored in encrypted `HttpOnly` cookies, with automatic `dynamic_agent_client` bootstrap on localhost and an offline local fallback engine.
- **Zero Prompt Retention:** No database and no stored prompts — see [`/privacy`](./src/app/privacy/page.tsx).
- **Editorial + Studious UI:** Neo-grotesk typography and signal-orange accents inspired by [Gold Front](https://www.goldfront.com/) paired with a distraction-free Grammarly-like writing surface.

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

## Links

- **Open-Source Repo:** [github.com/DhruvHKumar/xqc-prompt-translator](https://github.com/DhruvHKumar/xqc-prompt-translator)
- **Built by:** [Dhruv H Kumar (LinkedIn)](https://www.linkedin.com/in/dhruvhkumar19/)
- **Stream Inspiration:** [xQc ASSEMBLES the AVENGERS of AI Just to Teach Him How to PROMPT](https://www.youtube.com/watch?v=C3nuKQN_JUE)
- **Privacy & Data Retention:** [`src/app/privacy/page.tsx`](./src/app/privacy/page.tsx)
