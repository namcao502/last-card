// Firebase ID token verification (requireHuman semantics: signed-in, non-anonymous).
import type { ServerErrorCode } from '@last-card/protocol';
import { createRemoteJWKSet, decodeJwt, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';

const FIREBASE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

/** A failed request with its HTTP status; the router turns it into `{ error }` JSON. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly code: ServerErrorCode) {
    super(message);
  }
}

export interface AuthEnv { FIREBASE_PROJECT_ID: string; AUTH_EMULATOR: string }
export interface AuthOptions { keys?: JWTVerifyGetKey; allowAnonymous?: boolean }
export interface AuthUser { uid: string; provider: string | null }

// Module scope: jose caches the fetched keys for the isolate's lifetime.
let remoteKeys: JWTVerifyGetKey | null = null;
function firebaseKeys(): JWTVerifyGetKey {
  remoteKeys ??= createRemoteJWKSet(new URL(FIREBASE_JWKS_URL));
  return remoteKeys;
}

async function readPayload(token: string, env: AuthEnv, keys: JWTVerifyGetKey | undefined): Promise<JWTPayload> {
  const projectId = env.FIREBASE_PROJECT_ID;
  try {
    if (env.AUTH_EMULATOR === 'true') {
      // The Auth emulator signs nothing (alg none): decode only, the aud check below still applies.
      const payload = decodeJwt(token);
      if (payload.aud !== projectId) throw new Error('aud');
      return payload;
    }
    const { payload } = await jwtVerify(token, keys ?? firebaseKeys(), {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      algorithms: ['RS256'],
    });
    return payload;
  } catch {
    throw new HttpError(401, 'Sign in first', 'signInFirst');
  }
}

/** Verify a Firebase ID token and return the caller. 401 bad token, 403 anonymous (unless allowed). */
export async function verifyIdToken(token: string, env: AuthEnv, opts: AuthOptions = {}): Promise<AuthUser> {
  if (!token) throw new HttpError(401, 'Sign in first', 'signInFirst');
  const payload = await readPayload(token, env, opts.keys);
  if (typeof payload.sub !== 'string' || payload.sub === '') throw new HttpError(401, 'Sign in first', 'signInFirst');
  const firebase = payload.firebase as { sign_in_provider?: unknown } | undefined;
  const provider = typeof firebase?.sign_in_provider === 'string' ? firebase.sign_in_provider : null;
  if (provider === 'anonymous' && !opts.allowAnonymous) throw new HttpError(403, 'Sign in with Google to play', 'signInGoogle');
  return { uid: payload.sub, provider };
}

/** The bearer token from an Authorization header, or '' when absent. */
export function bearerToken(request: Request): string {
  const header = request.headers.get('Authorization') ?? '';
  return header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
}

/** A signed-in, non-anonymous caller's uid (HTTP). */
export async function requireHuman(request: Request, env: AuthEnv, opts: AuthOptions = {}): Promise<string> {
  return (await verifyIdToken(bearerToken(request), env, opts)).uid;
}
