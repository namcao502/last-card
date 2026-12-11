import { Link } from 'react-router';
import { useT } from '@/lib/i18n/context';

export function HowToPlaySection() {
  const t = useT();
  const steps = [
    { n: '01', title: t.howTo.step1Title, body: t.howTo.step1 },
    { n: '02', title: t.howTo.step2Title, body: t.howTo.step2, hint: true },
    { n: '03', title: t.howTo.step3Title, body: t.howTo.step3 },
  ];
  return (
    <section id="how-to-play" className="scroll-mt-20 py-12 md:py-16">
      <div className="mb-7 flex flex-col gap-1.5 md:flex-row md:items-baseline md:justify-between md:gap-5">
        <h2 className="font-heading text-[clamp(28px,3.4vw,38px)] font-medium tracking-[-0.02em]">{t.howTo.heading}</h2>
        <p className="max-w-[420px] text-muted-foreground">{t.howTo.intro}</p>
      </div>
      <ol className="grid gap-[26px] md:grid-cols-3 md:gap-0">
        {steps.map((s) => (
          <li key={s.n} className="border-l border-border pl-[18px] md:px-7 md:pt-1 md:first:border-l-0 md:first:pl-0">
            <div className="font-heading text-[40px] leading-none text-primary italic">{s.n}</div>
            <h3 className="mt-3.5 mb-1.5 font-heading text-xl font-medium">{s.title}</h3>
            <p className="text-muted-foreground">{s.body}</p>
            {s.hint && (
              <span className="mt-3.5 inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 text-[13px] text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">
                {t.howTo.step2Hint}
                <b className="font-heading text-lc-red">7</b>, <b className="font-heading text-lc-red">♥</b> {t.howTo.step2HintBlack}
              </span>
            )}
          </li>
        ))}
      </ol>
      <Link to="/?rules" className="mt-[22px] inline-block text-[15px] text-primary underline underline-offset-[3px]">
        {t.howTo.seeRules}
      </Link>
    </section>
  );
}
