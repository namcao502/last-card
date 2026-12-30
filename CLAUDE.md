# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Real-time, **server-authoritative** multiplayer "Last Card" (a shedding card game: match the color or the number, plus action cards). A pure
TypeScript rule engine is the single source of truth, consumed **as source** by both the Vite SPA web
client and the Cloudflare Worker. Clients never write game state; every action is re-validated
server-side inside the room's Durable Object. Firebase is used for **Authentication only**.

## Commands

```
npm install
npm run dev                    # Vite client (needs the 4 VITE_FIREBASE_* vars; /api proxies to wrangler on 8787)
npm run build                  # vite build -> dist/ (wrangler's assets binding serves it; build before wrangler dev)
npm run typecheck              # tsc --noEmit for the web app
npm run typecheck:worker       # tsc --noEmit -p worker/tsconfig.json
npm run lint                   # eslint

# Tests
npm run test:engine            # pure engine unit tests (vitest run packages/engine)
npm run test:web               # client unit tests (src/components, src/lib)
npm run test:worker            # Worker + Durable Object tests (vitest + @cloudflare/vitest-plugin)
npm run test:e2e               # Playwright smoke + practice (no backend)
npm run test:e2e:gameplay      # gameplay + online specs: starts Auth emulator, wrangler dev and vite itself (needs Java 21)
npm run sim:bots -- 1000       # bot-vs-bot game length / stuck turns, to check a rule change
npx vitest run packages/engine/src/moves.special.test.ts   # a single engine test file

# Local end-to-end (3 terminals, requires Java 21 for the Auth emulator); env/.env.local from env/.env.local.example
npm run dev:auth               # shell 1: Firebase Auth emulator, project demo-last-card
npm run dev:worker             # shell 2: wrangler dev on 8787 (AUTH_EMULATOR, aud demo-last-card); run `npm run build` first
npm run dev                    # shell 3: http://127.0.0.1:3000 (not localhost: Auth emulator popup)
npm run cf:deploy              # build + wrangler deploy
```

## Git workflow

- Work directly on `main`: commit and push to `origin/main`, no feature branches or PRs.
- After every push, check CI (`gh run list --limit 1`, `gh run watch <id>`) and fix a red run before moving on.

## Architecture

```
packages/engine/    Pure TS rule engine. NO I/O, fully unit-tested. Deterministic (seeded RNG).
packages/protocol/  Shared wire types + zod schemas: client/server WebSocket messages, HTTP bodies, close codes.
worker/src/         Cloudflare Worker + Durable Objects. The ONLY writer of game state.
src/                Vite + React Router SPA: main.tsx, pages/, components/, lib/ (`@/` = src/). Talks to the
                    Worker over HTTP + one WebSocket per room (lib/realtime); never writes game state.
public/             Static assets (icons, manifest, sw.js). Firebase Auth only on the client.
e2e/                Playwright specs + playwright.config.ts (no backend) and playwright.emulator.config.ts.
wrangler.jsonc      Worker config: DIRECTORY/ROOM DO bindings, assets (dist/), FIREBASE_PROJECT_ID, AUTH_EMULATOR.
firebase.json       Auth emulator only (local dev + E2E).
```

### The engine is shared source, not a built package

`@last-card/engine` and `@last-card/protocol` `main`/`types` point at raw TS. Vite and wrangler (esbuild)
bundle them directly; there is no build step for either package.

### Worker and Durable Objects (worker/src)

- `index.ts`: `/api/*` router (`run_worker_first`); everything else is served from `dist/` (SPA fallback).
  `POST /api/rooms` (create), `GET /api/lobbies`, `GET /api/leaderboard`, `GET /api/stats/me`, `GET /api/achievements/me`, `PUT /api/achievements/badge`, `GET|PUT /api/profile`, `GET /api/rooms/:code/ws` (WebSocket upgrade, forwarded to the room DO).
- `auth-proxy.ts`: reverse-proxies Firebase's `/__/auth/*` and `/__/firebase/*` (also in `run_worker_first`) so
  Google sign-in shows our own domain instead of `<project>.firebaseapp.com`.
- `directory.ts` `DirectoryDO` (singleton): allocates unique 4-char room codes, rate-limits room creation,
  keeps the public lobby list, the leaderboard (`player_stats`) and per-account settings (`player_profile`, `GET`/`PUT
  /api/profile`), both keyed by uid. The client syncs the profile into its device settings on sign-in (`ProfileSync`).
- `stats.ts`: which humans played a finished game and who won. `RoomDO.recordResult` sends it to the directory once
  per game (the game seed marks it recorded); games with fewer than 2 humans are not counted.
