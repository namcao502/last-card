import type { Card } from '@last-card/engine';
import { GameCard } from '@/components/game/GameCard';
import { useT } from '@/lib/i18n/context';

type SpecialKey = 'draw' | 'mult' | 'shield' | 'counter' | 'duel' | 'bomb' | 'swap' | 'recycle';

interface Special {
  key: SpecialKey;
  card: Card;
}

// Card ink per kind follows the approved mockup; value is only meaningful for draw (+4) and mult (x2).
const SPECIALS: Special[] = [
  { key: 'draw', card: { id: 's-draw', color: 'black', kind: 'draw', value: 4 } },
  { key: 'mult', card: { id: 's-mult', color: 'red', kind: 'mult', value: 2 } },
  { key: 'shield', card: { id: 's-shield', color: 'black', kind: 'shield', value: null } },
  { key: 'counter', card: { id: 's-counter', color: 'black', kind: 'counter', value: null } },
  { key: 'duel', card: { id: 's-duel', color: 'blue', kind: 'duel', value: null } },
  { key: 'bomb', card: { id: 's-bomb', color: 'black', kind: 'bomb', value: null } },
  { key: 'swap', card: { id: 's-swap', color: 'green', kind: 'swap', value: null } },
  { key: 'recycle', card: { id: 's-recycle', color: 'yellow', kind: 'recycle', value: null } },
];

export function SpecialCardsSection() {
  const t = useT();
  return (
    <section id="cards" className="scroll-mt-20 py-12 md:py-16">
      <div className="mb-7 flex flex-col gap-1.5 md:flex-row md:items-baseline md:justify-between md:gap-5">
        <h2 className="font-heading text-[clamp(28px,3.4vw,38px)] font-medium tracking-[-0.02em]">{t.specials.heading}</h2>
        <p className="max-w-[420px] text-muted-foreground">{t.specials.intro}</p>
      </div>
      <ul className="grid grid-cols-2 gap-2 min-[481px]:gap-3 md:grid-cols-4">
        {SPECIALS.map(({ key, card }) => (
          <li key={key} className="flex flex-col gap-2.5 rounded-lg bg-card p-3.5 shadow-[inset_0_0_0_1px_var(--border)] min-[481px]:flex-row min-[481px]:gap-3.5 min-[481px]:p-4">
            <div className="shrink-0"><GameCard card={card} small /></div>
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
