# Pre-publish checklist

Things to do before opening Last Card to the public. Written 2026-12-10 from a code/config read;
nothing here has been measured on a live deployment yet.

## Security / abuse

- [x] **Fix the HIGH items in `docs/audit-2026-12-10.md` first**: unvalidated `submitMove` input
      (invalid color, duplicate card ids) and the guessable shuffle seed. Both allow cheating.

- [ ] **Enforce App Check.** Code exists but is off by default (`ENFORCE_APP_CHECK` in
      `functions/src/firebase.ts`). Without it, anyone can call the callables with the public web config.
      See `docs/app-check-setup.md`.
- [x] **Rate-limit chat.** Done: `chatRate/{uid}` rule, one message per second.
- [x] **Chat moderation:** done - block (per device), report (`reports/`), host mute (`chatMuted`).
- [x] **Rate-limit callables** (room create, join, submitMove) so a spammer cannot run up the bill.

## Legal

- [x] **Privacy policy + Terms pages.** Done: `/privacy`, `/terms`. Required with Google sign-in (and for OAuth consent-screen
      verification).
- [x] Keep "UNO" out of all UI, metadata and store listings (Mattel trademark). Do not mimic UNO card
      art / trade dress (white tilted oval, logo, font). Rules themselves are fine.
      Checked 2026-12-10: UNO appears only in the Terms disclaimer; card back uses a square badge.

## Cost / operations

- [ ] **Budget alert** on the Google Cloud billing account (Blaze plan is required).
- [ ] Watch RTDB download bandwidth: every turn re-projects state to every room member + spectator.
- [ ] Review `maxInstances` (Functions 10; static hosting has no instances) against expected load.
- [ ] Add analytics and error tracking (none today) to see real-world failures.

## Onboarding / growth

- [x] Consider guest (anonymous) play, or at least a no-sign-in preview - Google-only sign-in is a
      drop-off point. Done as `/practice`: offline play vs bots, no sign-in, no server.
      Online play still requires Google (`requireHuman`).
- [ ] Soft launch to a small group first; check cost and error logs before promoting widely.
- [ ] Growth angle: private rooms shared by link to friend groups, rather than relying on public
      matchmaking (empty rooms kill new-player retention).
