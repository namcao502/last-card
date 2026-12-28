import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Check, Pause, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SeasonPicker } from '@/components/season/SeasonPicker';
import { LanguageToggle } from '@/components/LanguageToggle';
import { SoundToggle } from '../SoundToggle';
import { PlayerAvatar } from '../PlayerAvatar';
import { readHidePhoto, writeHidePhoto } from '@/lib/avatar';
import { queueProfileSave } from '@/lib/profile-autosave';
import { useStoredSetting } from '@/lib/hooks/useStoredSetting';
import { useT } from '@/lib/i18n/context';
import { isMusicOn, setMusicOn } from '@/lib/music/player';
import { TABLE_THEME_SWATCH as SWATCH, TABLE_THEMES, type TableTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

// Online-only: keeps Firebase out of the practice bundle.
const LeaveRoomButton = lazy(() => import('../OnlineOnly').then((m) => ({ default: m.LeaveRoomButton })));


/** Who must act now, shown top-left; `mine` highlights it. */
export interface TurnBadgeInfo { id: string; name: string; photoUrl?: string; mine: boolean }

interface CornerControlsProps {
  /** Room code shown top-left; undefined in practice. */
  roomCode?: string;
  /** Practice only: an Exit link back home in the same top-left group. */
  showExit?: boolean;
  /** Null between games or while nobody acts. */
  turn: TurnBadgeInfo | null;
  /** Present only for the online game: renders the leave button. */
  leave?: { roomId: string; canBecomeAudience: boolean };
  /** Present only when the host may pause now. */
  onPause?: () => void;
  pauseBusy: boolean;
  theme: TableTheme;
  onThemeChange: (theme: TableTheme) => void;
}

// Room code / turn: a 44px ivory paper tile with serif text.
const TILE = 'flex h-11 items-center rounded-xl bg-lc-ivory px-3.5 font-serif text-base font-semibold text-lc-ink shadow-[inset_0_0_0_1px_rgba(0,0,0,.14),var(--paper-lift)]';
// Each control is a 44px ivory paper tile with an ink icon.
const PILL = [
  'flex items-center gap-1.5 sm:gap-2',
  '[&_button]:h-11 [&_button]:min-w-11 [&_button]:rounded-xl [&_button]:bg-lc-ivory [&_button]:font-bold [&_button]:text-lc-ink',
  '[&_button]:shadow-[inset_0_0_0_1px_rgba(0,0,0,.14),var(--paper-lift)] [&_button:hover]:bg-lc-ivory [&_button:hover]:brightness-95',
].join(' ');
// Pause / Leave: ivory paper tiles too. Direct children only, so the leave dialog's buttons keep their style.
const TEXT_TILE = [
  'flex items-center gap-1.5 empty:hidden sm:gap-2',
  '[&>button]:h-11 [&>button]:rounded-xl [&>button]:bg-lc-ivory [&>button]:px-3.5 [&>button]:font-serif [&>button]:text-base [&>button]:font-semibold [&>button]:text-lc-ink',
  '[&>button]:border-0 [&>button]:shadow-[inset_0_0_0_1px_rgba(0,0,0,.14),var(--paper-lift)] [&>button:hover]:bg-lc-ivory [&>button:hover]:brightness-95',
].join(' ');
// The popover sits inside PILL: its rows are not tiles. The row in use is tinted here, to outrank the reset.
const SHEET_ROW = '[&_button[aria-pressed=true]]:bg-[var(--frame2)]/35 [&_button]:h-auto [&_button]:min-w-0 [&_button]:rounded-lg [&_button]:bg-transparent [&_button]:shadow-none [&_button:hover]:bg-black/10';

export function CornerControls({ roomCode, showExit = false, turn, leave, onPause, pauseBusy, theme, onThemeChange }: CornerControlsProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hidePhoto = useStoredSetting(readHidePhoto);
  const music = useStoredSetting(isMusicOn);
  // Applied by the server on the next hello (reconnect or reload).
  const toggleHidePhoto = () => { writeHidePhoto(!hidePhoto); queueProfileSave(); };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown); };
  }, [open]);

  return (
    <>
      <div className="absolute left-3 top-3 z-40 flex items-center gap-2">
        {showExit && <Link to="/" className={cn(TILE, 'hover:brightness-95')}>{t.practice.exit}</Link>}
        {/* Phones: just the code, so every control fits in one row above the notices. */}
        {roomCode && (
          <div className={cn(TILE, 'px-2.5 sm:px-3.5')} title={t.game.room(roomCode)}>
            <span className="sm:hidden">{roomCode}</span>
            <span className="hidden sm:inline">{t.game.room(roomCode)}</span>
          </div>
        )}
        {/* Phones already show the turn in the hint pill under the hand. */}
        {turn && (
          <div
            data-testid="turn-badge"
            className={cn(TILE, 'hidden max-w-56 gap-2 pl-1.5 sm:flex', turn.mine && 'bg-lc-yellow')}
          >
            <PlayerAvatar id={turn.id} name={turn.name} photoUrl={turn.photoUrl} className="h-8 w-8 shrink-0 ring-2 ring-lc-ink/20" />
            <span className="truncate">{turn.mine ? t.game.yourTurn : t.game.turnOf(turn.name)}</span>
          </div>
        )}
      </div>
      <div className="absolute right-3 top-3 z-40 flex items-center justify-end gap-1.5 sm:gap-2">
        <div className={TEXT_TILE}>
          {onPause && (
            <Button size="sm" variant="outline" aria-label={t.game.pause} disabled={pauseBusy} onClick={onPause}>
              <Pause aria-hidden className="h-4 w-4 sm:hidden" />
              <span className="hidden sm:inline">{t.game.pause}</span>
            </Button>
          )}
          {leave && (
            <Suspense fallback={null}>
              <LeaveRoomButton roomId={leave.roomId} canBecomeAudience={leave.canBecomeAudience} atTable />
            </Suspense>
          )}
        </div>
        <div className={PILL}>
          <SoundToggle />
          <LanguageToggle />
          <div ref={wrapRef} className="relative">
            <Button
              variant="ghost"
              size="sm"
              aria-label={t.game.settings}
              aria-expanded={open}
              aria-haspopup="true"
              onClick={() => setOpen((v) => !v)}
            >
              <Settings className="h-4 w-4" aria-hidden />
            </Button>
            {open && (
              <div role="group" aria-label={t.game.tableTheme} className={cn('absolute right-0 top-full z-50 mt-2 max-h-[calc(100dvh-4.75rem)] w-60 overflow-y-auto rounded-xl bg-lc-ivory p-2 text-lc-ink', SHEET_ROW)} style={{ backgroundImage: 'var(--paper-grain)', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.14), var(--paper-lift)' }}>
                <div className="px-2 pb-1 text-xs font-bold opacity-70">{t.game.tableTheme}</div>
                {TABLE_THEMES.map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={id === theme}
                    onClick={() => { onThemeChange(id); setOpen(false); queueProfileSave(); }}
                    className="flex w-full items-center gap-2 px-2 py-2 text-left text-sm font-semibold"
                  >
                    <span aria-hidden className="h-5 w-5 rounded-full border-2 border-lc-ivory shadow-[0_0_0_1px_rgba(0,0,0,.2)]" style={{ background: SWATCH[id] }} />
                    {t.game.themes[id]}
                    {id === theme && <Check aria-hidden className="ml-auto h-4 w-4 shrink-0" strokeWidth={3} />}
                  </button>
                ))}
                <SeasonPicker inline />
                <button
                  type="button"
                  role="switch"
                  aria-checked={music}
                  onClick={() => setMusicOn(!music)}
                  className="mt-1 flex w-full items-center gap-2 border-t border-dashed border-black/20 px-2 py-2 text-left text-sm font-semibold"
                >
                  <span aria-hidden className={cn('h-4 w-4 shrink-0 rounded border-2 border-lc-ink', music && 'bg-lc-ink')} />
                  {t.game.music}
                </button>
                {leave && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={hidePhoto}
                    onClick={toggleHidePhoto}
                    className="mt-1 flex w-full items-center gap-2 border-t border-dashed border-black/20 px-2 py-2 text-left text-sm font-semibold"
                  >
                    <span aria-hidden className={cn('h-4 w-4 shrink-0 rounded border-2 border-lc-ink', hidePhoto && 'bg-lc-ink')} />
                    {t.game.useDrawings}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
