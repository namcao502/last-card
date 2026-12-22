import { useEffect, useSyncExternalStore } from 'react';
import { enterRoomTab, otherTabsInRoom, subscribeRoomTabs } from '@/lib/room-tabs';
import { useT } from '@/lib/i18n/context';

/** Registers this tab for the room and, when another tab shows it too, says so (sounds play in one tab only). */
export function OtherTabNotice({ roomId }: { roomId: string }) {
  const t = useT();
  useEffect(() => enterRoomTab(roomId), [roomId]);
  const others = useSyncExternalStore(subscribeRoomTabs, otherTabsInRoom, () => 0);
  if (others === 0) return null;
  return (
    <div role="status" data-testid="other-tab-notice" className="fixed bottom-20 left-1/2 z-[60] w-[min(420px,92vw)] -translate-x-1/2 rounded-xl bg-lc-ink/90 px-4 py-2 text-center text-sm font-semibold text-lc-ivory shadow-lg">
      {t.lobby.otherTab}
    </div>
  );
}
