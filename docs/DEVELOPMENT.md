# Developing Last Card

How the code is laid out, how to run it locally and how to test it. The game itself is introduced in the
[README](../README.md); deploying is in [DEPLOY.md](DEPLOY.md).

## Architecture

```
packages/engine    Pure TypeScript rule engine - the single source of truth (no I/O, fully unit-tested).
                   Consumed AS SOURCE by both the web app and the Worker.
packages/protocol  Shared wire types + zod schemas (WebSocket messages, HTTP bodies).
worker             Cloudflare Worker + Durable Objects - authoritative. One RoomDO per room validates every
                   action, deals cards, does all randomness (steal) and the Eye reveal against state clients
                   cannot read; a singleton DirectoryDO allocates room codes, lists public lobbies and keeps the leaderboard.
                   Also proxies Firebase's /__/auth/* so Google sign-in shows our own domain.
src                Vite + React Router SPA - pages/, components/, lib/ (`@/` points here): landing page,
                   lobby + deck config, game table, chat, leaderboard. Built to dist/ and served by the Worker's assets binding.
                   Card pictures are SVG drawn for this game: lib/cards/art.tsx (faces), assets/card-backs/ (backs).
public             Static assets (icons, manifest, service worker).
e2e                Playwright specs and both Playwright configs.
wrangler.jsonc     Worker config.   firebase.json  Auth emulator only.
```

**Trust boundary:** clients talk to the Worker over HTTP (create room, lobby list, leaderboard) and one WebSocket per
room; they never write game state. The full `GameState` and all hands stay inside the room's Durable Object,
which pushes each socket only its redacted view and own hand. Every action is validated there, serialized by
the DO. Firebase is used for sign-in only; the Worker verifies the Firebase ID token.

## Local development

Sign-in runs against the Firebase Auth emulator under the emulator-only project `demo-last-card`; no real
Firebase or Cloudflare account is needed. Requires Java 21+ (the Auth emulator runs on a JVM).

```
npm install
cp env/.env.local.example env/.env.local # demo-last-card config, already pointed at the Auth emulator
npm run build                      # once: wrangler serves dist/ through its assets binding

npm run dev:auth                   # shell 1: Auth emulator
npm run dev:worker                 # shell 2: wrangler dev on 127.0.0.1:8787 (Worker + Durable Objects)
npm run dev                        # shell 3: the app at http://127.0.0.1:3000, /api proxied to the Worker
```

Open the app at **http://127.0.0.1:3000**, not `localhost`: the Auth emulator runs on 127.0.0.1 and
its sign-in popup only works same-site. To play multiplayer, use a second browser profile or an
incognito window and sign in as a different emulator account. Auth emulator data resets on restart;
room data persists in `.wrangler/state`.

## Customizing the deck / rules

Last Card is THE ruleset; what you tune is the **deck composition** (per-card counts) plus a few
settings, all in `RuleConfig` (`packages/engine/src/config.ts`). The lobby's Deck Config screen edits
these (see `src/lib/config-fields.ts`). The resolved rules are documented in
`docs/last-card-design.md` (RD1-RD26); the source ruleset is `docs/last-card-rules.md`.

### Adding a new card kind

1. Add it to `CardKind` and `DeckCounts` (+ `DEFAULT_DECK`, `buildDeck`, `deckTotal`, `deckCountsSchema`) in
   `packages/engine/src/cards.ts` / `config.ts`.
2. Add its `CARD_TRAITS` entry (`card-traits.ts`) and, if it does more than advance one seat, an `EFFECTS`
   function (`effects.ts`).
3. Teach `classifySet` (if it changes multi-card rules) and `isMoveLegal` (`combos.ts` / `rules.ts`).
4. Add a `CONFIG_FIELDS` entry (`src/lib/config-fields.ts`) and render it in `GameCard`.
5. Write engine tests first (TDD) and keep `npm run test:engine` green.

## Tests

| Suite | Command |
|-------|---------|
| Engine (pure) | `npm run test:engine` |
| Web client | `npm run test:web` |
| Worker + Durable Objects | `npm run test:worker` |
| E2E smoke + practice (no backend) | `npm run test:e2e` |
| E2E gameplay + online (Auth emulator + wrangler dev + vite, needs Java) | `npm run test:e2e:gameplay` |

CI runs all of these. The gameplay E2E starts everything itself (`firebase emulators:exec --only auth`, plus
the two web servers from `e2e/playwright.emulator.config.ts`), needs `dist/` built first, uses the emulator-only
project `demo-last-card` and serves the app on `127.0.0.1` (same site as the Auth emulator, so its sign-in
popup works).
