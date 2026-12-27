import type { TableTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { ThemeScenery } from './ThemeScenery';

const CLOUDS: readonly { w: number; top: string; left: string }[] = [
  { w: 120, top: '14%', left: '8%' },
  { w: 80, top: '24%', left: '78%' },
  { w: 150, top: '8%', left: '40%' },
];

const HILL_SHADOW = 'drop-shadow(0 -2px 0 rgba(255,255,255,.35)) drop-shadow(0 6px 8px rgba(50,30,20,.18))';

interface SceneBackdropProps {
  theme: TableTheme;
  /** Styles the sky layer (sun, birds, clouds...), e.g. to clip it away from a page's text. */
  skyClassName?: string;
}

/** Paper hills, clouds and sky decoration of a table theme. The parent sets `data-table-theme` and paints the sky. */
export function SceneBackdrop({ theme, skyClassName }: SceneBackdropProps) {
  return (
    <>
      <div aria-hidden className={cn('pointer-events-none absolute inset-0', skyClassName)}><ThemeScenery theme={theme} /></div>
      <svg
        aria-hidden
        viewBox="0 0 1200 500"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 h-[55%] w-full"
      >
        <path style={{ filter: HILL_SHADOW }} fill="var(--h1)" d="M0 230 C160 150 300 210 420 160 C560 100 700 190 860 140 C1000 100 1100 160 1200 130 V500 H0Z" />
        <path style={{ filter: HILL_SHADOW }} fill="var(--h2)" d="M0 330 C140 270 280 320 430 280 C600 235 720 310 900 270 C1040 240 1120 280 1200 260 V500 H0Z" />
        <path style={{ filter: HILL_SHADOW }} fill="var(--h3)" d="M0 420 C180 370 330 410 520 380 C700 350 860 400 1020 370 C1100 356 1160 370 1200 362 V500 H0Z" />
      </svg>
      <div aria-hidden className={cn('pointer-events-none absolute inset-0', theme === 'neon' && 'hidden', skyClassName)}>
        {CLOUDS.map((c) => (
          <span
            key={c.top}
            className="absolute h-[26px] rounded-full bg-lc-ivory opacity-85 before:absolute before:-top-3.5 before:left-[22%] before:h-[30px] before:w-[44%] before:rounded-full before:bg-lc-ivory before:content-['']"
            style={{ width: c.w, top: c.top, left: c.left, boxShadow: 'var(--paper-lift)' }}
          />
        ))}
      </div>
    </>
  );
}
