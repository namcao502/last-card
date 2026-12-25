import { Link } from 'react-router';
import { useT } from '@/lib/i18n/context';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function HowToPlaySection() {
  const t = useT();
  const steps = [
    { n: '01', title: t.howTo.step1Title, body: t.howTo.step1 },
    { n: '02', title: t.howTo.step2Title, body: t.howTo.step2, hint: true },
    { n: '03', title: t.howTo.step3Title, body: t.howTo.step3 },
  ];
  return (
    <section id="how-to-play" className="scroll-mt-20 py-8 md:py-10">
      <div className="mb-4 flex flex-col gap-1.5 md:flex-row md:items-baseline md:justify-between md:gap-5">
        <h2 className="font-heading text-[clamp(28px,3.4vw,38px)] font-medium tracking-[-0.02em]">{t.howTo.heading}</h2>
        <p className="max-w-[420px] text-muted-foreground">{t.howTo.intro}</p>
      </div>
      <ol className="grid gap-4 md:grid-cols-3 md:gap-0">
        {steps.map((s) => (
          <li key={s.n} className="grid grid-cols-[2.5rem_1fr] md:block md:border-l md:border-border md:px-7 md:pt-1 md:first:border-l-0 md:first:pl-0">
            <div className="font-heading text-[28px] leading-none md:text-[40px] text-primary italic">{s.n}</div>
            <div>
            <h3 className="mb-1 font-heading md:mt-3.5 text-xl font-medium">{s.title}</h3>
            <p className="text-muted-foreground">{s.body}</p>
            {s.hint && (
              <span className="mt-3.5 inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 text-[13px] text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">
                {t.howTo.step2Hint}
                <b className="font-heading text-lc-red">7</b>, <span className="inline-flex items-center gap-1"><span aria-hidden className="inline-block h-3 w-3 rounded-sm bg-lc-red" /><b className="font-heading text-foreground">{t.colors.red}</b></span> {t.howTo.step2HintBlack}
              </span>
            )}
            </div>
          </li>
        ))}
      </ol>
      <Link to="/?rules" className={cn(buttonVariants({ variant: 'outline' }), 'mt-[22px]')}>{t.howTo.seeRules}</Link>
    </section>
  );
}
