# Deploying Last Card

Requires the Firebase **Blaze** (pay-as-you-go) plan (required for Cloud Functions; the web app is static and served by Firebase Hosting).

## One-time setup

```
firebase login
firebase use --add                      # select / create the Firebase project
```

The web config is the five `VITE_FIREBASE_*` values in `.env.production` (committed; publishable web
config, inlined into the bundle by `npm run build`). Replace them from the Firebase console when
switching projects.

## Each deploy

```
firebase deploy --only database         # RTDB security rules (database.rules.json)
firebase deploy --only functions        # predeploy runs `npm --prefix functions run build` (esbuild), then deploys
npm run build && firebase deploy --only hosting   # static SPA from dist/, with security headers (firebase.json)
```

## Why esbuild bundling for functions

`@last-card/engine` is consumed as TypeScript source via an npm-workspace symlink, which does NOT survive
`firebase deploy`'s isolated `npm ci`. esbuild inlines the engine (and `zod`) into a single
self-contained `functions/lib/index.js`, keeping only `firebase-admin`/`firebase-functions` external.
`firebase.json` `functions.predeploy` rebuilds the bundle on every deploy.

Sanity check before deploying:

```
npm --prefix functions run build
grep -c buildDeck functions/lib/index.js   # > 0  => engine is inlined
```

## Notes

- Region is `asia-southeast1` in both `functions/src/firebase.ts` (`setGlobalOptions`) and the client
  (`lib/firebase/functions.ts` `getFunctions(app, 'asia-southeast1')`). Keep them in sync - a mismatch makes every
  callable 404 silently.
- `functions/src/firebase.ts` (not `index.ts`) holds `setGlobalOptions`: the function modules evaluate
  before `index.ts`'s body runs, so the region must be set in the file they all import first.
- The functions runtime is node 22, set consistently across `firebase.json` (`nodejs22`),
  `functions/package.json` (`engines.node: "22"`), and the esbuild build target (`node22`). Keep these
  three aligned if you bump the runtime.
- The RTDB rules tests and emulator smoke tests require **Java** (the Firebase emulators run on a JVM).
