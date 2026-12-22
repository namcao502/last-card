import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/context';
import { queueProfileSave } from '@/lib/profile-autosave';
import { TABLE_THEME_SWATCH, TABLE_THEMES, useTableTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** Header appearance picker: the table themes, which also set the site's colours (Night is dark). */
export function SiteThemePicker() {
  const t = useT();
  const [theme, setTheme] = useTableTheme();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e: PointerEvent) => { if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown); };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <Button variant="ghost" size="sm" aria-label={t.game.tableTheme} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}>
        <span aria-hidden className="h-4 w-4 rounded-full ring-1 ring-border" style={{ background: TABLE_THEME_SWATCH[theme] }} />
      </Button>
      {open && (
        <div role="group" aria-label={t.game.tableTheme} className="absolute right-0 top-full z-50 mt-2 w-44 rounded-xl border border-border bg-card p-2 text-card-foreground shadow-lg">
          {TABLE_THEMES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === theme}
              onClick={() => { setTheme(id); setOpen(false); queueProfileSave(); }}
              className={cn('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-semibold hover:bg-muted', id === theme && 'bg-muted')}
            >
              <span aria-hidden className="h-5 w-5 rounded-full" style={{ background: TABLE_THEME_SWATCH[id] }} />
              {t.game.themes[id]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