- `achievements.ts`: achievement rules. `RoomStore.putGame` tallies each game from its log, `recordResult` sends the
  facts with the result, and the directory keeps totals (`player_progress`) and unlocks (`player_achievement`).
  A chosen badge (`player_badge`) shows on seats and the leaderboard; `CARD_BACK_REWARDS` ties card backs to unlocks.
- `room.ts` `RoomDO` (one per room code): all room records in SQLite-backed KV (`room-store.ts`), presence =
  open hibernatable WebSockets. One DO serializes every action, so there are no transactions to retry.
  Every storage write is a billed row and `DirectoryDO` is shared by all rooms: write only what changed, and call the
  directory only when the lobby entry differs from `lobbySent` (`write-budget.test.ts` pins the cost of a move).
- `room-actions.ts`: the action table (join, leave, start, move, pause, resume, chat, report, setChatMuted,
  updateRoomSettings, ...). A join into a full room takes over a bot seat (engine `takeOverSeat`); `meta.lateJoin`
  false refuses players mid-game.
  `chat.ts` chat/mute/report, `game.ts` turn driving (bots, turn timeout, offline grace), `lifecycle.ts` idle reaping.
  A rejected action throws `ActionError` (`action-error.ts`): message + stable `ServerErrorCode` for the client.
- `ratelimit.ts`: per-uid fixed windows in each DO's SQLite `rate_limit` table (room actions in the room DO,
  room creation in the directory DO).
- `auth.ts`: Firebase ID token verification (`jose`, Google JWKS); `requireHuman` rejects anonymous users.

### Trust boundary and wire protocol

