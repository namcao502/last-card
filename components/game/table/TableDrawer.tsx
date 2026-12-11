import { useEffect, useState, type ReactNode } from 'react';
import { MessageSquare } from 'lucide-react';
import { useT } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';

interface TableDrawerProps {
  /** Receives the open flag and a setter for the unread badge (online chat only). */
  children: (open: boolean, setUnread: (n: number) => void) => ReactNode;
  showBadge: boolean;
}

/** Bottom-right chat button + right-side drawer on every screen size. Children stay mounted while closed. */
export function TableDrawer({ children, showBadge }: TableDrawerProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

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
          'fixed bottom-0 right-0 top-0 z-[45] w-[min(360px,92vw)] bg-lc-ivory p-2 text-lc-ink shadow-[-1px_0_0_rgba(0,0,0,.12),-24px_0_40px_-20px_rgba(50,30,20,.45)] transition-transform duration-300 motion-reduce:transition-none',
          open ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        {children(open, setUnread)}
      </aside>
    </>
  );
}
