import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import './globals.css';
import { App } from './App';
import { ThemeProvider } from '@/components/ThemeProvider';
import { AuthProvider } from '@/lib/auth-context';
import { ProfileSync } from '@/components/ProfileSync';
import { Toaster } from '@/components/ui/sonner';
import { LanguageProvider } from '@/lib/i18n/context';
import { pickLocale, readLocaleCookie } from '@/lib/i18n';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { GlobalLoadingOverlay } from '@/components/GlobalLoadingOverlay';
import { applyCardBack, CARD_BACK_KEY, readCardBack } from '@/lib/card-back';

// Resolve the locale before the first render (cookie wins, else browser language) so there is no flash.
const locale = pickLocale(readLocaleCookie(), navigator.language);
document.documentElement.lang = locale;
applyCardBack(readCardBack());
// Another tab changed the card back: repaint this one too.
window.addEventListener('storage', (e) => { if (e.key === CARD_BACK_KEY) applyCardBack(readCardBack()); });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider initialLocale={locale}>
          <AuthProvider>
            <ProfileSync />
            <App />
          </AuthProvider>
          {/* Top centre: the table keeps its controls in the bottom corners (chat drawer, Send). */}
          <Toaster position="top-center" mobileOffset={{ top: 62 }} />
          <GlobalLoadingOverlay />
        </LanguageProvider>
      </ThemeProvider>
      <ServiceWorkerRegister />
    </BrowserRouter>
  </StrictMode>,
);
