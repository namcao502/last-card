// Tabs of this browser that have the same room open find each other over a BroadcastChannel, so the game
// can say so and only the tab the player used last plays sounds (two tabs would play every cue twice).

type TabMessage =
  | { type: 'hello' | 'here' | 'active'; tabId: string; roomId: string }
  | { type: 'bye'; tabId: string };

const CHANNEL = 'lc-room-tabs';
const tabId = Math.random().toString(36).slice(2);
let channel: BroadcastChannel | null = null;
let myRoom: string | null = null;
const others = new Map<string, string>(); // tabId -> roomId
const listeners = new Set<() => void>();
let soundHere = true;

const notify = (): void => { for (const l of listeners) l(); };
const post = (msg: TabMessage): void => { channel?.postMessage(msg); };

function onMessage(msg: TabMessage): void {
  if (msg.tabId === tabId) return;
  if (msg.type === 'bye') {
    others.delete(msg.tabId);
  } else {
    others.set(msg.tabId, msg.roomId);
    if (msg.type === 'hello' && msg.roomId === myRoom) post({ type: 'here', tabId, roomId: myRoom });
    // Another tab of this room was just used: it takes the sound over.
    if (msg.type === 'active' && msg.roomId === myRoom) soundHere = false;
  }
  notify();
}

function claimActive(): void {
  if (!myRoom) return;
  soundHere = true;
  post({ type: 'active', tabId, roomId: myRoom });
  notify(); // the music resumes here
}

const onVisible = (): void => { if (document.visibilityState === 'visible') claimActive(); };

/** Announce that this tab shows `roomId`; returns the cleanup for when it leaves. */
export function enterRoomTab(roomId: string, createChannel: () => BroadcastChannel | null = defaultChannel): () => void {
  channel = createChannel();
  if (!channel) return () => {};
  myRoom = roomId;
  channel.onmessage = (e: MessageEvent<TabMessage>) => onMessage(e.data);
  post({ type: 'hello', tabId, roomId });
  claimActive(); // the tab just opened is the one being looked at
  // Closing or reloading a tab runs no React cleanup, so say goodbye on pagehide too; a tab restored from the
  // back/forward cache says hello again.
  const onHide = (): void => post({ type: 'bye', tabId });
  const onShow = (e: PageTransitionEvent): void => { if (e.persisted) post({ type: 'hello', tabId, roomId }); };
  window.addEventListener('focus', claimActive);
  window.addEventListener('pagehide', onHide);
  window.addEventListener('pageshow', onShow);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    post({ type: 'bye', tabId });
    window.removeEventListener('pagehide', onHide);
    window.removeEventListener('pageshow', onShow);
    window.removeEventListener('focus', claimActive);
    document.removeEventListener('visibilitychange', onVisible);
    channel?.close();
    channel = null;
    myRoom = null;
    others.clear();
    soundHere = true;
    notify();
  };
}

function defaultChannel(): BroadcastChannel | null {
  return typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL) : null;
}

/** How many other tabs of this browser show the same room. */
export function otherTabsInRoom(): number {
  let n = 0;
  for (const room of others.values()) if (room === myRoom) n += 1;
  return n;
}

/** False while another tab of the same room was used more recently. */
export function soundAllowedHere(): boolean {
  return soundHere;
}

export function subscribeRoomTabs(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
