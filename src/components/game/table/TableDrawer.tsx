import { useEffect, useState, type ReactNode } from 'react';
import { MessageSquare } from 'lucide-react';
import { useT } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';

interface TableDrawerProps {
  /** Receives the open flag and a setter for the unread badge (online chat only). */
  children: (open: boolean, setUnread: (n: number) => void) => ReactNode;
  showBadge: boolean;
  /** Wide screen: the panel is a fixed right column of the page instead of a drawer behind a button. */
  docked?: boolean;
}

/** Bottom-right chat button + right-side drawer, or a docked column on wide screens. Children stay mounted while closed. */
export function TableDrawer({ children, showBadge, docked = false }: TableDrawerProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  // Leaving docked mode starts closed, so the drawer does not pop over the table.
  const [wasDocked, setWasDocked] = useState(docked);
  if (wasDocked !== docked) { setWasDocked(docked); setOpen(false); }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (docked) {
    return (
      <aside
        aria-label={t.game.tabChat}
        data-testid="side-dock"
        style={{ backgroundImage: 'var(--paper-grain)' }}
        className="relative z-[45] h-full w-[340px] shrink-0 bg-lc-ivory p-2 text-lc-ink shadow-[-1px_0_0_rgba(0,0,0,.12),-24px_0_40px_-20px_rgba(50,30,20,.45)]"
      >
        {children(true, setUnread)}
      </aside>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.game.openChat}
        className="absolute bottom-3 right-3 z-40 flex h-11 w-11 items-center justify-center rounded-xl bg-lc-ivory text-lc-ink shadow-[inset_0_0_0_1px_rgba(0,0,0,.14),var(--paper-lift)] active:scale-95"
      >
        <MessageSquare className="h-5 w-5" aria-hidden />
        {showBadge && unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-lc-red px-1 text-[11px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && <div className="fixed inset-0 z-[44] bg-black/50" onClick={() => setOpen(false)} />}

      <aside
        role="dialog"
        aria-label={t.game.tabChat}
        aria-hidden={!open}
        style={{ backgroundImage: 'var(--paper-grain)' }}
        inert={!open}
        className={cn(
          'fixed bottom-0 right-0 top-0 z-[45] w-[min(360px,92vw)] bg-lc-ivory p-2 text-lc-ink transition-transform duration-300 motion-reduce:transition-none',
          // No shadow while closed: it would show along the screen's edge.
          open ? 'translate-x-0 shadow-[-1px_0_0_rgba(0,0,0,.12),-24px_0_40px_-20px_rgba(50,30,20,.45)]' : 'translate-x-full',
        )}
      >
        {children(open, setUnread)}
      </aside>
    </>
  );
}
