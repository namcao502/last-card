# Pre-publish checklist

Things to do before opening Last Card to the public. Written 2026-12-10 from a code/config read;
nothing here has been measured on a live deployment yet.

## Security / abuse

- [ ] **Fix the HIGH items in `docs/audit-2026-12-10.md` first**: unvalidated `submitMove` input
      (invalid color, duplicate card ids) and the guessable shuffle seed. Both allow cheating.

- [ ] **Enforce App Check.** Code exists but is off by default (`ENFORCE_APP_CHECK` in
      `functions/src/firebase.ts`). Without it, anyone can call the callables with the public web config.
      See `docs/app-check-setup.md`.
- [ ] **Rate-limit chat.** `database.rules.json` only caps body length (280) - no per-user write rate.
- [ ] **Chat moderation:** mute / report / block for players in public rooms.
- [ ] **Rate-limit callables** (room create, join, submitMove) so a spammer cannot run up the bill.

## Legal

- [ ] **Privacy policy + Terms pages.** Required with Google sign-in (and for OAuth consent-screen
      verification).
- [ ] Keep "UNO" out of all UI, metadata and store listings (Mattel trademark). Do not mimic UNO card
      art / trade dress (white tilted oval, logo, font). Rules themselves are fine.

## Cost / operations

- [ ] **Budget alert** on the Google Cloud billing account (Blaze plan is required).
- [ ] Watch RTDB download bandwidth: every turn re-projects state to every room member + spectator.
- [ ] Review `maxInstances` (Functions 10; static hosting has no instances) against expected load.
- [ ] Add analytics and error tracking (none today) to see real-world failures.

## Onboarding / growth

- [ ] Consider guest (anonymous) play, or at least a no-sign-in preview - Google-only sign-in is a
      drop-off point. Note `requireHuman` currently rejects anonymous users by design.
- [ ] Soft launch to a small group first; check cost and error logs before promoting widely.
- [ ] Growth angle: private rooms shared by link to friend groups, rather than relying on public
      matchmaking (empty rooms kill new-player retention).
