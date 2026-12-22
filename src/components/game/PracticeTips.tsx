import { useState } from 'react';
import { useT } from '@/lib/i18n/context';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';

export const PRACTICE_TIPS_KEY = 'lc-practice-tips';

function tipsDone(): boolean {
  try { return localStorage.getItem(PRACTICE_TIPS_KEY) === '1'; } catch { return false; }
}

/**
 * Three short tips over the first practice table; finishing or skipping them hides them for good.
 * A plain region, not a dialog: it must not trap focus or be mistaken for the card / colour dialogs.
 */
export function PracticeTips() {
  const t = useT();
  const touch = useMediaQuery('(pointer: coarse)');
  const [step, setStep] = useState<number | null>(() => (tipsDone() ? null : 0));
  if (step === null) return null;

  const tips = [t.tips.play, touch ? t.tips.inspectTouch : t.tips.inspectMouse, t.tips.stack];
  const close = () => {
    try { localStorage.setItem(PRACTICE_TIPS_KEY, '1'); } catch { /* storage blocked: shows again next time */ }
    setStep(null);
  };
  const last = step === tips.length - 1;

  return (
    <div
      role="region"
      aria-label={t.tips.title}
      data-testid="practice-tips"
      className="fixed left-1/2 top-16 z-50 w-[min(360px,92vw)] -translate-x-1/2 rounded-2xl bg-lc-ivory p-4 text-lc-ink shadow-[inset_0_0_0_1px_rgba(0,0,0,.14),var(--paper-lift)]"
      style={{ backgroundImage: 'var(--paper-grain)' }}
    >
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-lc-ink/60">{t.tips.title} · {step + 1}/{tips.length}</p>
      <p className="mt-1.5 text-sm leading-relaxed">{tips[step]}</p>
      <div className="mt-3 flex items-center justify-end gap-2">
        {!last && <button type="button" onClick={close} className="rounded-lg px-3 py-2 text-sm font-semibold text-lc-ink/70 hover:bg-black/5">{t.tips.skip}</button>}
        <button
          type="button"
          onClick={() => (last ? close() : setStep(step + 1))}
          className="rounded-lg bg-lc-ink px-4 py-2 text-sm font-bold text-lc-ivory hover:brightness-110"
        >
          {last ? t.tips.done : t.tips.next}
        </button>
      </div>
    </div>
  );
}
