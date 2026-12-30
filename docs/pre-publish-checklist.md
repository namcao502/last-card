# Pre-publish checklist

Things to do before opening Last Card to the public. Written 2026-12-10 from a code/config read;
nothing here has been measured on a live deployment yet.

## Security / abuse

- [x] **Fix the HIGH items from the 2026-12-10 audit first**: unvalidated `submitMove` input
      (invalid color, duplicate card ids) and the guessable shuffle seed. Both allow cheating.

- [ ] **Edge abuse protection (optional).** Abuse protection today is the per-account rate limits in
      the Worker. Decide whether to add Cloudflare WAF rate-limiting rules on `/api/*` before launch.
- [x] **Rate-limit chat.** Done: one message per second per sender (`worker/src/chat.ts`).
- [x] **Chat moderation:** done - block (per device), report (room storage + Worker log line), host mute (`chatMuted`) - all in the room Durable Object.
- [x] **Rate-limit actions** (room create, join, move) per account in the DOs (`worker/src/ratelimit.ts`).

## Legal

- [x] **Privacy policy + Terms pages.** Done: `/privacy`, `/terms`. Required with Google sign-in (and for OAuth consent-screen
      verification).
- [x] Keep other card games' brand names out of the whole repo: UI, Terms, metadata, store listings, README. Do not
      mimic their card art / trade dress (tilted oval, logo, font). Rules themselves are fine.
      Checked 2026-12-29: no brand name left; the card back uses a square badge.
      Checked 2026-12-30: action-card pictures (`src/lib/cards/art.tsx`) and card-back patterns are drawn for this game.

## Cost / operations

- [ ] **Workers plan limits.** Durable Objects with SQLite storage are on the Workers Free plan, but it has daily
      request / DO-duration caps (a busy night can hit them and the API starts failing). Check current limits;
      move to Workers Paid before promoting widely and set a usage notification.
- [ ] **Custom domain** on the Worker (Workers & Pages > Settings > Domains) instead of `*.workers.dev`.
- [ ] **Firebase Auth authorized domain:** add the production (and custom) domain under Authentication >
      Settings > Authorized domains, or Google sign-in fails there.
- [ ] Watch DO duration: open room WebSockets are hibernatable, but bot/turn alarms wake the room each turn.
- [ ] Add analytics and error tracking (none today) to see real-world failures.

## Onboarding / growth

- [x] Consider guest (anonymous) play, or at least a no-sign-in preview - Google-only sign-in is a
      drop-off point. Done as `/practice`: offline play vs bots, no sign-in, no server.
      Online play still requires Google (`requireHuman`).
- [ ] Soft launch to a small group first; check cost and error logs before promoting widely.
- [ ] Growth angle: private rooms shared by link to friend groups, rather than relying on public
      matchmaking (empty rooms kill new-player retention).
