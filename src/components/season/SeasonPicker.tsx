import { useEffect, useRef, useState } from 'react';
import { Check, Leaf } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/context';
import { SEASONS } from '@/lib/season/season';
import { useSeason, type SeasonSetting } from '@/lib/season/setting';
import { cn } from '@/lib/utils';

const OPTIONS: readonly SeasonSetting[] = ['off', 'auto', ...SEASONS];

function SeasonList({ inline, onPick }: { inline: boolean; onPick?: () => void }) {
  const t = useT();
  const { setting, setSetting } = useSeason();
  const label = (s: SeasonSetting) => (s === 'off' ? t.season.off : s === 'auto' ? t.season.auto : t.season.names[s]);
  return (
    <div role="group" aria-label={t.season.title} className={cn('grid gap-0.5', inline ? 'grid-cols-2' : 'w-44 grid-cols-1')}>
      {OPTIONS.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={s === setting}
          onClick={() => { setSetting(s); onPick?.(); }}
          className={cn(
            'flex items-center gap-1 rounded-lg px-2 py-1.5 text-left text-sm font-semibold hover:bg-foreground/10',
            s === setting && 'bg-foreground/10',
          )}
        >
          <span className="min-w-0 flex-1">{label(s)}</span>
          {s === setting && <Check aria-hidden className="h-4 w-4 shrink-0" strokeWidth={3} />}
        </button>
      ))}
    </div>
  );
}

/** Season choice: a leaf button that opens a popover, or (`inline`) the bare list for embedding in another popover. */
export function SeasonPicker({ inline = false }: { inline?: boolean }) {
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

  if (inline) {
    return (
      <div className="mt-1 border-t border-dashed border-black/20 pt-1">
        <div className="px-2 pb-1 text-xs font-bold opacity-70">{t.season.title}</div>
        <SeasonList inline />
      </div>
    );
  }
  return (
    <div ref={wrapRef} className="relative">
      <Button variant="ghost" size="sm" aria-label={t.season.title} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}>
        <Leaf className="h-4 w-4" aria-hidden />
      </Button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 rounded-xl border border-border bg-card p-2 text-card-foreground shadow-lg">
          <SeasonList inline={false} onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
