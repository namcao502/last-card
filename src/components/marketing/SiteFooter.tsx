import { Link } from 'react-router';
import { useT } from '@/lib/i18n/context';
import { ONLINE_ENABLED } from '@/lib/online';

export function SiteFooter() {
  const t = useT();
  return (
    <footer className="flex flex-wrap justify-between gap-3 pt-5 pb-10 text-[13px] text-muted-foreground">
      <span>© 2026 Last Card</span>
      <nav className="flex flex-wrap gap-x-[18px] gap-y-1 [&>a]:whitespace-nowrap">
        {ONLINE_ENABLED && <Link to="/leaderboard" className="hover:text-foreground">{t.header.leaderboard}</Link>}
        <Link to="/privacy" className="hover:text-foreground">{t.legal.privacy}</Link>
        <Link to="/terms" className="hover:text-foreground">{t.legal.terms}</Link>
      </nav>
    </footer>
  );
}
