import { useConnectionStatus } from '@/lib/realtime/useRoomConnection';
import { useGameSource } from './source/GameSource';
import { useT } from '@/lib/i18n/context';

export function ConnectionBanner({ eliminated }: { eliminated: boolean }) {
  const { roomId } = useGameSource();
  const status = useConnectionStatus(roomId);
  const t = useT();

  if (status === 'reconnecting') {
    return <div className="rounded-lg bg-destructive/15 px-4 py-2 text-center text-sm font-semibold text-destructive">{t.game.reconnecting}</div>;
  }
  if (eliminated) {
    return <div className="rounded-lg bg-muted px-4 py-2 text-center text-sm font-semibold">{t.game.audienceBanner}</div>;
  }
  return null;
}
