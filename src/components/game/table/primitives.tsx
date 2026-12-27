import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface OverlayProps {
  children: React.ReactNode;
  onClose: () => void;
  /** Accessible name of the dialog. */
  label: string;
  /** Changes when the content switches to another step, so focus moves to its first control. */
  step?: string;
  /** Replaces the default dark centred backdrop classes (e.g. a light dim for the colour diamond). */
  backdropClass?: string;
  /** Class and style for the dialog box itself (the colour diamond positions it over the tray). */
  boxClass?: string;
  boxStyle?: React.CSSProperties;
}

/** Modal dialog: focuses its first control, traps Tab, closes on Escape and hands focus back on close. */
export function Overlay({ children, onClose, label, step, backdropClass, boxClass, boxStyle }: OverlayProps) {
  const box = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  // Remember the opener and restore focus to it on close.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => { if (opener?.isConnected) opener.focus(); };
  }, []);

  useEffect(() => {
    box.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onCloseRef.current(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const items = Array.from(box.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) { e.preventDefault(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!box.current.contains(active)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    // Any click outside the box closes it, right-click too (card details open on right-click).
    <div
      className={`fixed inset-0 z-50 ${backdropClass ?? 'flex items-center justify-center bg-black/60 p-4'}`}
      onClick={onClose}
      onContextMenu={(e) => { e.preventDefault(); onClose(); }}
    >
      <div ref={box} role="dialog" aria-modal="true" aria-label={label} className={boxClass} style={boxStyle} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

interface PickerProps {
  title: string;
  /** One line under the title (what the card does, how many cards). */
  subtitle?: string;
  /** Shown left of the title: the card being played, or the player being looked at. */
  icon?: React.ReactNode;
  /** Room for a long hand on big screens. */
  wide?: boolean;
  /** A short message or question rather than a choice of cards. */
  narrow?: boolean;
  /** Stays in view under the scrolling content. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/** Paper panel for every in-game dialog (target, gift, minus, Eye peek, card details, pause, leave). Only the content scrolls, inside the rounded frame. */
export function Picker({ title, subtitle, icon, wide = false, narrow = false, footer, children }: PickerProps) {
  return (
    <div
      className={cn('flex max-h-[88dvh] flex-col overflow-hidden rounded-2xl border-[3px] border-[var(--frame2)] bg-lc-ivory text-lc-ink shadow-[var(--paper-lift)]', wide ? 'w-[min(92vw,900px)]' : narrow ? 'w-[min(92vw,380px)]' : 'w-[min(92vw,560px)]')}
      style={{ backgroundImage: 'var(--paper-grain)' }}
    >
      <div className="flex shrink-0 items-center gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
        {icon && <div className="shrink-0">{icon}</div>}
        <div className="min-w-0">
          <h3 className="font-serif text-xl font-black leading-tight sm:text-2xl">{title}</h3>
          {subtitle && <p className="mt-0.5 text-sm text-lc-ink/70">{subtitle}</p>}
        </div>
      </div>
      {/* Stack children vertically so any action (choose player / discard) sits BELOW the cards. */}
      <div className="paper-scroll flex min-h-0 flex-col gap-3 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
      {footer && <div className="shrink-0 border-t border-lc-ink/10 px-4 py-3 sm:px-5">{footer}</div>}
    </div>
  );
}
