import { useT } from '@/lib/i18n/context';

export function WhySection() {
  const t = useT();
  const tiles = [
    { title: t.why.deckTitle, body: t.why.deckBody },
    { title: t.why.fairTitle, body: t.why.fairBody },
    { title: t.why.socialTitle, body: t.why.socialBody },
  ];
  return (
    <section id="about" className="scroll-mt-20 py-12 md:py-16">
      <div className="mb-7 flex flex-col gap-1.5 md:flex-row md:items-baseline md:justify-between md:gap-5">
        <h2 className="font-heading text-[clamp(28px,3.4vw,38px)] font-medium tracking-[-0.02em]">{t.why.heading}</h2>
        <p className="max-w-[420px] text-muted-foreground">{t.why.intro}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {tiles.map((tile) => (
          <div key={tile.title} className="rounded-lg bg-muted p-[22px] shadow-[inset_0_0_0_1px_var(--border)]">
            <h3 className="mb-1.5 font-heading text-[19px] font-medium">{tile.title}</h3>
            <p className="text-[15px] text-muted-foreground">{tile.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
