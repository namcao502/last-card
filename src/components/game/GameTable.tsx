import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { LayoutGroup, MotionConfig, useAnimationControls } from 'motion/react';
import { classifySet, colorsOf, maxHandOf, needsColor, isTargeted, WIN_TEXT, type Card, type Move, type LogEntry } from '@last-card/engine';
import { useGameSource } from './source/GameSource';
import { GameCard, cardLabel } from './GameCard';
import { cardInfo } from '@/lib/cards/info';
import { GameLog } from './GameLog';
import { VictoryOverlay } from './VictoryOverlay';
import { useT } from '@/lib/i18n/context';
import { ServerError, translateServerError } from '@/lib/server-errors';
import { playSound, type SoundName } from '@/lib/sound';
import { Overlay, Picker } from './table/primitives';
import { PeekOverlay } from './table/PeekOverlay';
import { PlayDraftOverlay } from './table/PlayDraftOverlay';
import { visibleHand, isPendingSettled, type PendingPlay } from './table/logic/pending-play';
import { Seats, opponentOrder } from './table/Seats';
import { seatAngle, seatParams } from './table/logic/table-shape';
import { cancelButton, frameButton, panelButton, panelCancelButton } from './table/buttons';
import { Hand } from './table/Hand';
import { Tray, type PileEntry } from './table/Tray';
import { Confetti, Stamp } from './table/Effects';
import { stampFor, type StampInfo } from './table/logic/stamp';
import { fxEventsFrom, type FxKind } from './table/logic/fx-events';
import { TableFx, type TableFxEvent } from './table/TableFx';
import { DuelLink } from './table/SpecialFx';
import { impactSpec, impactTier, LAND_DELAY_S, stackGrowth } from './table/logic/impact';
import type { Impact } from './table/Effects';
import { HintPill, hintText } from './table/HintPill';
import { NoticeBanner, type ShownNotice } from './table/NoticeBanner';
import { GameClock } from './table/GameClock';
import { AchievementToast } from './table/AchievementToast';
import { RimArrows } from './table/RimArrows';
import { newDrawReveals, REVEAL_HOLD_MS, type DrawReveal } from './table/logic/draw-reveal';
import { noticeFor, type NoticeSnapshot } from './table/logic/notice';
import { hintFor, pillHintFor } from './table/logic/hint';

const INFO_MS = 2600;

/** Plain-text face of the top card for a sentence: the number, +N, or the card's short name. */
function cardFace(card: Card, t: ReturnType<typeof useT>): string {
  if (card.kind === 'number' || ((card.kind === 'draw' || card.kind === 'reverseDraw') && card.value !== null)) {
    return card.kind === 'number' ? String(card.value) : `+${card.value}`;
  }
  const info = cardInfo(card, t);
  return info.short || info.name;
}
import { Stage } from './table/Stage';
import { CornerControls } from './table/CornerControls';
import { TableDrawer } from './table/TableDrawer';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';
import { useTableTheme } from '@/lib/theme';
import { useTableMusic } from '@/lib/music/useTableMusic';
import {
  ACTIONABLE_PHASES, DISCARD_PILE_MAX, compareHand,
  isCardPlayable, colorHex, seatName, type PlayDraft,
} from './table/logic/helpers';

const FX_SOUND: Record<FxKind, SoundName> = {
  shield: 'shield', counter: 'counter', reverse: 'whoosh', x2: 'x2', halve: 'halve',
  skip: 'skip', playAgain: 'again', wild: 'wave', bomb: 'bomb', duel: 'duel',
  steal: 'flick', gift: 'flick', swap: 'flick', eye: 'eye', drawUntil: 'wave', recycle: 'whoosh',
};

// Online-only pieces pull in the Firebase SDKs; load them only when mode === 'online'.
/** From this width the side panel docks beside the table (below it, a drawer behind the chat button). */
const DOCK_QUERY = '(min-width: 1440px)';

const OnlineDrawer = lazy(() => import('./OnlineOnly').then((m) => ({ default: m.OnlineDrawer })));
const ConnectionBanner = lazy(() => import('./OnlineOnly').then((m) => ({ default: m.ConnectionBanner })));


