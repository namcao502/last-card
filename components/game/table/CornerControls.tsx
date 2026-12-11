import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LanguageToggle } from '@/components/LanguageToggle';
import { SoundToggle } from '../SoundToggle';
import { useT } from '@/lib/i18n/context';
import { TABLE_THEMES, type TableTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

// Online-only: keeps Firebase out of the practice bundle.
const LeaveRoomButton = lazy(() => import('../OnlineOnly').then((m) => ({ default: m.LeaveRoomButton })));

const SWATCH: Record<TableTheme, string> = {
  sunset: 'linear-gradient(135deg, #e8505b, #f7c548)',
  neon: 'linear-gradient(135deg, #7b2ff7, #00e5ff)',
  tea: 'linear-gradient(135deg, #8c5a3c, #e6b655)',
};

interface CornerControlsProps {
  /** Room code shown top-left; undefined in practice. */
  roomCode?: string;
  /** Present only for the online game: renders the leave button. */
  leave?: { roomId: string; canBecomeAudience: boolean };
  /** Present only when the host may pause now. */
  onPause?: () => void;
  pauseBusy: boolean;
  theme: TableTheme;
  onThemeChange: (theme: TableTheme) => void;
}

const PILL = 'flex items-center gap-1 rounded-xl bg-black/40 p-1 text-white [&_button]:text-white [&_button:hover]:bg-white/15';

export function CornerControls({ roomCode, leave, onPause, pauseBusy, theme, onThemeChange }: CornerControlsProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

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
      {roomCode && (
        <div className="absolute left-3 top-3 z-40 rounded-xl bg-black/40 px-3 py-2 text-sm font-bold text-white">
          {t.game.room(roomCode)}
        </div>
      )}
      <div className="absolute right-3 top-3 z-40 flex flex-wrap items-center justify-end gap-2">
        {onPause && (
          <Button size="sm" variant="outline" disabled={pauseBusy} onClick={onPause}>{t.game.pause}</Button>
        )}
        {leave && (
          <Suspense fallback={null}>
            <LeaveRoomButton roomId={leave.roomId} canBecomeAudience={leave.canBecomeAudience} />
          </Suspense>
        )}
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
              <div role="group" aria-label={t.game.tableTheme} className="absolute right-0 top-full mt-2 w-44 rounded-xl border border-white/15 bg-[rgba(20,14,24,.95)] p-2 text-white shadow-xl">
                <div className="px-2 pb-1 text-xs font-bold opacity-70">{t.game.tableTheme}</div>
                {TABLE_THEMES.map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={id === theme}
                    onClick={() => { onThemeChange(id); setOpen(false); }}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-semibold hover:bg-white/10',
                      id === theme && 'bg-white/15',
                    )}
                  >
                    <span aria-hidden className="h-5 w-5 rounded-full border-2 border-white" style={{ background: SWATCH[id] }} />
                    {t.game.themes[id]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
