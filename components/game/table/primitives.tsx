import { useEffect, useRef } from 'react';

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
    <div className={`fixed inset-0 z-50 ${backdropClass ?? 'flex items-center justify-center bg-black/60 p-4'}`} onClick={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={label} className={boxClass} style={boxStyle} onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

export function Picker({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <h3 className="mb-4 text-xl font-bold sm:text-2xl">{title}</h3>
      {/* Stack children vertically so any action (choose player / discard) sits BELOW the cards,
          not in line with them. Card collections wrap within their own row (see callers). */}
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}
