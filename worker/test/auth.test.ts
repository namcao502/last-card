import { describe, expect, it } from 'vitest';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from 'jose';
import { HttpError, safePhotoUrl, verifyIdToken } from '../src/auth';
import { emulatorToken, PROJECT_ID } from './helpers';

const emulatorEnv = { FIREBASE_PROJECT_ID: PROJECT_ID, AUTH_EMULATOR: 'true' };
const prodEnv = { FIREBASE_PROJECT_ID: PROJECT_ID, AUTH_EMULATOR: 'false' };

async function statusOf(p: Promise<unknown>): Promise<number> {
  try {
    await p;
    return 200;
  } catch (err) {
    return err instanceof HttpError ? err.status : -1;
  }
}

describe('verifyIdToken (emulator mode)', () => {
  it('accepts a Google token and returns its uid', async () => {
    const user = await verifyIdToken(emulatorToken({ sub: 'alice' }), emulatorEnv);
    expect(user).toEqual({ uid: 'alice', provider: 'google.com', photoUrl: null });
  });
  it('rejects a missing token with 401', async () => {
    expect(await statusOf(verifyIdToken('', emulatorEnv))).toBe(401);
  });
  it('rejects garbage with 401', async () => {
    expect(await statusOf(verifyIdToken('not-a-jwt', emulatorEnv))).toBe(401);
  });
  it('rejects an anonymous account with 403 unless allowed', async () => {
    const token = emulatorToken({ sub: 'anon', provider: 'anonymous' });
    expect(await statusOf(verifyIdToken(token, emulatorEnv))).toBe(403);
    expect((await verifyIdToken(token, emulatorEnv, { allowAnonymous: true })).uid).toBe('anon');
  });
  it('rejects a token for another project with 401', async () => {
    expect(await statusOf(verifyIdToken(emulatorToken({ sub: 'x', aud: 'other' }), emulatorEnv))).toBe(401);
  });
  it('rejects unsigned tokens outside emulator mode', async () => {
    expect(await statusOf(verifyIdToken(emulatorToken({ sub: 'x' }), prodEnv))).toBe(401);
  });
});

describe('safePhotoUrl', () => {
  it('safePhotoUrl_AcceptsGoogleusercontent', () => {
    const url = 'https://lh3.googleusercontent.com/a/x=s96-c';
    expect(safePhotoUrl(url)).toBe(url);
  });
  it('safePhotoUrl_RejectsOtherHostsAndHttp', () => {
    expect(safePhotoUrl('http://lh3.googleusercontent.com/a/x')).toBeNull();
    expect(safePhotoUrl('https://evil.com/x.png')).toBeNull();
    expect(safePhotoUrl('https://googleusercontent.com.evil.com/x')).toBeNull();
    expect(safePhotoUrl(42)).toBeNull();
    expect(safePhotoUrl('not a url')).toBeNull();
    expect(safePhotoUrl(`https://lh3.googleusercontent.com/${'a'.repeat(1100)}`)).toBeNull();
  });
});

describe('verifyIdToken photo', () => {
  it('verifyIdToken_ReturnsPhotoUrl', async () => {
    const picture = 'https://lh3.googleusercontent.com/a/x=s96-c';
    const user = await verifyIdToken(emulatorToken({ sub: 'alice', picture }), emulatorEnv);
    expect(user.photoUrl).toBe(picture);
  });
  it('verifyIdToken_UnsafePicture_PhotoUrlNull', async () => {
    const user = await verifyIdToken(emulatorToken({ sub: 'alice', picture: 'https://evil.com/x.png' }), emulatorEnv);
    expect(user.photoUrl).toBeNull();
  });
});

describe('verifyIdToken (signed RS256, local JWKS)', () => {
  async function keyPair(kid: string): Promise<{ privateKey: CryptoKey; keys: JWTVerifyGetKey }> {
    const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true });
    const jwk = { ...(await exportJWK(publicKey)), kid, alg: 'RS256' };
    return { privateKey, keys: createLocalJWKSet({ keys: [jwk] }) };
  }
  function sign(key: CryptoKey, kid: string, aud = PROJECT_ID): Promise<string> {
    return new SignJWT({ firebase: { sign_in_provider: 'google.com' } })
      .setProtectedHeader({ alg: 'RS256', kid })
      .setIssuer(`https://securetoken.google.com/${aud}`).setAudience(aud).setSubject('bob')
      .setIssuedAt().setExpirationTime('1h').sign(key);
  }

  it('accepts a token signed by a key in the JWKS', async () => {
    const { privateKey, keys } = await keyPair('k1');
    expect((await verifyIdToken(await sign(privateKey, 'k1'), prodEnv, { keys })).uid).toBe('bob');
  });
  it('rejects a wrong audience and a foreign signing key', async () => {
    const { privateKey, keys } = await keyPair('k1');
    const other = await keyPair('k1');
    expect(await statusOf(verifyIdToken(await sign(privateKey, 'k1', 'other'), prodEnv, { keys }))).toBe(401);
    expect(await statusOf(verifyIdToken(await sign(other.privateKey, 'k1'), prodEnv, { keys }))).toBe(401);
  });
});
