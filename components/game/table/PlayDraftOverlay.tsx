import type { Dispatch, SetStateAction } from 'react';
import { needsColor, isTargeted, type Card, type Move } from '@last-card/engine';
import { Button } from '@/components/ui/button';
import { GameCard, cardLabel } from '../GameCard';
import { useT } from '@/lib/i18n/context';
import { Overlay, Picker } from './primitives';
import { WILD_COLORS, colorHex, type PlayDraft } from './helpers';

interface PlayDraftOverlayProps {
  draft: PlayDraft;
  setDraft: Dispatch<SetStateAction<PlayDraft | null>>;
  finalizeDraft: (patch: Partial<PlayDraft>) => void;
  submit: (move: Move) => void;
  hand: Card[];
  activeOpponents: { id: string; name: string }[];
  myId: string;
}

/** Collects the extra inputs a play needs - active color, target, gift card, or minus discards -
 *  driven by the effective (copied, for a recycle) card. */
export function PlayDraftOverlay({ draft, setDraft, finalizeDraft, submit, hand, activeOpponents, myId }: PlayDraftOverlayProps) {
  const t = useT();

  // RD19: a recycled minus is black, so dumping every remaining card would empty the hand on a black
  // card - illegal. (A direct, colored minus may empty the hand to win, so this only guards recycle.)
  const minusWouldEmpty =
    draft.lead.kind === 'recycle'
    && hand.filter((c) => !draft.cardIds.includes(c.id) && !(draft.minusDiscardIds ?? []).includes(c.id)).length === 0;

  // A recycle always lets you pick the active color (it wins over the copied card's color), so the
  // color step is required for it as well as for the usual color-choosing cards.
  const colorRequired = needsColor(draft.effective) || draft.lead.kind === 'recycle';
  const colorReady = !colorRequired || !!draft.chosenColor;

  const showColor = colorRequired && !draft.chosenColor;
  const showTarget = colorReady && isTargeted(draft.effective) && !draft.targetId;
  const showGift = draft.effective.kind === 'gift' && !!draft.targetId;
  const step = showColor ? 'color' : showTarget ? 'target' : showGift ? 'gift' : 'minus';
  const label = showColor ? t.game.chooseColor
    : showTarget ? t.game.choosePlayer
    : showGift ? t.game.chooseGift
    : t.game.dumpColor(t.colors[draft.effective.color]);

  return (
    <Overlay onClose={() => setDraft(null)} label={label} step={step}>
      {showColor && (
        <Picker title={t.game.chooseColor}>
          <div className="grid grid-cols-2 gap-3">
            {WILD_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={t.colors[c]}
                onClick={() => finalizeDraft({ chosenColor: c })}
                className={`flex h-24 w-32 items-center justify-center rounded-2xl border-4 border-white text-lg font-extrabold shadow-lg transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lc-yellow sm:h-28 sm:w-36 ${c === 'yellow' ? 'text-lc-ink' : 'text-white'}`}
                style={{ backgroundColor: colorHex(c) }}
              >
                {t.colors[c]}
              </button>
            ))}
          </div>
        </Picker>
      )}
      {showTarget && (
        <Picker title={t.game.choosePlayer}>
          {activeOpponents.map((o) => (
            <Button key={o.id} size="lg" variant="outline" onClick={() => finalizeDraft({ targetId: o.id })}>{o.name}</Button>
          ))}
        </Picker>
      )}
      {showGift && (
        <Picker title={t.game.chooseGift}>
          <div className="flex flex-wrap gap-2">
            {hand.filter((c) => !draft.cardIds.includes(c.id)).map((c) => (
              <button key={c.id} type="button" aria-label={cardLabel(c, t)} className="rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lc-yellow" onClick={() => submit({ type: 'play', playerId: myId, cardIds: draft.cardIds, targetId: draft.targetId, giftCardId: c.id })}>
                <GameCard card={c} />
              </button>
            ))}
          </div>
        </Picker>
      )}
      {colorReady && draft.effective.kind === 'minus' && (
        <Picker title={t.game.dumpColor(t.colors[draft.effective.color])}>
          <div className="flex max-w-md flex-wrap gap-2">
            {hand.filter((c) => c.color === draft.effective.color && !draft.cardIds.includes(c.id)).map((c) => {
              const picked = (draft.minusDiscardIds ?? []).includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-label={cardLabel(c, t)}
                  aria-pressed={picked}
                  className="rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lc-yellow"
                  onClick={() => setDraft((d) => {
                    if (!d) return d;
                    const cur = d.minusDiscardIds ?? [];
                    return { ...d, minusDiscardIds: cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id] };
                  })}
                >
                  <GameCard card={c} selected={picked} />
                </button>
              );
            })}
          </div>
          <Button
            size="lg"
            className="mt-3"
            disabled={minusWouldEmpty}
            onClick={() => submit({ type: 'play', playerId: myId, cardIds: draft.cardIds, minusDiscardIds: draft.minusDiscardIds ?? [] })}
          >
            {(draft.minusDiscardIds?.length ?? 0) > 0 ? t.game.discardN(draft.minusDiscardIds!.length) : t.game.keepAll}
          </Button>
          {minusWouldEmpty && (
            <span className="mt-2 block text-xs text-lc-red">{t.game.minusKeepOne}</span>
          )}
        </Picker>
      )}
    </Overlay>
  );
}
