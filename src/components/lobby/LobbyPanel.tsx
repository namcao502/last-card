import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth-context';
import { callAddBot, callRemoveBot, callStartGame, callDeleteRoom } from '@/lib/realtime/actions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { LeaveRoomButton } from './LeaveRoomButton';
import { RoomSettings } from './RoomSettings';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { PlayerBadge } from '@/components/achievements/PlayerBadge';
import { useT } from '@/lib/i18n/context';
import { translateServerError } from '@/lib/server-errors';
import { shareInvite } from '@/lib/share';
import type { RoomMeta, SeatRow } from '@/lib/hooks/useRoom';

/** The waiting-room UI, rendered inside the lobby popup on the home page. Presentational:
 *  the room subscription (meta/seats/presence) lives in the LobbyDialog wrapper. */
export function LobbyPanel({ roomId, meta, seats }: { roomId: string; meta: RoomMeta; seats: SeatRow[] }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const deleteRoom = async () => {
    setBusy(true);
    try { await callDeleteRoom({ roomId }); navigate('/'); }
    catch (e) { toast.error(translateServerError(e, t) || t.errors.generic); setBusy(false); }
  };

  const removeBot = async (botId: string) => {
    setBusy(true);
    try { await callRemoveBot({ roomId, botId }); }
    catch (e) { toast.error(translateServerError(e, t) || t.errors.generic); }
    finally { setBusy(false); }
  };

  const invite = async () => {
    const outcome = await shareInvite({ url: `${location.origin}/?room=${roomId}`, title: 'Last Card', text: t.lobby.inviteText(meta.code) });
    if (outcome === 'copied') toast.success(t.lobby.linkCopied);
    else if (outcome === 'failed') toast.error(t.lobby.copyFailed);
  };

  const isHost = user?.uid === meta.hostId;
  const players = seats.filter((s) => !s.isAudience);
  const spectators = seats.filter((s) => s.isAudience);
  const iAmAudience = seats.find((s) => s.id === user?.uid)?.isAudience === true;
  const canStart = players.length >= 2;
  const full = players.length >= meta.maxPlayers;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-dashed bg-card p-4">
        <div>
          <p className="text-xs uppercase text-muted-foreground">{t.lobby.roomCode}</p>
          <p className="text-2xl font-black tracking-[0.3em] text-lc-yellow">{meta.code}</p>
          {meta.config.colors === 5 && <p className="text-xs font-semibold text-muted-foreground">{t.deck.fiveColors}</p>}
          {meta.config.timeLimitMin > 0 && <p className="text-xs font-semibold text-muted-foreground">{t.deck.timeLimit(meta.config.timeLimitMin)}</p>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => { void invite(); }}>
            {t.lobby.copyLink}
          </Button>
          <LeaveRoomButton roomId={roomId} canBecomeAudience={!iAmAudience} />
        </div>
      </div>

      <RoomSettings roomId={roomId} meta={meta} isHost={isHost} />

      <div className="rounded-xl border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">{t.lobby.players}</h2>
          <span className="text-sm text-muted-foreground">{players.length} / {meta.maxPlayers}</span>
        </div>
        <ul className="space-y-2">
          {players.map((s) => (
            <li key={s.id} className="flex items-center gap-3 rounded-lg border bg-background px-3 py-2">
              <PlayerAvatar id={s.id} name={s.name} photoUrl={s.photoUrl} className="h-8 w-8 shrink-0 ring-1 ring-border" />
              <span className="font-medium">{s.name}</span>
              {s.badge && <PlayerBadge id={s.badge} />}
              {s.id === meta.hostId && <Badge variant="secondary">{t.lobby.host}</Badge>}
              {s.isBot && <Badge variant="outline">🤖 {t.lobby.bot}</Badge>}
              {isHost && s.isBot && (
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => removeBot(s.id)} className="ml-auto text-lc-red hover:bg-lc-red/10">
                  {t.lobby.removeBot}
                </Button>
              )}
            </li>
          ))}
        </ul>

        {spectators.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-2 text-sm font-bold text-muted-foreground">{t.lobby.spectators} ({spectators.length})</h3>
            <ul className="flex flex-wrap gap-2">
              {spectators.map((s) => (
                <li key={s.id} className="rounded-full border bg-background px-3 py-1 text-xs">{s.name}</li>
              ))}
            </ul>
          </div>
        )}

        {isHost && !iAmAudience && (
          <div className="mt-4 flex gap-2">
            <Button size="lg" variant="outline" disabled={busy || full} onClick={async () => { setBusy(true); try { await callAddBot({ roomId }); } finally { setBusy(false); } }}>
              {t.lobby.addBot}
            </Button>
            <Button
              size="lg"
              className="flex-1 bg-lc-yellow text-lc-ink hover:bg-lc-yellow/90"
              disabled={busy || !canStart}
              title={canStart ? undefined : t.lobby.needTwo}
              onClick={async () => { setBusy(true); try { await callStartGame({ roomId }); } finally { setBusy(false); } }}
            >
              {t.lobby.startGame}
            </Button>
          </div>
        )}
        {isHost && (
          <Button
            size="lg"
            variant="outline"
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
            className="mt-3 w-full border-lc-red/40 text-lc-red hover:bg-lc-red/10"
          >
            {t.lobby.deleteRoom}
          </Button>
        )}
        {!isHost && !iAmAudience && <p className="mt-4 text-sm text-muted-foreground">{t.lobby.waitingForHost}</p>}
        {iAmAudience && <p className="mt-4 text-sm font-semibold text-muted-foreground">{t.lobby.spectating}</p>}
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onClick={() => !busy && setConfirmDelete(false)}>
          <div className="w-full max-w-sm rounded-2xl border bg-card p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold">{t.lobby.deleteConfirmTitle}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t.lobby.deleteConfirmNote}</p>
            <div className="mt-5 flex flex-col gap-2">
              <Button size="lg" disabled={busy} onClick={deleteRoom} className="bg-lc-red text-white hover:bg-lc-red/90">{t.lobby.deleteRoom}</Button>
              <Button size="lg" disabled={busy} variant="ghost" onClick={() => setConfirmDelete(false)}>{t.common.cancel}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
