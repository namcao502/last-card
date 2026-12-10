# Last Card

Real-time, server-authoritative multiplayer **Last Card** - an expanded card game with extended
draw math, multi-card plays, targeted/special cards, a 1v1 duel sub-mode, and a counterable bomb.

## Architecture

```
packages/engine   Pure TypeScript rule engine - the single source of truth (no I/O, fully unit-tested).
                  Consumed AS SOURCE by both the web app and Cloud Functions.
functions         Cloud Functions (Admin SDK) - authoritative. Validate every move, deal cards, do all
                  randomness (steal) and the Eye reveal against secret state clients cannot read.
                  Bundled with esbuild (engine inlined) -> functions/lib/index.js.
src, components,  Vite + React Router SPA at the repo root - landing page, lobby + deck config,
lib, public       game table, chat. Built to dist/ and served by Firebase Hosting.
database.rules.json  RTDB security rules. firebase.json  Hosting, functions, emulators config.
```

**Trust boundary:** clients only read `/rooms/*` and call callables; they never write game state.
`/secure/{roomId}` is server-only. Hands live at top-level `/hands/{roomId}/{uid}` (owner-only read -
RTDB read rules cascade, so hands cannot be nested under the member-readable room). Every move is
re-validated server-side inside an RTDB transaction (`applyAuthoritative`).

## Local development

Everything runs against the Firebase emulators under the emulator-only project `demo-last-card`;
no real Firebase project or billing is needed. Requires Java 21+ (the emulators run on a JVM).

```
npm install && npm --prefix functions install
cp .env.local.example .env.local   # demo-last-card config, already pointed at the emulators

npm run emulators                  # shell 1: auth + database + functions (Emulator UI: http://127.0.0.1:4000)
npm run dev                        # shell 2: the app at http://127.0.0.1:3000
npm --prefix functions run build:watch   # optional shell 3: rebuild functions on save (emulator reloads)
```

`npm run build` writes the static site to `dist/`; `npm run preview` serves that build locally.

Open the app at **http://127.0.0.1:3000**, not `localhost`: the Auth emulator runs on 127.0.0.1 and
its sign-in popup only works same-site. To play multiplayer, use a second browser profile or an
incognito window and sign in as a different emulator account. Emulator data resets on restart.

## Customizing the deck / rules

Last Card is THE ruleset; what you tune is the **deck composition** (per-card counts) plus a few
settings, all in `RuleConfig` (`packages/engine/src/config.ts`). The lobby's Deck Config screen edits
these (see `lib/config-fields.ts`). The resolved rules are documented in
`docs/last-card-design.md` (RD1-RD22); the source ruleset is `docs/last-card-rules.md`.

### Adding a new card kind

1. Add it to `CardKind` and `DeckCounts` (+ `DEFAULT_DECK`, `deckTotal`) in `packages/engine/src/cards.ts` / `config.ts`.
2. Teach `classifySet` (if it changes multi-card rules), `isMoveLegal`, and `applyEffect` (`rules.ts` / `moves.ts`).
3. Add a `CONFIG_FIELDS` entry (`lib/config-fields.ts`) and render it in `GameCard`.
4. Write engine tests first (TDD) and keep `npm run test:engine` green.

## Tests

| Suite | Command |
|-------|---------|
| Engine (pure) | `npm run test:engine` |
| Functions unit (serde, auth) | `npm --prefix functions test` |
| Functions emulator (RTDB rules + game integration, needs Java) | `npm run test:emulator` |
| E2E smoke (no backend) | `npm run test:e2e` |
| E2E gameplay (emulators, needs Java) | `npm run test:e2e:gameplay` |

CI runs all of these. The gameplay E2E uses the emulator-only project `demo-last-card` and serves the
app on `127.0.0.1` (same site as the Auth emulator, so its sign-in popup works). See `docs/DEPLOY.md`
for deployment.