export function GameTable() {
  const {
    mode, roomId, myId: sourceMyId, meta, seats, pub, presence, hand: handState,
    peek, dismissPeek: dismiss, submitMove, setPaused,
  } = useGameSource();
  const { cards: hand, drawnPlayableCardId } = handState;
  const t = useT();
  const navigate = useNavigate();

  // Combo mode: null = off, otherwise the ids picked so far (may be empty).
  const [combo, setCombo] = useState<string[] | null>(null);
  // a play awaiting extra input (color / target / gift / minus discards). `effective` is the card
  // whose inputs we collect - the copied card for a recycle, otherwise the lead itself.
  const [draft, setDraft] = useState<PlayDraft | null>(null);
  // a card whose effect the player is inspecting
  const [inspect, setInspect] = useState<Card | null>(null);
  const [pauseBusy, setPauseBusy] = useState(false);
  const [theme, setTheme] = useTableTheme();
  // Softer on my turn and while a bomb or a duel is on.
  useTableMusic(theme, !!pub && (pub.turnId === sourceMyId || pub.phase === 'bombResponse' || pub.phase === 'duel'));
  // Wide screens keep the history / chat panel open beside the table.
  const docked = useMediaQuery(DOCK_QUERY);
  // Bumped with every stamp so the mascot cheers (a winner adds one more).
  const [cheerKey, setCheerKey] = useState(0);
  const cheer = useCallback(() => setCheerKey((k) => k + 1), []);
  // Id of the hand card currently being dragged toward the table (HTML5 drag-and-drop, desktop).
  const [dragId, setDragId] = useState<string | null>(null);
  // Stamp for the newest log entry that earns one; `seq` remounts it.
  const [stamp, setStamp] = useState<{ info: StampInfo; seq: number } | null>(null);
  const lastSeqRef = useRef<number | null>(null);
  const [tableFx, setTableFx] = useState<TableFxEvent | null>(null);
  const turnId = pub?.turnId;
  const stackTotal = pub?.pending?.total;
  const currentColor = pub?.currentColor;
  useEffect(() => {
    const raw = (Array.isArray(pub?.log) ? pub?.log : Object.values(pub?.log ?? {})) as LogEntry[];
    const entries = raw.filter((x): x is LogEntry => !!x);
    if (entries.length === 0) return;
    const prev = lastSeqRef.current;
    lastSeqRef.current = entries[entries.length - 1].seq;
    if (prev === null) return;   // entries present on mount are not new
    // Special cards: show the newest effect where it happens on the table.
    const fx = fxEventsFrom(entries, prev).at(-1);
    if (fx) {
      playSound(FX_SOUND[fx.kind]);
      const halve = fx.kind === 'halve';
      setTableFx({
        key: fx.seq, kind: fx.kind, actorId: fx.actorId, onStack: fx.onStack, targetId: fx.targetId, recycled: fx.recycled,
        // A recycle always picks the colour, but its log line carries none: read it off the table.
        color: fx.color ?? (fx.recycled ? currentColor : undefined),
        toId: halve ? fx.actorId : fx.onStack ? turnId ?? null : null,   // a /2 lands on whoever played it
        amount: halve ? fx.drew ?? null : stackTotal ?? null,
      });
    }
    for (let i = entries.length - 1; i >= 0 && entries[i].seq > prev; i--) {
      const info = stampFor(entries[i], t);
      if (info) {
        setStamp({ info, seq: entries[i].seq });
        setCheerKey((k) => k + 1);
        break;
      }
    }
  }, [pub?.log, t, turnId, stackTotal, currentColor]);

  // Discard pile: keep the last few played cards on the board (newest on top), capped at
  // DISCARD_PILE_MAX. We accumulate each new discardTop client-side as it changes.
  const [pile, setPile] = useState<PileEntry[]>([]);
  // Card id of the latest play after the first top: drives the landing puff.
  const [puffKey, setPuffKey] = useState<string | null>(null);
  const [pendingPlay, setPendingPlay] = useState<PendingPlay | null>(null);
  useEffect(() => {
    // Syncing local optimistic state to the server hand snapshot is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (pendingPlay && isPendingSettled(pendingPlay, hand)) setPendingPlay(null);
  }, [pendingPlay, hand]);
  const lastTopRef = useRef<string | null>(null);
  useEffect(() => {
    const top = pub?.discardTop;
    if (!top || top.id === lastTopRef.current) return;
    const hadTop = lastTopRef.current !== null;   // the first top seen on mount is not a new play
    lastTopRef.current = top.id;
    if (hadTop) { playSound('play'); setPuffKey(top.id); }
    // Fly the new top card in from the SEAT of whoever produced it (the last play/shield/counter),
    // mapped onto the opponent arch (me: from below).
    const myUid = sourceMyId;
    const log = (Array.isArray(pub?.log) ? pub?.log : Object.values(pub?.log ?? {})) as LogEntry[];
    let actorId = myUid;
    for (let i = log.length - 1; i >= 0; i--) {
      const e = log[i];
      if (e && (e.kind === 'play' || e.kind === 'shield' || e.kind === 'counter') && e.actorId) { actorId = e.actorId; break; }
    }
    const opponents = opponentOrder(seats, myUid);
    const k = opponents.findIndex((s) => s.id === actorId);
    // Rough fly-in offset from the pile toward the actor's seat on the round table.
    const angle = (seatAngle(seatParams(opponents.length)[Math.max(0, k)] ?? 0.5, false) * Math.PI) / 180;
    const REACH = { x: 360, y: 260 };
    const fromX = k >= 0 ? Math.cos(angle) * REACH.x : 0;
    const fromY = k >= 0 ? Math.sin(angle) * REACH.y : 230;   // me / unknown: from below
    const fromMe = actorId === myUid;
    // A multi-card play shows every card: take them from the newest play entry holding the top card.
    let playEntry: LogEntry | undefined;
    for (let i = log.length - 1; i >= 0 && !playEntry; i--) {
      const e = log[i];
      if (e && e.kind === 'play' && e.cards && e.cards.some((c) => c.id === top.id)) playEntry = e;
    }
    const group = playEntry ? String(playEntry.seq) : top.id;
    const batch = playEntry && playEntry.cards
      ? [...playEntry.cards.filter((c) => c.id !== top.id), top]
      : [top];
    setPile((prev) => {
      const fresh = batch
        .filter((c) => !prev.some((p) => p.card.id === c.id))
        .map((card): PileEntry => ({ card, fromX, fromY, fromMe, group }));
      if (fresh.length === 0) return prev;
      return [...prev, ...fresh].slice(-Math.max(DISCARD_PILE_MAX, fresh.length + 2));
    });
    // Only discardTop change appends (lastTopRef guards dups); the rest are read for the fly-in origin.
  }, [pub?.discardTop, pub?.log, seats, sourceMyId]);

  // One-off info line shown in the hint pill for INFO_MS, then the pill returns to the state text.
  const [info, setInfo] = useState<{ text: string; id: number } | null>(null);
  const infoIdRef = useRef(0);
  const showInfo = useCallback((text: string) => setInfo({ text, id: ++infoIdRef.current }), []);
  useEffect(() => {
    if (!info) return;
    const timer = setTimeout(() => setInfo((cur) => (cur?.id === info.id ? null : cur)), INFO_MS);
    return () => clearTimeout(timer);
  }, [info]);

  // Auto-draw for the active player when they have no legal move: there is nothing to
  // decide, so draw (or take the stack / accept the bomb or swap) on their behalf after a short
  // beat. Guarded once per turn. The drawn-playable choice state is excluded.
  const autoDrewRef = useRef('');
  useEffect(() => {
    if (!pub || !meta || meta.paused) return;
    const myId = sourceMyId;
    if (pub.turnId !== myId) return;
    const me = seats.find((s) => s.id === myId);
    if (me?.isAudience || me?.status === 'out') return;
    if (drawnPlayableCardId) return;
    if (!ACTIONABLE_PHASES.includes(pub.phase)) return;
    if (hand.length === 0 || hand.some((c) => isCardPlayable(c, pub, drawnPlayableCardId))) return;
    // Practice has no turnDeadline, so the newest log seq tells one turn from the next.
    const logArr = (Array.isArray(pub.log) ? pub.log : Object.values(pub.log ?? {})) as LogEntry[];
    const key = `${pub.turnId}:${pub.turnDeadline ?? ''}:${logArr.at(-1)?.seq ?? ''}`;
    if (autoDrewRef.current === key) return;
    const timer = setTimeout(() => {
      autoDrewRef.current = key;
      if (pub.phase !== 'targetResponse') showInfo(t.game.autoDrawing);   // accepting a swap draws nothing
      submitMove({ type: 'draw', playerId: myId })
        .catch((e) => toast.error(translateServerError(e, t) || t.errors.moveRejected));
    }, 700);
    return () => clearTimeout(timer);
  }, [pub, meta, seats, sourceMyId, drawnPlayableCardId, hand, submitMove, t, showInfo]);

  // Notice banner: noticeFor() compares the previous snapshot with this one, so it fires on transitions only.
  const [notice, setNotice] = useState<ShownNotice | null>(null);
  const noticePrevRef = useRef<NoticeSnapshot | null>(null);
  const noticeIdRef = useRef(0);
  useEffect(() => {
    if (!pub || !meta) return;
    const hint = hintFor(pub);
    const turnBody = hint.kind === 'bomb' ? t.game.bombYour
      : hint.kind === 'swap' && pub.targetResponse ? t.game.swapYour(seatName(seats, pub.targetResponse.actorId))
      : hint.kind === 'duel' && pub.duel
        ? t.game.duel(seatName(seats, pub.duel.challengerId), seatName(seats, pub.duel.opponentId), seatName(seats, pub.turnId))
        : hint.kind === 'match'
          ? t.game.notice.turnMatch(cardFace(hint.top, t), t.colors[hint.color])
          : hint.kind === 'locked' ? t.game.notice.turnLocked(t.colors[hint.color])
          : hintText(hint, '', t);
    const log = (Array.isArray(pub.log) ? pub.log : Object.values(pub.log ?? {})) as LogEntry[];
    const snap: NoticeSnapshot = {
      phase: pub.phase, paused: meta.paused === true, turnId: pub.turnId,
      pendingTotal: pub.pending?.total ?? 0, pendingUntilColor: pub.pendingUntil?.color ?? null,
      duel: pub.duel ? { challengerId: pub.duel.challengerId, opponentId: pub.duel.opponentId } : null,
      bombPending: pub.bombResponse?.pending ?? [], swap: pub.targetResponse ?? null, turnBody, handLimit: maxHandOf(meta.config),
      seats: seats.map((s) => ({ id: s.id, name: s.name, status: s.status, isAudience: s.isAudience === true })),
      log: log.filter((x): x is LogEntry => !!x),
    };
    const found = noticeFor(noticePrevRef.current, snap, sourceMyId, t);
    noticePrevRef.current = snap;
    if (!found) return;
    // Only the elimination notice is a banner; events go to the pill, state notices already live there.
    if (found.channel === 'banner') setNotice({ ...found, id: ++noticeIdRef.current });
    if (found.channel === 'pill') showInfo(found.pillText);
    if (found.sound) playSound(found.sound);
    if (found.tone === 'turn' && typeof navigator !== 'undefined') navigator.vibrate?.(180);
  }, [pub, meta, seats, sourceMyId, t, showInfo]);
  const dismissNotice = useCallback((id: number) => setNotice((cur) => (cur?.id === id ? null : cur)), []);

  // Penalty draws are public: show the drawn cards to every seat. The first snapshot only sets the baseline,
  // so a reconnect does not replay old draws.
  const [drawReveals, setDrawReveals] = useState<DrawReveal[]>([]);
  const revealSeqRef = useRef<number | null>(null);
  useEffect(() => {
    if (!pub) return;
    const log = ((Array.isArray(pub.log) ? pub.log : Object.values(pub.log ?? {})) as LogEntry[]).filter((x): x is LogEntry => !!x);
    const lastSeq = log.at(-1)?.seq ?? -1;
    const prevSeq = revealSeqRef.current;
    revealSeqRef.current = lastSeq;
    if (prevSeq === null) return;
    const reveals = newDrawReveals(log, prevSeq);
    if (reveals.length === 0) return;
    // A newer draw by the same seat replaces its bubble; each bubble clears itself after REVEAL_HOLD_MS.
    setDrawReveals((cur) => [...cur.filter((r) => !reveals.some((n) => n.playerId === r.playerId)), ...reveals]);
    const seqs = new Set(reveals.map((r) => r.seq));
    setTimeout(() => setDrawReveals((cur) => cur.filter((r) => !seqs.has(r.seq))), REVEAL_HOLD_MS);
  }, [pub]);

  // Announce the moment a player drops to a single card (rising edge only, so re-renders don't re-fire).
  const handCountsRef = useRef<Record<string, number>>({});
  useEffect(() => {
    for (const s of seats) {
      if (s.isAudience) continue;
      const prev = handCountsRef.current[s.id];
      if (prev !== undefined && prev !== 1 && s.handCount === 1 && s.status === 'active') {
        showInfo(t.game.lastCardLeft(s.name));
      }
      handCountsRef.current[s.id] = s.handCount;
    }
  }, [seats, t, showInfo]);

  // Sounds for my own hand growing (not the initial deal / first load) and for the winner appearing.
  const handLenRef = useRef<number | null>(null);
  useEffect(() => {
    const prev = handLenRef.current;
    handLenRef.current = hand.length;
    if (prev !== null && prev > 0 && hand.length > prev) playSound('draw');
  }, [hand.length]);
  const winnerId = pub?.winnerId ?? null;
  const winnerRef = useRef<string | null>(null);
  useEffect(() => {
    if (winnerId && !winnerRef.current) playSound('win');
    winnerRef.current = winnerId;
  }, [winnerId]);

  // A play that grows the draw stack lands with weight: the more cards it adds (x2 counts double),
  // the harder the tray shakes and the lower the thud. MotionConfig reducedMotion="user" drops the shake.
  const pileShake = useAnimationControls();
  const pendingTotal = pub?.pending?.total ?? 0;
  const pendingRef = useRef(0);
  const [impact, setImpact] = useState<Impact | null>(null);
  useEffect(() => {
    const tier = impactTier(stackGrowth(pendingRef.current, pendingTotal));
    pendingRef.current = pendingTotal;
    if (tier === 0) return;
    const { shakePx: a, dipPx } = impactSpec(tier);
    void pileShake.start({
      x: [0, -a, a, -a * 0.6, a * 0.6, -a * 0.25, 0],
      y: [0, dipPx, 0, 0, 0, 0, 0],
      transition: { duration: 0.3 + tier * 0.06, delay: LAND_DELAY_S },
    });
    playSound(`impact${tier}`);
    setImpact((prev) => ({ key: (prev?.key ?? 0) + 1, tier }));
  }, [pendingTotal, pileShake]);

  if (!pub || !meta) return <div className="p-10 text-center text-muted-foreground">{t.game.dealing}</div>;

  const timerDeadline = ACTIONABLE_PHASES.includes(meta.phase) ? (pub.turnDeadline ?? null) : null;

  const myId = sourceMyId;
  const myTurn = pub.turnId === myId;
  const me = seats.find((s) => s.id === myId);
  const iAmAudience = me?.isAudience === true;
  const eliminated = me?.status === 'out';
  const watching = iAmAudience ? 'spectator' : eliminated ? 'out' : null;
  const isHost = meta.hostId === myId;
  const canPause = ACTIONABLE_PHASES.includes(meta.phase);
  const turnSeat = canPause ? seats.find((s) => s.id === pub.turnId) : undefined;
  const turnBadge = turnSeat ? { id: turnSeat.id, name: turnSeat.name, photoUrl: turnSeat.photoUrl, mine: turnSeat.id === myId } : null;

  // Newest meaningful action by another player, derived from the log (no state). Seats pops it
  // briefly over that seat, keyed by `seq` so each new action re-triggers the badge.
  const logArr = (Array.isArray(pub.log) ? pub.log : Object.values(pub.log ?? {})) as LogEntry[];
  const e = logArr.findLast((x) => x && !x.detail && x.actorId && x.kind !== 'system');
  const lastAction = e && e.actorId !== myId && ['play', 'shield', 'counter', 'draw', 'eliminate'].includes(e.kind)
    ? { seatId: e.actorId, text: e.text, seq: e.seq }
    : null;

  const togglePause = async (pause: boolean) => {
    setPauseBusy(true);
    try { await setPaused?.(pause); }
    catch (e) { toast.error(translateServerError(e, t) || t.errors.pauseError); }
    finally { setPauseBusy(false); }
  };

  const submit = async (move: Move) => {
    setCombo(null); setDraft(null);
    // Optimistic play: hide the cards at once so they fly to the pile; cleared when the hand
    // settles (effect above) or on error, which makes them fly back.
    if (move.type === 'play') {
      const cards = move.cardIds.map((id) => hand.find((c) => c.id === id)).filter(Boolean) as Card[];
      setPendingPlay({ cardIds: move.cardIds, cards });
    }
    try { await submitMove(move); }
    catch (e) {
      setPendingPlay(null);
      toast.error(translateServerError(e, t) || t.errors.moveRejected);
    }
  };

  const clientPlayable = (c: Card): boolean => isCardPlayable(c, pub, drawnPlayableCardId);
  // The card whose extra inputs a play needs: a recycle takes on the card it copies (seen through
  // recycle chains by the server via pub.recycleCopies), otherwise the lead itself.
  const effectiveOf = (lead: Card): Card => lead.kind === 'recycle' ? (pub.recycleCopies ?? lead) : lead;

  // Play a set of cards: a tapped card, the combo picks, or a card dragged to the tray.
  const tryPlay = (ids: string[]) => {
    if (pendingPlay) return;
    const cards = ids.map((id) => hand.find((c) => c.id === id)).filter(Boolean) as Card[];
    // Shield / counter are played by tapping the card; the engine takes a dedicated move for them.
    const only = cards.length === 1 ? cards[0] : null;
    if (only?.kind === 'shield') { submit({ type: 'shield', playerId: myId }); return; }
    if (only?.kind === 'counter') { submit({ type: 'counter', playerId: myId }); return; }
    const res = classifySet(cards);
    if (!res.ok) { toast.error(translateServerError(new ServerError(res.reason, res.code, res.details), t)); return; }
    const lead = res.combo.lead;
    const effective = effectiveOf(lead);   // for a recycle, the card it copies (may need color/target/gift/minus)
    const isRecycle = lead.kind === 'recycle';   // a recycle always lets you choose the active color
    if (effective.kind === 'minus') {
      // Let the player pick which same-color cards to dump; skip the prompt if there are none.
      // A recycled minus still needs its color choice, so it always drafts.
      const sameColor = hand.filter((c) => c.color === effective.color && !ids.includes(c.id));
      if (sameColor.length === 0 && !isRecycle) { submit({ type: 'play', playerId: myId, cardIds: ids }); return; }
      setDraft({ cardIds: ids, lead, effective, minusDiscardIds: [] });
      return;
    }
    if (isRecycle || needsColor(effective) || isTargeted(effective) || effective.kind === 'gift') {
      setDraft({ cardIds: ids, lead, effective });
      return;
    }
    submit({ type: 'play', playerId: myId, cardIds: ids });
  };

  // finalize a drafted play once all required inputs are present
  const finalizeDraft = (patch: Partial<NonNullable<typeof draft>>) => {
    const d = { ...draft!, ...patch };
    const needColor = (needsColor(d.effective) || d.lead.kind === 'recycle') && !d.chosenColor;
    const needTarget = isTargeted(d.effective) && !d.targetId;
    const needGift = d.effective.kind === 'gift' && !(d as { giftCardId?: string }).giftCardId;
    if (needColor || needTarget || needGift) { setDraft(d); return; }
    const move: Move = { type: 'play', playerId: myId, cardIds: d.cardIds, chosenColor: d.chosenColor, targetId: d.targetId } as Move;
    submit(move);
  };

  const activeOpponents = seats.filter((s) => s.id !== myId && s.status === 'active');

  const sortedHand = visibleHand([...hand].sort(compareHand), pendingPlay);   // display order only
  // Pending cards sit on top of the pile with the same layoutId, so they fly straight from the hand.
  const pileView = [
    ...pile,
    ...(pendingPlay?.cards ?? [])
      .filter((c) => !pile.some((p) => p.card.id === c.id))
      .map((card) => ({ card, fromX: 0, fromY: 0, fromMe: true, group: 'pending' })),
  ];
  const myActionableTurn = myTurn && !meta.paused && !iAmAudience && !eliminated && ACTIONABLE_PHASES.includes(pub.phase);
  const showDrawTag = myActionableTurn && pub.phase !== 'targetResponse' && (!!pub.pending || !hand.some(clientPlayable));
  // Contextual buttons shown above the hand (not in combo mode).
  const drawMove = () => submit({ type: 'draw', playerId: myId });
  const actions = eliminated || !myTurn ? null
    : pub.phase === 'bombResponse' ? <button type="button" className={frameButton} onClick={drawMove}>{t.game.accept}</button>
    : pub.phase === 'targetResponse' ? <button type="button" className={frameButton} onClick={drawMove}>{t.game.acceptSwap}</button>
    : pub.pending ? <button type="button" className={frameButton} onClick={drawMove}>{t.game.drawAmount(pub.pending.total)}</button>
    : pub.pendingUntil ? <button type="button" className={frameButton} onClick={drawMove}>{t.game.drawUntil(t.colors[pub.pendingUntil.color])}</button>
    : drawnPlayableCardId ? (
      <>
        <button type="button" className={cancelButton} onClick={drawMove}>{t.game.keepCard}</button>
        <span className="rounded-full bg-lc-ink/70 px-3 py-1 text-sm font-semibold text-lc-ivory">{t.game.drewPlayable}</span>
      </>
    )
    : null;
  const pickingColor = !!draft && (needsColor(draft.effective) || draft.lead.kind === 'recycle') && !draft.chosenColor;
  const activeSeat = seats.find((s) => s.id === pub.turnId);
  const hint = pillHintFor(pub, {
    myTurn,
    active: { id: pub.turnId, name: seatName(seats, pub.turnId), photoUrl: activeSeat?.photoUrl },
    // The draw that knocked me out was announced as a favour to me; it no longer applies.
    info: watching !== null && info?.text === t.game.autoDrawing ? null : info?.text ?? null,
    pickColorTop: pickingColor ? pub.discardTop : null,
  });
  const hintMessage = hint.kind === 'duel' && pub.duel
    ? t.game.duel(seatName(seats, pub.duel.challengerId), seatName(seats, pub.duel.opponentId), seatName(seats, pub.turnId))
    : hint.kind === 'swap' && pub.targetResponse ? t.game.swapYour(seatName(seats, pub.targetResponse.actorId))
    : '';
  const overlay = (
    <>
      <RimArrows opponents={opponentOrder(seats, myId).length} direction={pub.direction} />
      <TableFx fx={tableFx} />
      {pub.duel && <DuelLink ids={[pub.duel.challengerId, pub.duel.opponentId]} />}
      <Seats spotlight={pub.duel ? [pub.duel.challengerId, pub.duel.opponentId] : undefined} seats={seats} myId={myId} presence={presence} deadline={timerDeadline} clockOn={canPause && !meta.paused} callout={lastAction} drawReveals={drawReveals} />
      <Tray
        pile={pileView}
        drawCount={pub.drawCount}
        cardsLeft={pub.cardsLeft}
        passesLeft={pub.winnerId ? null : pub.passesLeft}
        pendingTotal={pub.pending ? pub.pending.total : null}
        currentColor={pub.currentColor}
        canDraw={myTurn && !eliminated && !pendingPlay}
        showDrawTag={showDrawTag}
        dropActive={dragId !== null}
        shake={pileShake}
        puffKey={puffKey}
        impact={impact}
        onDraw={() => submit({ type: 'draw', playerId: myId })}
        onDropCard={(cardId) => {
          const id = cardId || dragId;
          setDragId(null);
          if (id) tryPlay([id]);
        }}
        onInspect={setInspect}
      />
      <NoticeBanner notice={notice} onDismiss={dismissNotice} />
      <div className="pointer-events-none absolute left-1/2 top-[43%] z-40 h-0 w-0 sm:top-[37%]">
        <Stamp stamp={stamp?.info ?? null} stampKey={stamp?.seq ?? 0} />
      </div>
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
    <LayoutGroup>
    <div data-table-theme={theme} className="relative flex h-dvh overflow-hidden">
    {/* The table column; a docked side panel (wide screens) takes the right edge. */}
    <div className="relative min-w-0 flex-1">
    <Stage accent={colorHex(pub.currentColor)} cheerKey={cheerKey + (winnerId ? 1 : 0)} theme={theme} overlay={overlay}>
        {/* Spacer: the seats and tray are drawn in the overlay above. */}
        <div className="min-h-0 flex-1" />

        <div className="shrink-0 space-y-2">
        {/* No hand for someone who only watches: the status dock says so. The bar carries the contextual actions. */}
        {watching === null && (
          <Hand
            cards={sortedHand}
            myTurn={myTurn}
            active={myActionableTurn}
            locked={!!pendingPlay}
            playable={clientPlayable}
            comboCtx={{ pub, handSize: hand.length, drawnPlayableCardId }}
            combo={combo}
            onComboChange={setCombo}
            onPlay={tryPlay}
            onBlocked={() => toast.message(t.game.notPlayable)}
            dragId={dragId}
            onDragChange={setDragId}
            onInspect={setInspect}
            actions={actions}
          />
        )}

        {mode === 'online' && <Suspense fallback={null}><ConnectionBanner /></Suspense>}
        <HintPill
          hint={hint}
          message={hintMessage}
          avatar={iAmAudience ? null : { id: myId, name: me?.name ?? '', photoUrl: me?.photoUrl }}
          deadline={myActionableTurn ? timerDeadline : null}
          myTurn={myActionableTurn}
          watching={watching}
          spectators={seats.filter((s) => s.isAudience).map((s) => s.name)}
        />
        </div>
    </Stage>
    {/* Outside the Stage: its transformed box would clip a fixed full-screen layer. */}
    <VictoryOverlay key={meta.phase === 'gameOver' ? 'over' : 'live'} meta={meta} seats={seats} winnerId={pub.winnerId} timeUp={logArr.at(-1)?.text === WIN_TEXT.timeUp} />
    {winnerId && <Confetti key={winnerId} />}
    {pub.gameEndsAt != null && <GameClock endsAt={pub.gameEndsAt} />}
    <AchievementToast onMine={cheer} />

    <CornerControls
      roomCode={mode === 'online' ? meta.code : undefined}
      showExit={mode !== 'online'}
      turn={turnBadge}
      leave={mode === 'online' ? { roomId, canBecomeAudience: !iAmAudience && !eliminated } : undefined}
      onPause={setPaused && isHost && canPause && !meta.paused ? () => togglePause(true) : undefined}
      pauseBusy={pauseBusy}
      theme={theme}
      onThemeChange={setTheme}
    />
    </div>

    <TableDrawer showBadge={mode === 'online'} docked={docked}>
      {(open, setUnread) => (mode === 'online'
        ? (
          <Suspense fallback={null}>
            <OnlineDrawer open={open} onUnreadChange={setUnread} roomId={roomId} log={pub.log} seats={seats} myId={myId} isHost={isHost} />
          </Suspense>
        )
        : <div className="h-full rounded-xl border bg-card p-2 text-card-foreground"><GameLog log={pub.log} seats={seats} embedded /></div>)}
    </TableDrawer>

        {/* Paused overlay: blocks the table for everyone; only the host can resume. */}
        {meta.paused && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <Picker narrow title={t.game.pausedTitle} subtitle={t.game.pausedByHost}>
              {isHost && (
                <button type="button" className={panelButton} disabled={pauseBusy} onClick={() => togglePause(false)}>{t.game.resume}</button>
              )}
              <button type="button" className={panelCancelButton} onClick={() => navigate('/')}>{t.common.backToHome}</button>
            </Picker>
          </div>
        )}

      {/* Overlays: color / target / gift / minus pickers - driven by the effective (copied) card */}
      {draft && (
        <PlayDraftOverlay
          draft={draft}
          setDraft={setDraft}
          finalizeDraft={finalizeDraft}
          submit={submit}
          hand={hand}
          colors={colorsOf(meta.config)}
          activeOpponents={activeOpponents}
          myId={myId}
        />
      )}

      {/* Card inspect */}
      {inspect && (
        <Overlay onClose={() => setInspect(null)} label={cardInfo(inspect, t).name}>
          <Picker narrow title={cardInfo(inspect, t).name}>
            <div className="flex items-center gap-4">
              <div className="shrink-0"><GameCard card={inspect} /></div>
              <p className="text-[15px] leading-relaxed">{cardInfo(inspect, t).effect}</p>
            </div>
            <button type="button" className={panelButton} onClick={() => setInspect(null)}>{t.game.close}</button>
          </Picker>
        </Overlay>
      )}

      {/* Eye peek modal */}
      {peek && <PeekOverlay peek={peek} seats={seats} onClose={dismiss} />}
    </div>
    </LayoutGroup>
    </MotionConfig>
  );
}

// re-export so consumers can label cards if needed
export { cardLabel };
