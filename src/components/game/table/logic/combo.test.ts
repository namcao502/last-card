import { describe, expect, it } from 'vitest';
import { createGame, isMoveLegal, mergeConfig, type Card, type CardColor, type GameState } from '@last-card/engine';
import { comboMates, comboStarters, setLegality, type ComboContext } from './combo';

let seq = 0;
const num = (color: CardColor, value: number): Card => ({ id: `n${seq++}`, color, kind: 'number', value });
const draw = (color: CardColor, value: number): Card => ({ id: `d${seq++}`, color, kind: 'draw', value });
const mult = (color: CardColor = 'black'): Card => ({ id: `m${seq++}`, color, kind: 'mult', value: null });
const skip = (): Card => ({ id: `s${seq++}`, color: 'red', kind: 'skip', value: null });

type PubPatch = Partial<ComboContext['pub']>;
const ctx = (top: Card, patch: PubPatch = {}, extra: Partial<Omit<ComboContext, 'pub'>> = {}): ComboContext => ({
  pub: {
    discardTop: top, currentColor: top.color, colorLocked: false, pending: null, pendingUntil: null,
    goAgain: false, phase: 'playing', ...patch,
  },
  handSize: 10,
  drawnPlayableCardId: null,
  ...extra,
});
const normal = ctx(num('red', 1));
const stack4 = { total: 4, topValue: 4, source: 'colorDraw' } as const;

describe('comboMates', () => {
  it('finds the pair partner', () => {
    const a = num('red', 5), b = num('red', 5), c = num('blue', 5), d = num('red', 8);
    expect(comboMates([a, b, c, d], a, normal)).toEqual([b.id]);
  });

  it('finds a run of 3', () => {
    const a = num('red', 3), b = num('red', 4), c = num('red', 5), d = num('red', 9);
    expect(comboMates([a, b, c, d], b, normal).sort()).toEqual([a.id, c.id].sort());
  });

  it('does not treat a 2-value chain as a run', () => {
    const a = num('red', 3), b = num('red', 4);
    expect(comboMates([a, b], a, normal)).toEqual([]);
  });

  it('includes a duplicate value inside the chain', () => {
    const a = num('red', 3), b = num('red', 4), b2 = num('red', 4), c = num('red', 5);
    expect(comboMates([a, b, b2, c], a, normal).sort()).toEqual([b.id, b2.id, c.id].sort());
  });

  it('gives a black number no mates', () => {
    const a = num('black', 5), b = num('black', 5);
    expect(comboMates([a, b], a, normal)).toEqual([]);
  });

  it('gives a lone special none', () => {
    const s = skip();
    expect(comboMates([s, draw('red', 4)], s, normal)).toEqual([]);
  });

  it('x2_NotOfferedWithoutPendingStack', () => {
    const d = draw('red', 4), m = mult();
    expect(comboMates([d, m], d, normal)).toEqual([]);
    expect(comboMates([d, m], m, normal)).toEqual([]);
  });

  it('x2_OfferedOnPendingStackItCanAnswer', () => {
    const d = draw('red', 4), m = mult();
    const c = ctx(draw('blue', 4), { pending: stack4 });
    expect(comboMates([d, m], d, c)).toEqual([m.id]);
    expect(comboMates([d, m], m, c)).toEqual([d.id]);
  });

  it('divPair_OfferedOnlyOnAStack_AndNeverAsTheLastTwoCards', () => {
    const a: Card = { id: 'v1', color: 'black', kind: 'div', value: 2 }, b: Card = { ...a, id: 'v2' };
    const onStack = ctx(draw('red', 4), { pending: { ...stack4 } });
    expect(comboMates([a, b, num('red', 5)], a, onStack)).toEqual(['v2']);
    expect(setLegality([a, b], onStack)).toEqual({ ok: true });
    expect(comboMates([a, b], a, { ...onStack, handSize: 2 })).toEqual([]);
    expect(comboMates([a, b], a, normal)).toEqual([]);
    expect(setLegality([a, b], normal)).toEqual({ ok: false, reason: 'x2NeedsStack' });
  });

  it('x2_NotOfferedWhenDrawCannotStack', () => {
    const d = draw('red', 2), m = mult();
    const c = ctx(draw('blue', 4), { pending: stack4 });
    expect(comboMates([d, m], d, c)).toEqual([]);
    expect(comboMates([d, m], m, c)).toEqual([]);
  });

  it('pair_NotOfferedWhileStackPending', () => {
    const a = num('red', 5), b = num('red', 5);
    expect(comboMates([a, b], a, ctx(draw('blue', 4), { pending: stack4 }))).toEqual([]);
  });

  it('noCombos_DuringPendingUntil / bombResponse / drawnPlayable', () => {
    const a = num('red', 5), b = num('red', 5), d = draw('red', 4), m = mult();
    const hand = [a, b, d, m];
    for (const c of [
      ctx(num('red', 1), { pendingUntil: { color: 'red' } }),
      ctx(num('red', 1), { phase: 'bombResponse' }),
      ctx(num('red', 1), {}, { drawnPlayableCardId: a.id }),
    ]) {
      expect(comboMates(hand, a, c)).toEqual([]);
      expect(comboMates(hand, d, c)).toEqual([]);
    }
  });

  it('run_LowerUnplayableMateNotOffered', () => {
    // Top green 6: red cards only play by value, so only red 6 is playable.
    const r5 = num('red', 5), r6 = num('red', 6), r7 = num('red', 7), r8 = num('red', 8);
    const c = ctx(num('green', 6));
    expect(comboMates([r5, r6, r7], r6, c)).toEqual([]);          // 6+7 is not a run, 5 would lead
    expect(comboMates([r5, r6, r7, r8], r6, c).sort()).toEqual([r7.id, r8.id].sort());
    expect(comboMates([r5, r6, r7, r8], r7, c).sort()).toEqual([r6.id, r8.id].sort());
  });

  it('run_LowerPlayableMateOffered', () => {
    const r5 = num('red', 5), r6 = num('red', 6), r7 = num('red', 7);
    expect(comboMates([r5, r6, r7], r6, normal).sort()).toEqual([r5.id, r7.id].sort());
  });
});

