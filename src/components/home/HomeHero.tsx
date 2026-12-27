import { useEffect } from 'react';
import { Link } from 'react-router';
import type { Card } from '@last-card/engine';
import { GameCard } from '@/components/game/GameCard';
import { Mascot } from '@/components/game/table/Mascot';
import { SceneBackdrop } from '@/components/game/table/SceneBackdrop';
import { JoinCodeForm } from '@/components/marketing/JoinCodeForm';
import { QuickPlayButton } from '@/components/marketing/QuickPlayButton';
import { SeasonLayer } from '@/components/season/SeasonLayer';
import { buttonVariants } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import { useT } from '@/lib/i18n/context';
import { SKY_BESIDE_TEXT } from '@/lib/layout';
import { ONLINE_ENABLED } from '@/lib/online';
import { useTableTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** Fan geometry: rotation (deg) and drop (px) of each card, left to right. */
const FAN: readonly { card: Card; rotate: number; drop: number }[] = [
  { card: { id: 'h1', color: 'blue', kind: 'number', value: 5 }, rotate: -20, drop: 26 },
  { card: { id: 'h2', color: 'green', kind: 'draw', value: 2 }, rotate: -10, drop: 7 },
  { card: { id: 'h3', color: 'black', kind: 'bomb', value: null }, rotate: 0, drop: 0 },
  { card: { id: 'h4', color: 'red', kind: 'number', value: 7 }, rotate: 10, drop: 7 },
  { card: { id: 'h5', color: 'yellow', kind: 'number', value: 9 }, rotate: 20, drop: 26 },
];

const BIG = 'h-14 w-full rounded-xl px-6 font-heading text-xl font-semibold';
const SECONDARY = cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-11 w-full bg-card px-1 text-sm sm:text-[15px]');

/** Remembers the last visit's sign-in, so the main button does not change under a returning player's finger. */
const SIGNED_IN_HINT_KEY = 'lc-signed-in';
function readSignedInHint(): boolean {
  try { return localStorage.getItem(SIGNED_IN_HINT_KEY) === '1'; } catch { return false; }
}
function useSignedIn(): boolean {
  const { user, ready } = useAuth();
  const signedIn = user !== null;
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(SIGNED_IN_HINT_KEY, signedIn ? '1' : '0'); } catch { /* storage blocked: no hint next time */ }
  }, [ready, signedIn]);
  return ready ? signedIn : readSignedInHint();
}

/** First screen: the table's own scenery, one big way to start playing, and the room shortcuts. */
export function HomeHero() {
  const t = useT();
  const [theme] = useTableTheme();
  return (
    <section className="relative isolate overflow-hidden">
      {/* Only the picture takes the table palette; the text keeps the site's colours. Mirrored: the sun or moon goes behind the cards, not the title. */}
      <div aria-hidden data-table-theme={theme} className="absolute inset-0 -z-10 -scale-x-100" style={{ background: 'linear-gradient(var(--sky1), var(--sky2))' }}>
        <SceneBackdrop theme={theme} skyClassName={theme === 'neon' ? undefined : SKY_BESIDE_TEXT} />
      </div>
      {/* Snow, petals... fall in the scene, behind the title and the buttons. */}
      <div aria-hidden className="absolute inset-0 -z-10"><SeasonLayer /></div>
      <div className="mx-auto grid w-[min(1080px,100%-40px)] items-center gap-x-10 pb-9 pt-4 md:grid-cols-[1.05fr_1fr] md:pb-16 md:pt-12">
        <CardFan theme={theme} />
        <div className="md:col-start-1 md:row-start-1">
          <h1 className="mb-2 text-center font-heading text-[clamp(28px,8vw,34px)] font-semibold leading-[1.06] tracking-[-0.02em] md:text-left md:text-[clamp(34px,5vw,58px)]">
            {t.hero.titleLine1}<br />
            <em className="text-primary">{t.hero.titleLine2}</em>
          </h1>
          <p className="mx-auto mb-4 max-w-[470px] text-center text-[15px] text-foreground/80 md:mx-0 md:text-left md:text-lg">{t.hero.subtitle}</p>
          <PlayPanel />
        </div>
      </div>
    </section>
  );
}

function CardFan({ theme }: { theme: string }) {
  return (
    <div aria-hidden data-table-theme={theme} className="relative mx-auto flex h-[218px] items-end justify-center pb-10 md:pb-0 md:col-start-2 md:row-start-1 md:h-[330px] md:items-center">
      <div className="relative flex origin-bottom scale-[.82] md:origin-center md:scale-[.8] lg:scale-110">
        <Mascot cheerKey={0} className="-top-[58px] left-1/2 sm:-top-[58px]" />
        {FAN.map(({ card, rotate, drop }) => (
          <div key={card.id} className="relative z-10 -mx-3.5 transition-transform duration-200 ease-out hover:-translate-y-2.5" style={{ rotate: `${rotate}deg`, top: drop }}>
            <GameCard card={card} />
          </div>
        ))}
      </div>
    </div>
  );
}

function PlayPanel() {
  const t = useT();
  const signedIn = useSignedIn() && ONLINE_ENABLED;
  return (
    <div className="mx-auto max-w-[470px] rounded-2xl border border-border bg-card p-4 md:mx-0 md:p-5" style={{ backgroundImage: 'var(--paper-grain)', boxShadow: '0 14px 30px -14px rgba(50,30,20,.5)' }}>
      {signedIn
        ? <QuickPlayButton variant="default" label={t.home.playNow} className={BIG} />
        : <Link to="/?practice" className={cn(buttonVariants({ size: 'lg' }), BIG)}>{t.home.playNow}</Link>}
      <p className="mt-1.5 text-center text-[13px] text-muted-foreground">{signedIn ? t.home.playNowOnline : t.home.playNowBots}</p>
      {ONLINE_ENABLED ? (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {signedIn
              ? <Link to="/?practice" className={SECONDARY}>{t.hero.playVsBots}</Link>
              : <QuickPlayButton label={t.home.online} className={SECONDARY} />}
            <Link to="/?create" className={SECONDARY}>{t.hero.createRoom}</Link>
            <Link to="/?browse" className={SECONDARY}>{t.hero.browseRooms}</Link>
          </div>
          <JoinCodeForm />
        </>
      ) : <p className="mt-3 text-center text-sm font-semibold text-muted-foreground">{t.hero.onlineComingSoon}</p>}
      {/* The header has no room for these below lg. */}
      <nav className="mt-3 flex justify-center gap-5 border-t border-border pt-3 text-sm font-semibold text-muted-foreground lg:hidden">
        <Link to="/?rules" className="py-1 hover:text-foreground">{t.header.rules}</Link>
        {ONLINE_ENABLED && <Link to="/leaderboard" className="py-1 hover:text-foreground">{t.header.leaderboard}</Link>}
      </nav>
    </div>
  );
}
