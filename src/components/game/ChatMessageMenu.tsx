import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { useT } from '@/lib/i18n/context';

interface ChatMessageMenuProps {
  onBlock: () => void;
  onReport: () => void;
  /** Host only: omit for everyone else. */
  onToggleMute?: () => void;
  isMuted: boolean;
}

/** Small per-message dropdown. Renders inline (no popover) so the scrolling list cannot clip it. */
export function ChatMessageMenu({ onBlock, onReport, onToggleMute, isMuted }: ChatMessageMenuProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pick = (action: () => void) => () => { setOpen(false); action(); };
  const itemClass = 'block w-full rounded px-2 py-1 text-left text-xs hover:bg-muted';

  return (
    <span ref={rootRef} className="relative inline-block align-middle">
      <button
        type="button"
        className="rounded p-0.5 text-muted-foreground hover:bg-muted"
        aria-label={t.chat.menu}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal className="h-3.5 w-3.5" aria-hidden />
      </button>
      {open && (
        <span role="menu" className="mt-1 flex w-max flex-col rounded-md border bg-popover p-1 shadow-sm">
          <button type="button" role="menuitem" className={itemClass} onClick={pick(onBlock)}>{t.chat.block}</button>
          <button type="button" role="menuitem" className={itemClass} onClick={pick(onReport)}>{t.chat.report}</button>
          {onToggleMute && (
            <button type="button" role="menuitem" className={itemClass} onClick={pick(onToggleMute)}>
              {isMuted ? t.chat.unmuteChat : t.chat.muteChat}
            </button>
          )}
        </span>
      )}
    </span>
  );
}
