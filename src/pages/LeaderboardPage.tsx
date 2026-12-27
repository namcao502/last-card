import { SiteHeader } from '@/components/marketing/SiteHeader';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SceneBackdrop } from '@/components/game/table/SceneBackdrop';
import { LeaderboardTable } from '@/components/leaderboard/LeaderboardTable';
import { PodiumCards } from '@/components/leaderboard/PodiumCards';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import { useLeaderboard } from '@/lib/hooks/useLeaderboard';
import { useT } from '@/lib/i18n/context';
import { PAGE_WIDTH } from '@/lib/layout';
import { useTableTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** Keeps clouds and birds to the cards' half (the scene is mirrored), and off phones, where the text spans the width. */
const SKY_BESIDE_TEXT = 'max-md:invisible md:[clip-path:inset(0_45%_0_0)]';

export function LeaderboardPage() {
  const t = useT();
  const [theme] = useTableTheme();
  const { user, signInGoogle } = useAuth();
  const { status, rows } = useLeaderboard();
  const hasRows = rows.length !== 0;
  return (
    <main>
      <SiteHeader className={PAGE_WIDTH} hideSignIn={status === 'signedOut'} />
      {/* With no rows to list, the scene fills the screen down to the footer. */}
      <section className={cn('relative isolate grid items-center overflow-hidden', !hasRows && 'min-h-[calc(100svh-132px)]')}>
        {/* Runs past the bottom edge, so the hills stay low and the text sits on the sky. */}
        <div aria-hidden data-table-theme={theme} className="absolute inset-x-0 -bottom-28 top-0 -z-10 -scale-x-100" style={{ background: 'linear-gradient(var(--sky1), var(--sky2))' }}>
          <SceneBackdrop theme={theme} skyClassName={theme === 'neon' ? undefined : SKY_BESIDE_TEXT} />
        </div>
        <div className={cn(PAGE_WIDTH, 'grid items-center gap-x-10 gap-y-8 pb-16 pt-8 md:grid-cols-[1.05fr_1fr] md:pb-20 md:pt-10')}>
          <div>
            <h1 className="font-heading text-[clamp(34px,5vw,54px)] font-semibold leading-[1.1] tracking-[-0.02em]">{t.leaderboard.title}</h1>
            <p className="mt-3 max-w-[42ch] text-[15px] text-foreground/80 md:text-lg">{t.leaderboard.subtitle}</p>
            {status === 'loading' && <p className="mt-5 font-semibold">{t.common.loading}</p>}
            {status === 'error' && <p role="alert" className="mt-5 w-fit rounded-lg bg-card px-3 py-2 font-semibold text-destructive">{t.leaderboard.error}</p>}
            {status === 'ready' && !hasRows && <p className="mt-5 max-w-[42ch] font-semibold">{t.leaderboard.empty}</p>}
            {status === 'signedOut' && (
              <Button size="lg" className="mt-6 h-12" onClick={() => { signInGoogle().catch(() => {}); }}>{t.header.signIn}</Button>
            )}
          </div>
          <PodiumCards rows={rows} theme={theme} />
        </div>
      </section>
      <div className={PAGE_WIDTH}>
        {hasRows && <div className="py-8"><LeaderboardTable rows={rows} myUid={user?.uid ?? null} /></div>}
        <SiteFooter />
      </div>
    </main>
  );
}
