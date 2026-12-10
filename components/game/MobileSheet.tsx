import { useEffect, useState, type ComponentProps } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MessageSquare } from 'lucide-react';
import { useT } from '@/lib/i18n/context';
import { SidePanel } from './SidePanel';

type MobileSheetProps = Omit<ComponentProps<typeof SidePanel>, 'visible' | 'onUnreadChange' | 'className'>;

/** Below lg: floating chat button + bottom sheet holding the SidePanel. The panel stays mounted
 *  while closed so the chat listener keeps running and the unread badge stays live. */
export function MobileSheet(props: MobileSheetProps) {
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
    <div className="contents">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.game.openChat}
        className="fixed bottom-4 right-4 z-40 flex lg:hidden h-12 w-12 items-center justify-center rounded-full bg-lc-yellow text-lc-ink shadow-lg active:scale-95"
      >
        <MessageSquare className="h-6 w-6" aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-lc-red px-1 text-[11px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            key="backdrop"
            className="fixed inset-0 z-40 bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>

      <motion.div
        role="dialog"
        aria-label={t.game.tabChat}
        aria-hidden={!open}
        inert={!open}
        className="fixed inset-x-0 bottom-0 z-50 h-[70vh] rounded-t-2xl bg-background p-2 shadow-2xl"
        initial={false}
        animate={{ y: open ? 0 : '100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
      >
        <SidePanel {...props} visible={open} onUnreadChange={setUnread} className="h-full" defaultTab="chat" />
      </motion.div>
    </div>
  );
}