Clients send `{type:'hello', token}` first, then `{type:'action', id, action, args}`; the Worker answers each
with `{type:'result', id, ok, error?}`. State is pushed as `{type:'state'}` (redacted `PublicView` + the
caller's own hand), chat as `{type:'chat'}`, the Eye reveal as `{type:'peek'}` to the peeker only, and
mid-game achievements as `{type:'unlocked'}` to the whole room. The
authoritative `GameState` and every hand stay in the room DO; the projection per socket is what leaves it.
Join returns ok before the state push, and non-members get no "game started" push.

### Alarms (game.ts / room.ts)

One DO alarm is armed at the earliest due-time of: `idle` (room abandoned for 30 min -> teardown with
`deleteAll()`), `clock` (the room's time limit, RD24: fewest cards win), `bot` (bots play after ~900ms), `turn` (30s deadline: the server forces the safe draw),
`grace` (offline human on turn is skipped after a short grace, then forfeited after 30s offline). `pause`/`resume`
freeze/restamp the deadline and the game clock (`gameClock`). A removed room closes its sockets with `CLOSE_ROOM_DELETED`.

### Auth

`requireHuman` (worker/src/auth.ts) rejects unauthenticated and **anonymous** callers; only non-anonymous
(Google) users may act; the exceptions are `GET /api/lobbies` and `GET /api/leaderboard` (`allowAnonymous`). Mirrored on the client (`SignInGate`). With `AUTH_EMULATOR=true` the Worker accepts the
emulator's unsigned tokens; their `aud` must equal `FIREBASE_PROJECT_ID` (E2E uses `demo-last-card`).

### Engine module map (packages/engine/src)

- `cards.ts` — `Card`, `CardKind`, `CardColor`, `buildDeck`, `cardName`, `cardPoints`.
- `card-traits.ts` — `CARD_TRAITS` per-kind table, `needsColor`, `isTargeted`, `isDrawLike`.
- `effects.ts` — `EFFECTS` per-kind effect functions; `turn-helpers.ts` — `advance`, `pushLog`, `logDetail`, `eliminateIfOverloaded`.
- `config.ts` — `RuleConfig` (zod), `DEFAULT_CONFIG`, `mergeConfig` (validates), `deckTotal`, `colorsOf` (4 colours, or 5 with purple: never hardcode `COLORS`).
- `state.ts` — `GameState`, `PlayerState`, `LogEntry`, `createGame`, turn helpers (`nextActiveIndex`, `recycleTarget`, `activeId`).
- `combos.ts` — `classifySet`: validates multi-card plays (pair/run/pairsRun/x2/single).
- `rules.ts` — `isMoveLegal` (pure, exhaustive legality), `isPlayable`, `getPlayableCards`, `canStackDraw`.
- `types.ts` — `Move` union, `parseMove`, `LegalityResult`; `reasons.ts` — `REASON_CODES`, stable rejection codes the client maps to UI text.
- `moves.ts` — `applyMove` (immutable: always `clone()` first), effect resolution, draw stacks, duel/bomb sub-phases, `skipTurn`, `forfeit`, `seatPlayer`.
- `view.ts` — `redactFor(state, viewerId)` -> `PublicView` (what the server projects to clients).
- `bot.ts` — `botChooseMove` AI. `rng.ts` — seeded deterministic RNG.

`GameState.phase` is `playing | duel | bombResponse | targetResponse | gameOver`. The id of who must act depends on the
phase (bomb response queue / swap target / duel `activeId` / `turnIndex`); the single `activeId(state)` helper in
`state.ts` resolves it for every call site (worker game.ts, rules.ts, view.ts) — use it rather than
re-deriving the turn holder.

## Game rules

Last Card is THE ruleset; what you tune is **deck composition** (per-card counts) + a few settings, all
in `RuleConfig`. The lobby Deck Config screen edits these (`src/lib/config-fields.ts`). Resolved rules are
documented as RD1–RD26 in `docs/last-card-design.md` (referenced throughout the engine, e.g. "RD19:
cannot finish on a black card"); the source ruleset is `docs/last-card-rules.md`.

### Adding a new card kind (TDD — keep `npm run test:engine` green)

1. Add to `CardKind` + `DeckCounts` (+ `DEFAULT_DECK`, `deckTotal`, `buildDeck`, `deckCountsSchema`) in `cards.ts` / `config.ts`.
2. Add a `CARD_TRAITS` entry (`card-traits.ts`: name, points, colorChoice, targeted, drawLike, stackOnly, ownMove); a missing kind is a type error. `needsColor`/`isTargeted`/`cardName`/`cardPoints` and the client helpers read it.
3. Add an `EFFECTS` function (`effects.ts`) if the card does more than advance one seat (recycle is wired in `moves.ts`).
4. Teach `classifySet` (if it changes multi-card rules) and `isMoveLegal` (`rules.ts`).
5. Add a `CONFIG_FIELDS` entry (`src/lib/config-fields.ts`) and render it in the game-card UI.
6. Write engine tests first.

## Gotchas

- **Project id must agree:** the client's `VITE_FIREBASE_PROJECT_ID` decides the token `aud`; the Worker's
  `FIREBASE_PROJECT_ID` var (wrangler.jsonc, `last-card-502`) must equal it. Local/E2E use `demo-last-card` on both.
- **`dist/` must exist** for `wrangler dev` (assets binding): run `npm run build` once first (CI builds before E2E).
- **Chat rate limit:** one message per second per sender, enforced in `chat.ts`; tests that send twice in a row
  must wait.
- **Repo layout:** the whole Vite app lives under `src/` (`src/components`, `src/lib`), not an `apps/web/`
  subdir; vite.config.ts and index.html stay at the root. `npm run test:web` is `vitest run --dir src` (a bare
  `src` filter would also match `packages/engine/src`).
- **Responsive table:** `Stage` fits the table to its own box (not the window): scaled up on tall screens, down
  on phone landscape (< 600px tall). From 1440px wide the side panel docks (`TableDrawer docked`), so the table
  box is narrower than the window. `table-shape.ts` `WIDE.side` keeps side seats on screen when the width limits
  the table; `practice.spec.ts` checks every seat stays inside the viewport.
- **Game table code:** `src/components/game/table/` holds the components; their pure logic (hints, notices,
  hand layout, effect events, impact tiers...) and its unit tests live in `table/logic/`.
- **Background music:** `src/lib/music/`: `songs.ts` (one tune per table theme, plain note data), `synth.ts` (Web Audio
  voices; `LEVEL` keeps music about 6 dB under the card cues), `player.ts`, `useTableMusic.ts`. Off by default, per device.
- **Card backs:** colour, art tile (`src/assets/card-backs/<id>.svg`, drawn for this game) and tile size live in one
  `[data-card-back="<id>"]` rule per back in `globals.css`; face-down cards read them through `CardBack.tsx`.
- **Card art:** full-size action cards show a picture of their effect (`src/lib/cards/art.tsx`, drawn for this game); small
  cards, corners and hints use the plain icons in `icons.tsx`. A new card kind needs both.
- Immutability is enforced by convention: `applyMove`/`skipTurn`/`forfeit`/`seatPlayer` all `clone()`
  the state first and return a new object. Never mutate the input `GameState`.
- The history `log` is capped (`LOG_MAX` in turn-helpers.ts) and uses `seq`/`stackId`/`detail` fields the UI
  relies on for grouping draw-stack chains and rendering indented consequence lines.
