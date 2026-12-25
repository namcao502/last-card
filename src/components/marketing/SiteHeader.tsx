import { Link } from 'react-router';
import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SiteThemePicker } from '@/components/SiteThemePicker';
import { SeasonPicker } from '@/components/season/SeasonPicker';
import { LanguageToggle } from '@/components/LanguageToggle';
import { useAuth } from '@/lib/auth-context';
import { ONLINE_ENABLED } from '@/lib/online';
import { useT } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';

export function SiteHeader({ className }: { className?: string }) {
  const { user, nickname, signInGoogle, signOutUser } = useAuth();
  const t = useT();
  // Transparent at the top of the page; gains a blurred background once scrolled (borrowed technique).
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <header
      className={cn(
        'sticky top-0 z-40 flex h-[68px] items-center justify-between gap-2 border-b sm:gap-4 transition-colors duration-300',
        scrolled
          ? 'border-border bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60'
          : 'border-transparent',
        className,
      )}
    >
      <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap font-heading text-[19px] sm:text-[22px] font-medium tracking-[-0.01em]">
        <span aria-hidden className="grid h-[30px] w-[22px] -rotate-8 place-items-center rounded-[4px] bg-card font-heading text-xs font-semibold text-primary shadow-[inset_0_0_0_1px_var(--border)]">7</span>
        Last Card
      </Link>
      <nav className="flex items-center gap-0.5 text-sm text-muted-foreground sm:gap-5">
        <a href="/#how-to-play" className="hidden hover:text-foreground lg:inline">{t.header.howToPlay}</a>
        <a href="/#cards" className="hidden hover:text-foreground lg:inline">{t.header.specialCards}</a>
        <Link to="/?rules" className="hidden hover:text-foreground lg:inline">{t.header.rules}</Link>
        {ONLINE_ENABLED && <Link to="/leaderboard" className="hidden hover:text-foreground lg:inline">{t.header.leaderboard}</Link>}
        <LanguageToggle />
        <SeasonPicker />
        <SiteThemePicker />
        {!ONLINE_ENABLED ? null : user ? (
          <>
            <Link to="/profile" className="whitespace-nowrap text-foreground hover:underline">
              <span className="hidden sm:inline">{nickname || user.displayName || t.createJoin.nicknamePlaceholder}</span>
              <span className="sm:hidden">{t.header.profile}</span>
            </Link>
            <Button variant="outline" size="sm" className="bg-card" aria-label={t.header.signOut} onClick={() => { signOutUser().catch(() => {}); }}>
              <LogOut aria-hidden className="h-4 w-4 sm:hidden" />
              <span className="hidden sm:inline">{t.header.signOut}</span>
            </Button>
          </>
        ) : (
          <Button variant="outline" size="sm" className="bg-card" aria-label={t.header.signIn} onClick={() => { signInGoogle().catch(() => {}); }}>
            {/* The full label does not fit a phone header next to the toggles. */}
            <span className="sm:hidden">{t.header.signInShort}</span>
            <span className="hidden sm:inline">{t.header.signIn}</span>
          </Button>
        )}
      </nav>
    </header>
  );
}
