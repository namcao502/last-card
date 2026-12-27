import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { deckTotal, type Card, type RuleConfig } from '@last-card/engine';
import { GameCard, cardLabel } from '@/components/game/GameCard';
import { CONFIG_FIELDS, getPath, setPath, type ConfigField } from '@/lib/config-fields';
import { CONFIG_FIELD_CARDS } from '@/lib/cards/examples';
import { cardInfo } from '@/lib/cards/info';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { activePreset, applyPreset, DECK_PRESET_IDS } from '@/lib/deck-presets';
import { useT } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';

const PLAYERS = CONFIG_FIELDS.find((f) => f.path === 'maxPlayers')!;
const GROUPS = ['Table', 'Colored cards', 'Black draws', 'Math & defense', 'Special cards', 'Targeted cards'] as const;

interface DeckConfigProps { config: RuleConfig; onChange: (c: RuleConfig) => void; disabled?: boolean }

function CardSamples({ cards }: { cards: Card[] }) {
  if (!cards.length) return null;
  return (
    <span className="flex h-14 shrink-0 items-center -space-x-4">
      {cards.slice(0, 3).map((card) => (
        <span key={card.id} className="scale-75">
          <GameCard card={card} small />
        </span>
      ))}
    </span>
  );
}

function FieldDetails({ field }: { field: ConfigField }) {
  const t = useT();
  const label = t.deck.fields[field.path] ?? field.label;
  const cards = CONFIG_FIELD_CARDS[field.path] ?? [];
  if (!cards.length) return <span className="text-sm">{label}</span>;
  const details = cards.map((card) => cardInfo(card, t));
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span className="flex min-w-0 cursor-help items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-lc-yellow" />
        }
        aria-label={t.deck.cardDetailsAria(label)}
        tabIndex={0}
      >
        <CardSamples cards={cards} />
        <span className="min-w-0 text-sm leading-tight">{label}</span>
      </TooltipTrigger>
      <TooltipContent side="top" align="start" className="max-w-[22rem] items-start gap-3 p-3 text-left">
        <span className="flex shrink-0 -space-x-2">
          {cards.map((card) => (
            <GameCard key={card.id} card={card} small />
          ))}
        </span>
        <span className="block space-y-1">
          <span className="block text-sm font-bold">{label}</span>
          <span className="block text-xs leading-snug opacity-90">
            {details.map((info) => info.name).join(' / ')}
          </span>
          <span className="block text-xs leading-snug opacity-80">
            {details[0]?.effect}
          </span>
          <span className="sr-only">{cards.map((card) => cardLabel(card, t)).join(', ')}</span>
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

function Stepper({ field, value, onChange, disabled }: { field: ConfigField; value: number; onChange: (v: number) => void; disabled?: boolean }) {
  const t = useT();
  const label = t.deck.fields[field.path] ?? field.label;
  const min = field.min ?? 0;
  const max = field.max ?? 99;
  const step = field.step ?? 1;
  return (
    <div className="flex min-h-14 items-center justify-between gap-2 rounded-lg border bg-card px-3 py-1.5">
      <FieldDetails field={field} />
      <div className="flex shrink-0 items-center gap-1.5">
        <Button size="icon" variant="outline" disabled={disabled || value <= min}
          aria-label={t.deck.decreaseAria(label)} onClick={() => onChange(Math.max(min, value - step))}>-</Button>
        <span className="w-6 text-center text-sm font-semibold tabular-nums">{value}</span>
        <Button size="icon" variant="outline" disabled={disabled || value >= max}
          aria-label={t.deck.increaseAria(label)} onClick={() => onChange(Math.min(max, value + step))}>+</Button>
      </div>
    </div>
  );
}

export function DeckConfig({ config, onChange, disabled }: DeckConfigProps) {
  const t = useT();
  const total = deckTotal(config.deck, config.colors);
  const needed = config.startingHandSize * config.maxPlayers + 1;
  const fitsDeck = needed <= total;
  const preset = activePreset(config);
  const [open, setOpen] = useState(false);
  const set = (path: string, v: unknown) => onChange(setPath(config, path, v));

  return (
    <TooltipProvider>
      <div className="space-y-4">
      <Stepper field={PLAYERS} value={config.maxPlayers} disabled={disabled} onChange={(v) => set('maxPlayers', v)} />
      <div role="group" aria-labelledby="deck-presets">
        <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
          <span id="deck-presets" className="font-medium">{t.deck.presets}</span>
          <span className="text-muted-foreground">{t.deck.deckTotal} <strong className="tabular-nums text-foreground">{total}</strong></span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {DECK_PRESET_IDS.map((id) => (
            <button
              key={id}
              type="button"
              disabled={disabled}
              aria-pressed={preset === id}
              onClick={() => onChange(applyPreset(config, id))}
              className={cn(
                'flex flex-col rounded-xl border-2 px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60',
                preset === id ? 'border-primary bg-primary/10' : 'border-border bg-card hover:border-foreground/30',
              )}
            >
              <span className="text-sm font-bold">{t.deck.presetNames[id]}</span>
              <span className="mt-0.5 text-xs leading-snug text-muted-foreground">{t.deck.presetHints[id]}</span>
            </button>
          ))}
        </div>
      </div>
      <Button type="button" variant="outline" size="lg" aria-expanded={open} aria-controls="deck-custom" className="w-full justify-between" onClick={() => setOpen((v) => !v)}>
        <span>{t.deck.customize}{preset === null && <span className="ml-2 font-normal text-primary">{t.deck.customized}</span>}</span>
        <ChevronDown aria-hidden className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </Button>
      {!fitsDeck && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {t.deck.tooSmall(needed, total)}
        </p>
      )}
      <div id="deck-custom" hidden={!open} className="space-y-5">
        {open && GROUPS.map((group) => {
          const fields = CONFIG_FIELDS.filter((f) => f.group === group && f !== PLAYERS);
          if (!fields.length) return null;
          return (
            <section key={group}>
              <h3 className="mb-2 text-sm font-bold">{t.deck.groups[group]}</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {fields.map((f) =>
                  f.type === 'enum' ? (
                    <div key={f.path} className="flex items-center justify-between gap-2 rounded-md border bg-card px-3 py-2">
                      <label htmlFor={f.path} className="text-sm">{f.label}</label>
                      <select id={f.path} disabled={disabled} className="rounded border bg-background px-2 py-1 text-sm"
                        value={String(getPath(config, f.path))} onChange={(e) => set(f.path, e.target.value)}>
                        {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </div>
                  ) : (
                    <Stepper key={f.path} field={f} value={Number(getPath(config, f.path) ?? f.min)} disabled={disabled}
                      onChange={(v) => set(f.path, v)} />
                  ),
                )}
              </div>
            </section>
          );
        })}
      </div>
      </div>
    </TooltipProvider>
  );
}
