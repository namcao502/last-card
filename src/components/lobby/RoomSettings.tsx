import { useState } from 'react';
import { toast } from 'sonner';
import { callUpdateRoomSettings } from '@/lib/realtime/actions';
import { useT } from '@/lib/i18n/context';
import { translateServerError } from '@/lib/server-errors';
import type { RoomMeta } from '@/lib/hooks/useRoom';

interface RoomSettingsProps {
  roomId: string;
  meta: RoomMeta;
  isHost: boolean;
}

type Setting = 'isPublic' | 'lateJoin';

/** Public listing and late join: switches for the host, a read-only line for everyone else. */
export function RoomSettings({ roomId, meta, isHost }: RoomSettingsProps) {
  const t = useT();
  const [busy, setBusy] = useState<Setting | null>(null);
  const toggle = async (key: Setting) => {
    setBusy(key);
    try { await callUpdateRoomSettings({ roomId, [key]: !meta[key] }); }
    catch (e) { toast.error(translateServerError(e, t) || t.errors.generic); }
    finally { setBusy(null); }
  };
  const rows: { key: Setting; label: string; hint: string }[] = [
    { key: 'isPublic', label: t.lobby.settingPublic, hint: t.lobby.settingPublicHint },
    { key: 'lateJoin', label: t.lobby.settingLateJoin, hint: t.lobby.settingLateJoinHint },
  ];
  return (
    <div className="rounded-xl border bg-card p-4" data-testid="room-settings">
      <h2 className="mb-2 font-bold">{t.lobby.settingsTitle}</h2>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.key} className="flex items-start gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={meta[r.key]}
              aria-label={r.label}
              disabled={!isHost || busy !== null}
              onClick={() => { void toggle(r.key); }}
              className={`mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors disabled:opacity-60 ${meta[r.key] ? 'bg-lc-yellow' : 'bg-muted'}`}
            >
              <span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${meta[r.key] ? 'translate-x-5' : ''}`} />
            </button>
            <span>
              <span className="block text-sm font-semibold">{r.label}</span>
              <span className="block text-xs text-muted-foreground">{r.hint}</span>
            </span>
          </li>
        ))}
      </ul>
      {!isHost && <p className="mt-2 text-xs text-muted-foreground">{t.lobby.settingsHostOnly}</p>}
    </div>
  );
}
