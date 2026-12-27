import { useEffect, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { useConnectionStatus } from '@/lib/realtime/useRoomConnection';
import { useGameSource } from './source/GameSource';
import { useT } from '@/lib/i18n/context';

/** Shown while my own connection is down. */
export function ConnectionBanner() {
  const { roomId } = useGameSource();
  const status = useConnectionStatus(roomId);
  return status === 'reconnecting' ? <Reconnecting /> : null;
}

/** Mounted for one outage, so the count starts from zero each time. */
function Reconnecting() {
  const t = useT();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div role="status" data-testid="reconnecting" className="mx-auto flex w-fit items-center gap-2 rounded-full border-2 border-lc-red bg-lc-ivory px-4 py-1.5 text-sm font-bold text-[#8c1f26] shadow-[var(--paper-lift)]">
      <LoaderCircle aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />
      {t.game.reconnecting}
      {/* Ticks every second: screen readers get the sentence once, not the count. */}
      <span aria-hidden className="tabular-nums">{t.game.seconds(seconds)}</span>
    </div>
  );
}
