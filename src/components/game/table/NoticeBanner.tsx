import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Info, OctagonAlert, X } from 'lucide-react';
import { useT } from '@/lib/i18n/context';
import type { Notice, NoticeTone } from './logic/notice';

export interface ShownNotice extends Notice {
  /** Bumped per notice so a newer one replaces the current card. */
  id: number;
}

const HOLD_MS = 2600;

const TONE_BORDER: Record<NoticeTone, string> = {
  turn: 'var(--frame2)',
  danger: 'var(--color-lc-red)',
  info: 'var(--color-lc-ink)',
};

const TONE_ICON: Record<NoticeTone, ReactNode> = {
  turn: <Bell aria-hidden className="h-5 w-5" />,
  danger: <OctagonAlert aria-hidden className="h-5 w-5" />,
  info: <Info aria-hidden className="h-5 w-5" />,
};

interface NoticeBannerProps {
  notice: ShownNotice | null;
  onDismiss: (id: number) => void;
}

/** Paper banner over the upper felt: drops in, holds, fades; a persistent one waits for its close button. */
export function NoticeBanner({ notice, onDismiss }: NoticeBannerProps) {
  const t = useT();
  const id = notice?.id;
  const persistent = notice?.persistent ?? false;
  useEffect(() => {
    if (id === undefined || persistent) return;
    const timer = setTimeout(() => onDismiss(id), HOLD_MS);
    return () => clearTimeout(timer);
  }, [id, persistent, onDismiss]);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-[53%] z-40 flex justify-center px-3 sm:top-[55%]">
      <AnimatePresence mode="popLayout">
        {notice && (
          <motion.div
            key={notice.id}
            data-testid="notice-banner"
            data-tone={notice.tone}
            role="status"
            aria-live={notice.assertive ? 'assertive' : 'polite'}
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.35 } }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className="pointer-events-auto flex w-full max-w-[420px] items-center gap-2.5 rounded-xl border-[3px] bg-lc-ivory py-1.5 pl-3 pr-2 text-lc-ink"
            style={{
              backgroundImage: 'var(--paper-grain)',
              boxShadow: 'var(--paper-lift)',
              borderColor: TONE_BORDER[notice.tone],
            }}
          >
            <span className="shrink-0" style={{ color: TONE_BORDER[notice.tone] }}>{TONE_ICON[notice.tone]}</span>
            <div className="min-w-0 flex-1">
              <p className="font-serif text-base font-bold leading-tight sm:text-lg">{notice.title}</p>
              <p className="font-sans text-xs leading-snug sm:text-sm">{notice.body}</p>
            </div>
            {notice.persistent && (
              <button
                type="button"
                aria-label={t.game.notice.close}
                onClick={() => onDismiss(notice.id)}
                className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lc-ink"
              >
                <X aria-hidden className="h-4 w-4" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
