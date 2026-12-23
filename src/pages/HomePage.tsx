import { Suspense } from 'react';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { Hero } from '@/components/marketing/Hero';
import { HowToPlaySection } from '@/components/marketing/HowToPlaySection';
import { SpecialCardsSection } from '@/components/marketing/SpecialCardsSection';
import { WhySection } from '@/components/marketing/WhySection';
import { ClosingCta } from '@/components/marketing/ClosingCta';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { RoomDialogsLazy } from '@/components/lobby/RoomDialogsLazy';
import { SeasonLayer } from '@/components/season/SeasonLayer';
import { InstallPrompt } from '@/components/InstallPrompt';
import { GoogleOneTap } from '@/components/GoogleOneTap';

export function HomePage() {
  return (
    <main className="mx-auto w-[min(1080px,100%-40px)]">
      <SiteHeader />
      <hr className="border-border" />
      <Hero />
      <hr className="border-border" />
      <HowToPlaySection />
      <hr className="border-border" />
      <SpecialCardsSection />
      <hr className="border-border" />
      <WhySection />
      <ClosingCta />
      <hr className="border-border" />
      <SiteFooter />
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
