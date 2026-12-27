import { lazy, Suspense } from 'react';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { HowToPlaySection } from '@/components/marketing/HowToPlaySection';
import { SpecialCardsSection } from '@/components/marketing/SpecialCardsSection';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { HomeHero } from '@/components/home/HomeHero';
import { RoomDialogsLazy } from '@/components/lobby/RoomDialogsLazy';
import { SeasonLayer } from '@/components/season/SeasonLayer';
import { InstallPrompt } from '@/components/InstallPrompt';
import { GoogleOneTap } from '@/components/GoogleOneTap';
import { useAuth } from '@/lib/auth-context';
import { PAGE_WIDTH } from '@/lib/layout';
import { ONLINE_ENABLED } from '@/lib/online';

// Signed-in only: keeps the API client and Firebase out of the landing bundle.
const HomePanels = lazy(() => import('@/components/home/HomePanels').then((m) => ({ default: m.HomePanels })));

export function HomePage() {
  const { user } = useAuth();
  return (
    <main>
      <SiteHeader className={PAGE_WIDTH} />
      <HomeHero />
      <div className={PAGE_WIDTH}>
        {ONLINE_ENABLED && user && <Suspense fallback={null}><HomePanels user={user} /></Suspense>}
        <HowToPlaySection />
        <SpecialCardsSection />
        <hr className="border-border" />
        <SiteFooter />
      </div>
      {/* Create / browse / join popups, opened via ?create / ?browse / ?join. Lazy-loaded so the
          dialog code + Firebase db/functions only load when a dialog is actually requested. */}
      <Suspense fallback={null}>
        <RoomDialogsLazy />
      </Suspense>
      <InstallPrompt />
      <GoogleOneTap />
      <SeasonLayer />
    </main>
  );
}