describe('comboStarters', () => {
  it('keeps only playable cards with mates', () => {
    const a = num('red', 5), b = num('red', 5), c = num('green', 2);
    expect(comboStarters([a, b, c], (x) => x.id === a.id, normal)).toEqual([a.id]);
    expect(comboStarters([a, b, c], () => true, normal)).toEqual([a.id, b.id]);
  });

  it('does not start a pair while a stack is pending', () => {
    const a = num('red', 5), b = num('red', 5);
    expect(comboStarters([a, b], () => true, ctx(draw('blue', 4), { pending: stack4 }))).toEqual([]);
  });
});

describe('setLegality', () => {
  it('setLegality_ValidPairOk', () => {
    expect(setLegality([num('red', 5), num('red', 5)], normal)).toEqual({ ok: true });
  });

  it('setLegality_RunLeadMustBePlayable', () => {
    const c = ctx(num('green', 6));
    const run = [num('red', 5), num('red', 6), num('red', 7)];
    expect(setLegality(run, c)).toEqual({ ok: false, reason: 'leadNotPlayable' });
    expect(setLegality(run.slice(1).concat(num('red', 8)), c)).toEqual({ ok: true });
  });

  it('setLegality_GoAgainNeedsCurrentColor', () => {
    const c = ctx(num('blue', 5), { currentColor: 'red', goAgain: true });
    expect(setLegality([num('green', 5), num('green', 5)], c)).toEqual({ ok: false, reason: 'mustContinueColor' });
  });

  it('setLegality_CannotFinishOnBlack', () => {
    const c = ctx(draw('blue', 4), { pending: stack4 }, { handSize: 2 });
    expect(setLegality([draw('red', 4), mult()], c)).toEqual({ ok: false, reason: 'cannotFinishBlack' });
  });

  it('rejects x2 without a stack and non-x2 sets on a stack', () => {
    expect(setLegality([draw('red', 4), mult()], normal)).toEqual({ ok: false, reason: 'x2NeedsStack' });
    expect(setLegality([num('red', 5), num('red', 5)], ctx(draw('blue', 4), { pending: stack4 })))
      .toEqual({ ok: false, reason: 'stackOnlyX2' });
    expect(setLegality([draw('red', 2), mult()], ctx(draw('blue', 4), { pending: stack4 })))
      .toEqual({ ok: false, reason: 'x2CannotStack' });
  });

  it('rejects any multi-card play in restricted states', () => {
    const pair = [num('red', 5), num('red', 5)];
    expect(setLegality(pair, ctx(num('red', 1), { phase: 'bombResponse' }))).toEqual({ ok: false, reason: 'noCombos' });
    expect(setLegality(pair, ctx(num('red', 1), { pendingUntil: { color: 'red' } }))).toEqual({ ok: false, reason: 'noCombos' });
    expect(setLegality(pair, ctx(num('red', 1), {}, { drawnPlayableCardId: 'x' }))).toEqual({ ok: false, reason: 'noCombos' });
  });

  it('reports invalid for a set the engine cannot classify', () => {
    expect(setLegality([num('red', 5), num('blue', 6)], normal)).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('setLegality vs engine isMoveLegal', () => {
  const build = (hand: Card[], top: Card, patch: Partial<GameState>): GameState => {
    const g = createGame([{ id: 'a', name: 'A', isBot: false }, { id: 'b', name: 'B', isBot: false }], mergeConfig({}), 'seed');
    return { ...g, turnIndex: 0, discardPile: [top], currentColor: top.color,
      players: g.players.map((p, i) => (i === 0 ? { ...p, hand } : p)), ...patch };
  };

  it('every accepted set is accepted by the engine', () => {
    const r5 = num('red', 5), r5b = num('red', 5), r6 = num('red', 6), r7 = num('red', 7), g7 = num('green', 7);
    const d4 = draw('red', 4), d2 = draw('blue', 2), m = mult(), b9 = num('blue', 9);
    const extra = [r5, r5b, r6, r7, g7, d4, d2, m, b9];
    const small = [d4, m];
    const scenarios: { hand: Card[]; top: Card; patch: Partial<GameState> }[] = [
      { hand: extra, top: num('red', 6), patch: {} },
      { hand: extra, top: num('green', 6), patch: {} },
      { hand: extra, top: num('blue', 4), patch: { goAgain: true, currentColor: 'red' } },
      { hand: extra, top: draw('blue', 4), patch: { pending: stack4 } },
      { hand: extra, top: draw('blue', 4), patch: { pending: { total: 6, topValue: 6, source: 'colorDraw' } } },
      { hand: small, top: draw('blue', 4), patch: { pending: stack4 } },
      { hand: extra, top: num('red', 6), patch: { phase: 'bombResponse' } },
    ];
    let accepted = 0;
    for (const s of scenarios) {
      const state = build(s.hand, s.top, s.patch);
      const c: ComboContext = {
        pub: {
          discardTop: s.top, currentColor: state.currentColor, colorLocked: state.colorLocked, pending: state.pending,
          pendingUntil: state.pendingUntil, goAgain: state.goAgain, phase: state.phase,
        },
        handSize: s.hand.length, drawnPlayableCardId: null,
      };
      for (let mask = 1; mask < 1 << s.hand.length; mask++) {
        const set = s.hand.filter((_, i) => (mask & (1 << i)) !== 0);
        if (set.length < 2 || set.length > 4) continue;
        if (setLegality(set, c).ok) {
          accepted++;
          const res = isMoveLegal(state, { type: 'play', playerId: 'a', cardIds: set.map((x) => x.id), chosenColor: 'red' });
          expect(res.ok, JSON.stringify(set)).toBe(true);
        }
      }
    }
    expect(accepted).toBeGreaterThan(5);
  });
});
