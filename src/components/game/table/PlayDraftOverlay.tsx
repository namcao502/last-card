import type { Dispatch, SetStateAction } from 'react';
import { needsColor, isTargeted, type Card, type CardColor, type Move } from '@last-card/engine';
import { GameCard, cardLabel } from '../GameCard';
import { useT } from '@/lib/i18n/context';
import { panelButton, panelCancelButton } from './buttons';
import { Overlay, Picker } from './primitives';
import { ColorDiamond } from './ColorDiamond';
import { TargetPicker } from './TargetPicker';
import type { SeatRow } from '@/lib/hooks/useRoom';
import { compareHand, type PlayDraft } from './logic/helpers';

interface PlayDraftOverlayProps {
  draft: PlayDraft;
  setDraft: Dispatch<SetStateAction<PlayDraft | null>>;
  finalizeDraft: (patch: Partial<PlayDraft>) => void;
  submit: (move: Move) => void;
  hand: Card[];
  /** Colours a play may name in this room. */
  colors: readonly CardColor[];
  activeOpponents: SeatRow[];
  myId: string;
}

/** Collects the extra inputs a play needs - active color, target, gift card, or minus discards -
 *  driven by the effective (copied, for a recycle) card. */
export function PlayDraftOverlay({ draft, setDraft, finalizeDraft, submit, hand, colors, activeOpponents, myId }: PlayDraftOverlayProps) {
  const t = useT();

  // RD19: a recycled minus is black, so dumping every remaining card would empty the hand on a black
  // card - illegal. (A direct, colored minus may empty the hand to win, so this only guards recycle.)
  const wouldEmpty = (discardIds: readonly string[]): boolean =>
    draft.lead.kind === 'recycle'
    && hand.filter((c) => !draft.cardIds.includes(c.id) && !discardIds.includes(c.id)).length === 0;
  const minusWouldEmpty = wouldEmpty(draft.minusDiscardIds ?? []);
  // Same-colour cards the minus may dump; "discard all" plays at once with every one of them.
  const minusCandidates = hand.filter((c) => c.color === draft.effective.color && !draft.cardIds.includes(c.id)).sort(compareHand);
  const allIds = minusCandidates.map((c) => c.id);

  // A recycle always lets you pick the active color (it wins over the copied card's color), so the
  // color step is required for it as well as for the usual color-choosing cards.
  const colorRequired = needsColor(draft.effective) || draft.lead.kind === 'recycle';
  const colorReady = !colorRequired || !!draft.chosenColor;

  const showColor = colorRequired && !draft.chosenColor;
  const showTarget = colorReady && isTargeted(draft.effective) && !draft.targetId;
  const showGift = draft.effective.kind === 'gift' && !!draft.targetId;
  const step = showTarget ? 'target' : showGift ? 'gift' : 'minus';
  const label = showTarget ? t.game.choosePlayer
    : showGift ? t.game.chooseGift
    : t.game.dumpColor(t.colors[draft.effective.color]);

  if (showColor) return <ColorDiamond colors={colors} onPick={(c) => finalizeDraft({ chosenColor: c })} onClose={() => setDraft(null)} />;

  return (
    <Overlay onClose={() => setDraft(null)} label={label} step={step}>
      {showTarget && (
        <TargetPicker card={draft.effective} opponents={activeOpponents} onPick={(id) => finalizeDraft({ targetId: id })} />
      )}
      {showGift && (
        <Picker title={t.game.chooseGift} subtitle={activeOpponents.find((o) => o.id === draft.targetId)?.name} icon={<GameCard card={draft.effective} small />}>
          <div className="flex flex-wrap gap-2">
            {hand.filter((c) => !draft.cardIds.includes(c.id)).sort(compareHand).map((c) => (
              <button key={c.id} type="button" aria-label={cardLabel(c, t)} className="rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lc-yellow" onClick={() => submit({ type: 'play', playerId: myId, cardIds: draft.cardIds, targetId: draft.targetId, giftCardId: c.id })}>
                <GameCard card={c} />
              </button>
            ))}
          </div>
        </Picker>
      )}
      {colorReady && draft.effective.kind === 'minus' && (
        <Picker title={t.game.dumpColor(t.colors[draft.effective.color])} icon={<GameCard card={draft.effective} small />}>
          <div className="flex max-w-md flex-wrap gap-2 pt-4">
            {minusCandidates.map((c) => {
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
          <div className="mt-3 flex flex-wrap gap-2">
            {allIds.length > 0 && (
              <button
                type="button"
                className={panelButton}
                disabled={wouldEmpty(allIds)}
                onClick={() => submit({ type: 'play', playerId: myId, cardIds: draft.cardIds, minusDiscardIds: allIds })}
              >
                {t.game.discardAll(allIds.length)}
              </button>
            )}
            <button
              type="button"
              className={allIds.length > 0 ? panelCancelButton : panelButton}
              disabled={minusWouldEmpty}
              onClick={() => submit({ type: 'play', playerId: myId, cardIds: draft.cardIds, minusDiscardIds: draft.minusDiscardIds ?? [] })}
            >
              {(draft.minusDiscardIds?.length ?? 0) > 0 ? t.game.discardN(draft.minusDiscardIds!.length) : t.game.keepAll}
            </button>
          </div>
          {minusWouldEmpty && (
            <span className="mt-2 block text-xs text-lc-red">{t.game.minusKeepOne}</span>
          )}
        </Picker>
      )}
    </Overlay>
  );
}
