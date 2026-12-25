import type { Card } from '@last-card/engine';
import { GameCard } from '@/components/game/GameCard';
import { useT } from '@/lib/i18n/context';

type SpecialKey = 'draw' | 'mult' | 'shield' | 'counter' | 'duel' | 'bomb' | 'swap' | 'recycle';

interface Special {
  key: SpecialKey;
  card: Card;
}

// Every special is a black card, as in the deck; value is only meaningful for draw (+4) and mult (x2).
const SPECIALS: Special[] = [
  { key: 'draw', card: { id: 's-draw', color: 'black', kind: 'draw', value: 4 } },
  { key: 'mult', card: { id: 's-mult', color: 'black', kind: 'mult', value: 2 } },
  { key: 'shield', card: { id: 's-shield', color: 'black', kind: 'shield', value: null } },
  { key: 'counter', card: { id: 's-counter', color: 'black', kind: 'counter', value: null } },
  { key: 'duel', card: { id: 's-duel', color: 'black', kind: 'duel', value: null } },
  { key: 'bomb', card: { id: 's-bomb', color: 'black', kind: 'bomb', value: null } },
  { key: 'swap', card: { id: 's-swap', color: 'black', kind: 'swap', value: null } },
  { key: 'recycle', card: { id: 's-recycle', color: 'black', kind: 'recycle', value: null } },
];

export function SpecialCardsSection() {
  const t = useT();
  return (
    <section id="cards" className="scroll-mt-20 py-8 md:py-10">
      <div className="mb-4 flex flex-col gap-1.5 md:flex-row md:items-baseline md:justify-between md:gap-5">
        <h2 className="font-heading text-[clamp(28px,3.4vw,38px)] font-medium tracking-[-0.02em]">{t.specials.heading}</h2>
        <p className="max-w-[420px] text-muted-foreground">{t.specials.intro}</p>
      </div>
      {/* Phones: one row to swipe instead of four rows to scroll past. */}
      <ul tabIndex={0} aria-label={t.specials.heading} className="-mx-5 flex snap-x scroll-px-5 gap-2.5 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-4 md:gap-3 md:overflow-visible md:px-0 md:pb-0">
        {SPECIALS.map(({ key, card }) => (
          <li key={key} className="flex w-[164px] shrink-0 snap-start flex-col gap-2.5 rounded-lg bg-card p-3.5 shadow-[inset_0_0_0_1px_var(--border)] md:w-auto md:p-4 lg:flex-row lg:gap-3.5">
            <div className="shrink-0"><GameCard card={card} large /></div>
            <div>
              <h3 className="mt-0.5 mb-[3px] text-[15px] font-semibold">{t.specials[`${key}Name`]}</h3>
              <p className="text-sm leading-[1.45] text-muted-foreground">{t.specials[key]}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
