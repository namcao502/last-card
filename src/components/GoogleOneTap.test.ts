// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { oneTapClientId } from './GoogleOneTap';

describe('oneTapClientId', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is off without a client id', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    expect(oneTapClientId()).toBeNull();
  });

  it('returns the client id when set', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'client-1');
    vi.stubEnv('VITE_USE_EMULATORS', 'false');
    expect(oneTapClientId()).toBe('client-1');
  });

  it('is off against the local Auth emulator', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'client-1');
    vi.stubEnv('VITE_USE_EMULATORS', 'true');
    expect(window.location.hostname).toBe('localhost');
    expect(oneTapClientId()).toBeNull();
  });
});
