import { describe, expect, it } from 'vitest';
import { authProxyTarget } from '../src/auth-proxy';

describe('authProxyTarget', () => {
  it('maps the Firebase auth helper paths to the project firebaseapp.com host', () => {
    expect(authProxyTarget('https://lastcard.example/__/auth/handler?apiKey=k&x=1', 'proj'))
      .toBe('https://proj.firebaseapp.com/__/auth/handler?apiKey=k&x=1');
    expect(authProxyTarget('https://lastcard.example/__/auth/iframe.js', 'proj'))
      .toBe('https://proj.firebaseapp.com/__/auth/iframe.js');
    expect(authProxyTarget('https://lastcard.example/__/firebase/init.json', 'proj'))
      .toBe('https://proj.firebaseapp.com/__/firebase/init.json');
  });

  it('ignores every other path', () => {
    expect(authProxyTarget('https://lastcard.example/', 'proj')).toBeNull();
    expect(authProxyTarget('https://lastcard.example/api/rooms', 'proj')).toBeNull();
    expect(authProxyTarget('https://lastcard.example/__/other', 'proj')).toBeNull();
    expect(authProxyTarget('https://lastcard.example/__/authx', 'proj')).toBeNull();
  });
});
