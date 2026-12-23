// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetOneTapForTests, startOneTap } from './one-tap';

interface InitConfig { client_id: string; callback: (r: { credential: string }) => void }

describe('startOneTap', () => {
  const initialize = vi.fn<(c: InitConfig) => void>();
  const prompt = vi.fn();
  const cancel = vi.fn();

  beforeEach(() => {
    resetOneTapForTests();
    // Simulate the GIS script loading: define google.accounts.id, then fire onload.
    vi.spyOn(document.head, 'append').mockImplementation((node) => {
      (window as { google?: unknown }).google = { accounts: { id: { initialize, prompt, cancel } } };
      queueMicrotask(() => (node as HTMLScriptElement).onload?.(new Event('load')));
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    initialize.mockReset(); prompt.mockReset(); cancel.mockReset();
    delete (window as { google?: unknown }).google;
  });

  const flush = () => new Promise((r) => setTimeout(r, 0));

  it('prompts with the client id and hands the ID token over', async () => {
    const onIdToken = vi.fn();
    startOneTap('client-1', onIdToken);
    await flush();
    expect(initialize.mock.calls[0][0].client_id).toBe('client-1');
    expect(prompt).toHaveBeenCalledOnce();
    initialize.mock.calls[0][0].callback({ credential: 'id-token' });
    expect(onIdToken).toHaveBeenCalledWith('id-token');
  });

  it('closes the prompt when stopped', async () => {
    const stop = startOneTap('client-1', vi.fn());
    await flush();
    stop();
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('does not prompt when stopped before the script loaded', async () => {
    const stop = startOneTap('client-1', vi.fn());
    stop();
    await flush();
    expect(prompt).not.toHaveBeenCalled();
  });
});
