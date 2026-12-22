import { Link } from 'react-router';
import type { Card } from '@last-card/engine';
import { GameCard } from '@/components/game/GameCard';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ONLINE_ENABLED } from '@/lib/online';
import { useT } from '@/lib/i18n/context';
import { JoinCodeForm } from './JoinCodeForm';
import { QuickPlayButton } from './QuickPlayButton';

interface SpreadCard {
  card: Card;
  rotate: number;
  left: number;
  top: number;
}

// Fanned stack: rotation (deg), left (% of the stack) and top (px), as in the approved mockup.
const SPREAD: SpreadCard[] = [
  { card: { id: 'h1', color: 'blue', kind: 'number', value: 5 }, rotate: -14, left: 6, top: 70 },
  { card: { id: 'h2', color: 'green', kind: 'draw', value: 2 }, rotate: -5, left: 24, top: 30 },
  { card: { id: 'h3', color: 'black', kind: 'draw', value: 4 }, rotate: 4, left: 44, top: 14 },
  { card: { id: 'h4', color: 'red', kind: 'number', value: 7 }, rotate: 12, left: 62, top: 46 },
  { card: { id: 'h5', color: 'yellow', kind: 'number', value: 9 }, rotate: 20, left: 76, top: 110 },
];

const SECONDARY = cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-11 bg-card');

export function Hero() {
  const t = useT();
  return (
    <section className="grid items-center gap-2 py-7 md:grid-cols-[1.05fr_1fr] md:gap-10 md:py-14">
      <div className="relative order-first h-[250px] md:order-last md:h-[380px]" aria-hidden>
        {SPREAD.map(({ card, rotate, left, top }) => (
          <div
            key={card.id}
            className="absolute origin-center scale-[0.8] transition-transform duration-200 ease-out hover:-translate-y-2.5 md:scale-100"
            style={{ left: `${left}%`, top: `${top * 0.65}px`, rotate: `${rotate}deg` }}
          >
            <GameCard card={card} />
          </div>
        ))}
      </div>
      <div>
        <p className="text-[13px] uppercase tracking-[0.08em] text-muted-foreground">{t.hero.eyebrow}</p>
        <h1 className="mt-3.5 mb-4 font-heading text-[clamp(42px,6vw,68px)] leading-[1.04] font-medium tracking-[-0.02em]">
          {t.hero.titleLine1}<br />
          <em className="text-primary">{t.hero.titleLine2}</em>
        </h1>
        <p className="mb-7 max-w-[470px] text-lg text-muted-foreground">{t.hero.subtitle}</p>
        {/* Two columns: the two ways to start playing now, then the room actions. */}
        <div className="grid max-w-[470px] grid-cols-2 gap-2.5">
          <Link to="/?practice" className={cn(buttonVariants({ size: 'lg' }), 'col-span-2 h-12 px-6 text-base sm:col-span-1')}>
            {t.hero.playVsBots}
          </Link>
          {ONLINE_ENABLED ? (
            <>
              <QuickPlayButton className="col-span-2 h-12 bg-card px-6 text-base sm:col-span-1" />
              <Link to="/?create" className={SECONDARY}>{t.hero.createRoom}</Link>
              <Link to="/?browse" className={SECONDARY}>{t.hero.browseRooms}</Link>
            </>
          ) : (
            <p className="col-span-2 self-center text-sm font-semibold text-muted-foreground sm:col-span-1">{t.hero.onlineComingSoon}</p>
          )}
        </div>
        {ONLINE_ENABLED && <JoinCodeForm />}
      </div>
    </section>
  );
}
