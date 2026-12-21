import { Link } from 'react-router';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { LeaderboardTable } from '@/components/leaderboard/LeaderboardTable';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import { useLeaderboard } from '@/lib/hooks/useLeaderboard';
import { useT } from '@/lib/i18n/context';

export function LeaderboardPage() {
  const t = useT();
  const { user, signInGoogle } = useAuth();
  const { status, rows } = useLeaderboard();
  return (
    <main className="mx-auto w-full max-w-3xl px-6 pb-24">
      <SiteHeader />
      <section className="mt-10 space-y-6">
        <Link to="/" className="text-sm font-semibold text-muted-foreground hover:text-foreground">
          &larr; {t.common.backToHome}
        </Link>
        <header className="space-y-2">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t.leaderboard.title}</h1>
          <p className="text-sm text-muted-foreground">{t.leaderboard.subtitle}</p>
        </header>
        {status === 'loading' && <p className="text-muted-foreground">{t.common.loading}</p>}
        {status === 'error' && <p className="text-destructive">{t.leaderboard.error}</p>}
        {status === 'signedOut' && (
          <div className="space-y-3 rounded-xl border bg-card p-6">
            <p>{t.leaderboard.signIn}</p>
            <Button onClick={() => { signInGoogle().catch(() => {}); }}>{t.header.signIn}</Button>
          </div>
        )}
        {status === 'ready' && rows.length === 0 && <p className="text-muted-foreground">{t.leaderboard.empty}</p>}
        {status === 'ready' && rows.length !== 0 && <LeaderboardTable rows={rows} myUid={user?.uid ?? null} />}
      </section>
      <SiteFooter />
    </main>
  );
}
