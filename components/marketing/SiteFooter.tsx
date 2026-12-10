import { Link } from 'react-router';
import { useT } from '@/lib/i18n/context';

export function SiteFooter() {
  const t = useT();
  return (
    <footer className="mt-16 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t pt-6 text-sm text-muted-foreground">
      <Link to="/privacy" className="hover:text-foreground">{t.legal.privacy}</Link>
      <Link to="/terms" className="hover:text-foreground">{t.legal.terms}</Link>
    </footer>
  );
}
