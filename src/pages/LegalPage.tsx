import { Link } from 'react-router';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { useLocale, useT } from '@/lib/i18n/context';
import * as enDocs from '@/lib/legal/en';
import * as viDocs from '@/lib/legal/vi';
import type { LegalDoc } from '@/lib/legal/types';
import { PAGE_WIDTH } from '@/lib/layout';

interface LegalPageProps {
  doc: 'privacy' | 'terms';
}

const DOCS: Record<'en' | 'vi', Record<'privacy' | 'terms', LegalDoc>> = {
  en: enDocs,
  vi: viDocs,
};

export function LegalPage({ doc }: LegalPageProps) {
  const [locale] = useLocale();
  const t = useT();
  const content = DOCS[locale][doc];
  return (
    <main>
      <SiteHeader />
      <div className={PAGE_WIDTH}>
        <article className="max-w-3xl pb-10 mt-10 space-y-8">
          <Link to="/" className="text-sm font-semibold text-muted-foreground hover:text-foreground">
            &larr; {t.common.backToHome}
          </Link>
          <header className="space-y-2">
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{content.title}</h1>
            <p className="text-sm text-muted-foreground">{content.updated}</p>
          </header>
          {content.sections.map((section) => (
            <section key={section.heading} className="space-y-3">
              <h2 className="text-xl font-bold">{section.heading}</h2>
              {section.paragraphs.map((p) => (
                <p key={p} className="leading-relaxed text-muted-foreground">{p}</p>
              ))}
            </section>
          ))}
        </article>
        <SiteFooter />
      </div>
    </main>
  );
}
