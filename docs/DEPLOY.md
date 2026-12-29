# Deploying Last Card

Everything runs on one Cloudflare Worker: static assets (the Vite build in `dist/`), the `/api/*`
routes, and the `DirectoryDO` / `RoomDO` Durable Objects. Firebase is used only for Google sign-in
(Firebase Authentication works on the free Spark plan; no billing needed).

## One-time setup

```
npx wrangler login                      # opens the browser; pick the Cloudflare account that owns the domain
```

- Firebase web config: the `VITE_FIREBASE_*` values in `env/.env.production` (publishable, inlined by
  `npm run build`). `VITE_FIREBASE_PROJECT_ID` must equal `FIREBASE_PROJECT_ID` in `wrangler.jsonc`,
  otherwise every ID token fails the `aud` check.
- `wrangler.jsonc` `vars.AUTH_EMULATOR` must stay `"false"` in production.

## Each deploy

```
npm run cf:deploy                       # npm run build && wrangler deploy
```

The first deploy creates the Durable Object classes from the `migrations` block in `wrangler.jsonc`.
Renaming or deleting a DO class needs a new migration entry; never edit an applied one.

## Custom domain

1. Declared in `wrangler.jsonc` `routes` (`lastcard.workday.com.de`, `custom_domain: true`): `wrangler deploy`
   creates the DNS record and certificate. The zone `workday.com.de` must be in the logged-in account, and
   the hostname must not already have a CNAME record.
2. Firebase console > Authentication > Settings > Authorized domains: add the same host, or Google
   sign-in fails with `auth/unauthorized-domain`.

## After deploy

- `curl -sI https://<host>/` shows `x-frame-options: DENY`; `curl -sI https://<host>/sw.js` shows
  `cache-control: no-cache` (from `public/_headers`).
- Sign in, create a room, add a bot, start: the bot should move within a second.
- Chat reports: Workers Logs, filter on `event = chat_report`.
- Free-plan limits to watch (Workers Free): 100,000 Worker requests/day and 100,000 Durable Object
  requests/day (WebSocket messages count), 5 GB Durable Object storage, and 100,000 storage rows written/day.
  The rows run out first: a move writes about 7 (measured locally), so expect roughly 80 four-player games a day.
  Past the limit every write fails, in every room, until 00:00 UTC.
