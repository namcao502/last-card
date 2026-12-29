import type { LegalDoc } from './types';

const ISSUES_URL = 'https://github.com/namcao502/last-card/issues';

export const privacy: LegalDoc = {
  title: 'Privacy Policy',
  updated: 'Effective date: 2026-12-10',
  sections: [
    {
      heading: '1. Overview',
      paragraphs: [
        'Last Card is a free multiplayer card game. This policy explains what the app collects and how it is used. We do not show ads, we do not use analytics, and we do not sell your data.',
      ],
    },
    {
      heading: '2. Google Sign-In',
      paragraphs: [
        'You sign in with your Google account. Firebase Authentication stores your account identifier (uid), display name, email address and profile photo.',
        'The app itself only uses your Google display name, as the default nickname you can change before playing.',
      ],
    },
    {
      heading: '3. Game data and deletion',
      paragraphs: [
        'While you play, the app stores the room, seats, hands and game state needed to run the game. All of it is deleted together when the last human player leaves the room, or when nobody has been online in the room for 30 minutes.',
        'Each room also keeps a small record per player (participants) so that a player may rejoin only once after leaving. It is deleted with the room.',
        'To stop abuse, the server counts how many times each account performs game actions per minute. The counters for a room are stored under your account identifier in that room and are deleted with it. The counter for creating rooms is kept in a central directory under your account identifier and is not removed automatically.',
      ],
    },
    {
      heading: '4. Chat',
      paragraphs: [
        'Chat messages are limited to 280 characters. Anyone in the room can read them, and they are deleted with the room.',
      ],
    },
    {
      heading: '5. Chat reports',
      paragraphs: [
        'If you report a message, a copy of it is saved in the room with the reporter, the reported player and the time. It is deleted together with the room. The server also writes the report to its log so the app administrator can review it; players cannot read reports or the log.',
      ],
    },
    {
      heading: '6. Data on your device',
      paragraphs: [
        'Your browser stores your nickname, your sound and music settings and your list of blocked players in local storage (keys: nickname, lc-sound, lc-music, lc-blocked), and your language choice in a cookie.',
        'A service worker caches only the home page so the app can show something when you are offline. Game traffic is never cached.',
      ],
    },
    {
      heading: '7. Third-party services',
      paragraphs: [
        'The app runs on Cloudflare Workers and Durable Objects, which host the site and store the game data described above. Sign-in uses Firebase Authentication (Google) only. Your data is processed by Cloudflare and Google under their own terms and privacy policies.',
      ],
    },
    {
      heading: '8. Contact and deletion requests',
      paragraphs: [
        `To ask a question or request deletion of your data, open an issue at ${ISSUES_URL}. We do not use email for this.`,
      ],
    },
  ],
};

export const terms: LegalDoc = {
  title: 'Terms of Service',
  updated: 'Effective date: 2026-12-10',
  sections: [
    {
      heading: '1. Acceptance',
      paragraphs: ['By signing in or playing Last Card you agree to these terms. If you do not agree, please do not use the app.'],
    },
    {
      heading: '2. Free to play',
      paragraphs: ['Last Card is free. It is provided as is, with no guarantee that it will be available, uninterrupted or error free.'],
    },
    {
      heading: '3. Your account',
      paragraphs: ['You sign in with Google. You are responsible for what happens under your account and for choosing a nickname that is not offensive.'],
    },
    {
      heading: '4. Acceptable use',
      paragraphs: [
        'Do not harass or insult other players, send spam, cheat, or exploit bugs. Do not try to disrupt the service or access data that is not yours.',
        'Players can block others and hosts can mute chat. Abusive accounts may be restricted.',
      ],
    },
    {
      heading: '5. Rooms and game data',
      paragraphs: ['Rooms may be deleted at any time, including while a game is in progress, for example when they are idle or when we maintain the service.'],
    },
    {
      heading: '6. Chat content',
      paragraphs: ['What you write in chat belongs to you. You are responsible for it, and you allow the other players in the room to see it.'],
    },
    {
      heading: '7. No affiliation',
      paragraphs: ['"Last Card" is an independent project. It is not affiliated with, endorsed by or sponsored by any other card game or its publisher.'],
    },
    {
      heading: '8. Changes and contact',
      paragraphs: [
        'We may update these terms. Changes are announced by the effective date at the top of this page.',
        `Questions can be sent through ${ISSUES_URL}.`,
      ],
    },
  ],
};
