import { useState } from 'react';
import { useNavigate } from 'react-router';
import { LogOut } from 'lucide-react';
import { callLeaveRoom, callBecomeAudience } from '@/lib/realtime/actions';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { panelCancelButton } from '@/components/game/table/buttons';
import { Overlay, Picker } from '@/components/game/table/primitives';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';

interface LeaveRoomButtonProps {
  roomId: string;
  canBecomeAudience?: boolean;
  /** At the game table: the table's paper dialog, and only an icon on phones. */
  atTable?: boolean;
}

/** Leave control with a confirm dialog: leave the room, or stay as a spectator. */
export function LeaveRoomButton({ roomId, canBecomeAudience = true, atTable = false }: LeaveRoomButtonProps) {
  const navigate = useNavigate();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const close = () => { if (!busy) setOpen(false); };

  const leave = async () => {
    setBusy(true);
    try { await callLeaveRoom({ roomId }); navigate('/'); }
    catch { setBusy(false); }
  };
  const audience = async () => {
    setBusy(true);
    try { await callBecomeAudience({ roomId }); setOpen(false); }
    finally { setBusy(false); }
  };

  if (atTable) {
    return (
      <>
        <Button variant="outline" size="sm" aria-label={t.leave.button} onClick={() => setOpen(true)}>
          <LogOut aria-hidden className="h-4 w-4 sm:hidden" />
          <span className="hidden sm:inline">{t.leave.button}</span>
        </Button>
        {open && (
          <Overlay onClose={close} label={t.leave.title}>
            <Picker narrow title={t.leave.title} subtitle={t.leave.note}>
              <button type="button" disabled={busy} onClick={leave} className={cn(panelCancelButton, 'border-lc-red bg-lc-red text-white')}>{t.leave.leaveRoom}</button>
              {canBecomeAudience && (
                <button type="button" disabled={busy} onClick={audience} className={panelCancelButton}>{t.leave.becomeAudience}</button>
              )}
              <button type="button" disabled={busy} onClick={close} className="min-h-11 font-semibold text-lc-ink/75 hover:text-lc-ink">{t.common.cancel}</button>
            </Picker>
          </Overlay>
        )}
      </>
    );
  }
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>{t.leave.button}</Button>
      {open && (
        <ConfirmDialog title={t.leave.title} note={t.leave.note} busy={busy} onClose={close}>
          <Button size="lg" disabled={busy} onClick={leave} className="bg-lc-red text-white hover:bg-lc-red/90">{t.leave.leaveRoom}</Button>
          {canBecomeAudience && (
            <Button size="lg" disabled={busy} variant="outline" onClick={audience}>{t.leave.becomeAudience}</Button>
          )}
          <Button size="lg" disabled={busy} variant="ghost" onClick={close}>{t.common.cancel}</Button>
        </ConfirmDialog>
      )}
    </>
  );
}
