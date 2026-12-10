import { describe, expect, it } from 'vitest';
import { isOnlineEnabled } from './online';

describe('isOnlineEnabled', () => {
  it('defaults to enabled when unset', () => {
    expect(isOnlineEnabled(undefined)).toBe(true);
  });
  it('is enabled for "true"', () => {
    expect(isOnlineEnabled('true')).toBe(true);
  });
  it('is disabled only for "false"', () => {
    expect(isOnlineEnabled('false')).toBe(false);
  });
});
