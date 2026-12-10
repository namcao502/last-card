import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { AnimatePresence, LayoutGroup, MotionConfig, motion, useAnimationControls } from 'motion/react';
import { classifySet, needsColor, isTargeted, type Card, type Move, type LogEntry } from '@last-card/engine';
import { useGameSource } from './source/GameSource';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { GameCard, cardLabel } from './GameCard';
import { CardBack } from './CardBack';
import { cardInfo } from '@/lib/card-info';
import { GameLog } from './GameLog';
import { RoundTable } from './RoundTable';
import { RoundEndDialog } from './RoundEndDialog';
import { useT } from '@/lib/i18n/context';
import { LanguageToggle } from '@/components/LanguageToggle';
import { SoundToggle } from './SoundToggle';
import { playSound } from '@/lib/sound';
import { Overlay, Picker, PlaySelectedButton } from './table/primitives';
import { PlayDraftOverlay } from './table/PlayDraftOverlay';
import { visibleHand, isPendingSettled, type PendingPlay } from './table/pending-play';
import { TurnTimerPill, TurnTimerBar } from './table/TurnTimer';
import { TurnTimeoutEnforcer } from './table/TurnTimeoutEnforcer';
import {
  ACTIONABLE_PHASES, DISCARD_PILE_MAX, compareHand,
  isCardPlayable, colorHex, seatName, scatter, describedCard, type PlayDraft,
} from './table/helpers';

// Online-only pieces pull in the Firebase SDKs; load them only when mode === 'online'.
const OnlineChat = lazy(() => import('./OnlineOnly').then((m) => ({ default: m.OnlineChat })));
const LeaveRoomButton = lazy(() => import('./OnlineOnly').then((m) => ({ default: m.LeaveRoomButton })));
const ConnectionBanner = lazy(() => import('./OnlineOnly').then((m) => ({ default: m.ConnectionBanner })));

const PILE_SPRING = { type: 'spring', stiffness: 260, damping: 26 } as const;
const HAND_SPRING = { type: 'spring', stiffness: 500, damping: 35 } as const;

export function GameTable() {
  const {
    mode, roomId, myId: sourceMyId, myName, meta, seats, pub, presence, hand: handState,
    peek, dismissPeek: dismiss, submitMove, setPaused,
  } = useGameSource();
  const { cards: hand, drawnPlayableCardId } = handState;
  const t = useT();
  const navigate = useNavigate();

  const [selected, setSelected] = useState<string[]>([]);
  // a play awaiting extra input (color / target / gift / minus discards). `effective` is the card
  // whose inputs we collect - the copied card for a recycle, otherwise the lead itself.
  const [draft, setDraft] = useState<PlayDraft | null>(null);
  // a card whose effect the player is inspecting
  const [inspect, setInspect] = useState<Card | null>(null);
  const [pauseBusy, setPauseBusy] = useState(false);
  // Id of the hand card currently being dragged toward the table (HTML5 drag-and-drop, desktop).
  const [dragId, setDragId] = useState<string | null>(null);

  // Discard pile: keep the last few played cards on the board (newest on top), capped at
  // DISCARD_PILE_MAX. We accumulate each new discardTop client-side as it changes.
  const [pile, setPile] = useState<{ card: Card; fromX: number; fromY: number; fromMe: boolean }[]>([]);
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
    if (hadTop) playSound('play');
    // Fly the new top card in from the SEAT of whoever produced it (the last play/shield/counter),
    // mapped onto the same ring RoundTable lays out (me at the bottom). Falls back to bottom.
    const myUid = sourceMyId;
    const log = (Array.isArray(pub?.log) ? pub?.log : Object.values(pub?.log ?? {})) as LogEntry[];
    let actorId = myUid;
    for (let i = log.length - 1; i >= 0; i--) {
      const e = log[i];
      if (e && (e.kind === 'play' || e.kind === 'shield' || e.kind === 'counter') && e.actorId) { actorId = e.actorId; break; }
    }
    const parts = seats.filter((s) => !s.isAudience);
    const n = Math.max(1, parts.length);
    const mi = parts.findIndex((s) => s.id === myUid);
    const ordered = mi >= 0 ? [...parts.slice(mi), ...parts.slice(0, mi)] : parts;
    const k = ordered.findIndex((s) => s.id === actorId);
    const a = ((k >= 0 ? k : 0) / n) * 2 * Math.PI;   // 0 = bottom (me), matching seatPos in RoundTable
    const D = 230;                                     // px the card travels in from the seat direction
    const fromX = -Math.sin(a) * D;
    const fromY = Math.cos(a) * D;
    const fromMe = actorId === myUid;
    setPile((prev) => (prev.some((c) => c.card.id === top.id) ? prev : [...prev, { card: top, fromX, fromY, fromMe }].slice(-DISCARD_PILE_MAX)));
    // Only discardTop change appends (lastTopRef guards dups); the rest are read for the fly-in origin.
  }, [pub?.discardTop, pub?.log, seats, sourceMyId]);

  // Auto-draw for the active player when they have no legal move: there is nothing to
  // decide, so draw (or take the stack / accept the bomb) on their behalf after a short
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
    const key = `${pub.turnId}:${pub.turnDeadline ?? ''}`;
    if (autoDrewRef.current === key) return;
    const timer = setTimeout(() => {
      autoDrewRef.current = key;
      toast.message(t.game.autoDrawing);
      submitMove({ type: 'draw', playerId: myId })
        .catch((e) => toast.error((e as { message?: string })?.message ?? t.errors.moveRejected));
    }, 700);
    return () => clearTimeout(timer);
  }, [pub, meta, seats, sourceMyId, drawnPlayableCardId, hand, submitMove, t]);

  // Alert the player the moment it becomes their turn (rising edge only, so re-renders during
  // the turn don't re-fire). A toast catches the eye even if they looked away; a short vibrate
  // nudges on mobile. The persistent banner + seat glow keep reminding for the rest of the turn.
  const turnAlertRef = useRef(false);
  useEffect(() => {
    const id = sourceMyId;
    const mySeat = seats.find((s) => s.id === id);
    const myActionableTurn =
      !!pub && !!meta && !meta.paused && pub.turnId === id
      && !mySeat?.isAudience && mySeat?.status !== 'out'
      && ACTIONABLE_PHASES.includes(pub.phase);
    if (myActionableTurn && !turnAlertRef.current) {
      toast.success(t.game.yourTurn, { duration: 2500 });
      playSound('turn');
      if (typeof navigator !== 'undefined') navigator.vibrate?.(180);
    }
    turnAlertRef.current = myActionableTurn;
  }, [pub, meta, seats, sourceMyId, t]);

  // Announce the moment a player drops to a single card (rising edge only, so re-renders don't re-fire).
  const handCountsRef = useRef<Record<string, number>>({});
  useEffect(() => {
    for (const s of seats) {
      if (s.isAudience) continue;
      const prev = handCountsRef.current[s.id];
      if (prev !== undefined && prev !== 1 && s.handCount === 1 && s.status === 'active') {
        toast.message(t.game.lastCardLeft(s.name));
      }
      handCountsRef.current[s.id] = s.handCount;
    }
  }, [seats, t]);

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

  // Shake the pile when the draw stack grows; MotionConfig reducedMotion="user" drops it for those users.
  const pileShake = useAnimationControls();
  const pendingTotal = pub?.pending?.total ?? 0;
  const pendingRef = useRef(0);
  useEffect(() => {
    if (pendingTotal > pendingRef.current) {
      void pileShake.start({ x: [0, -6, 6, -4, 4, 0], transition: { duration: 0.35 } });
    }
    pendingRef.current = pendingTotal;
  }, [pendingTotal, pileShake]);

  if (!pub || !meta) return <div className="p-10 text-center text-muted-foreground">{t.game.dealing}</div>;

  const timerDeadline = ACTIONABLE_PHASES.includes(meta.phase) ? (pub.turnDeadline ?? null) : null;

  const myId = sourceMyId;
  const myTurn = pub.turnId === myId;
  const me = seats.find((s) => s.id === myId);
  const iAmAudience = me?.isAudience === true;
  const eliminated = me?.status === 'out';
  const isHost = meta.hostId === myId;
  const canPause = ACTIONABLE_PHASES.includes(meta.phase);

  // Newest meaningful action by another player, derived from the log (no state). RoundTable pops it
  // briefly over that seat, keyed by `seq` so each new action re-triggers the badge.
  const logArr = (Array.isArray(pub.log) ? pub.log : Object.values(pub.log ?? {})) as LogEntry[];
  const e = logArr.findLast((x) => x && !x.detail && x.actorId);
  const lastAction = e && e.actorId !== myId && ['play', 'shield', 'counter', 'draw', 'eliminate'].includes(e.kind)
    ? { seatId: e.actorId, text: e.text, seq: e.seq }
    : null;

  const togglePause = async (pause: boolean) => {
    setPauseBusy(true);
    try { await setPaused?.(pause); }
    catch (e) { toast.error((e as { message?: string })?.message ?? t.errors.pauseError); }
    finally { setPauseBusy(false); }
  };

  const submit = async (move: Move) => {
    setSelected([]); setDraft(null);
    // Optimistic play: hide the cards at once so they fly to the pile; cleared when the hand
    // settles (effect above) or on error, which makes them fly back.
    if (move.type === 'play') {
      const cards = move.cardIds.map((id) => hand.find((c) => c.id === id)).filter(Boolean) as Card[];
      setPendingPlay({ cardIds: move.cardIds, cards });
    }
    try { await submitMove(move); }
    catch (e) {
      setPendingPlay(null);
      toast.error((e as { message?: string })?.message ?? t.errors.moveRejected);
    }
  };

  const clientPlayable = (c: Card): boolean => isCardPlayable(c, pub, drawnPlayableCardId);
  // The card whose extra inputs a play needs: a recycle takes on the card it copies (seen through
  // recycle chains by the server via pub.recycleCopies), otherwise the lead itself.
  const effectiveOf = (lead: Card): Card => lead.kind === 'recycle' ? (pub.recycleCopies ?? lead) : lead;

  // Only let a selection begin with a playable card; once a playable lead is chosen, any
  // card may be added so multi-card combos (pairs / runs) still work. Deselecting is free.
  const toggle = (id: string) => {
    if (pendingPlay) return;
    const already = selected.includes(id);
    if (!already && myTurn) {
      const card = hand.find((c) => c.id === id);
      const hasPlayableLead = selected.some((sid) => {
        const c = hand.find((x) => x.id === sid);
        return !!c && clientPlayable(c);
      });
      if (card && !clientPlayable(card) && !hasPlayableLead) {
        toast.message(t.game.notPlayable);
        return;
      }
    }
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  // Play a set of cards (defaults to the click-selected set; drag-to-table passes a single id).
  const tryPlay = (ids: string[] = selected) => {
    if (pendingPlay) return;
    const cards = ids.map((id) => hand.find((c) => c.id === id)).filter(Boolean) as Card[];
    // Shield / counter are played by selecting the card; the engine takes a dedicated move for them.
    const only = cards.length === 1 ? cards[0] : null;
    if (only?.kind === 'shield') { submit({ type: 'shield', playerId: myId }); return; }
    if (only?.kind === 'counter') { submit({ type: 'counter', playerId: myId }); return; }
    const res = classifySet(cards);
    if (!res.ok) { toast.error(res.reason); return; }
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

  const selectedCards = selected.map((id) => hand.find((c) => c.id === id)).filter(Boolean) as Card[];
  const describeCard = describedCard(selectedCards);
  // Live feedback on the Play button: classify the selected set so a pair/run/x2 is named and an
  // invalid multi-card selection is flagged before the player commits.
  const selRes = selectedCards.length > 1 ? classifySet(selectedCards) : null;
  const playInvalid = !!selRes && !selRes.ok;
  const playLabel = selRes && selRes.ok
    ? (selRes.combo.kind === 'pair' ? t.game.playPair
      : selRes.combo.kind === 'run' ? t.game.playRun(selRes.combo.cards[0].value ?? 0, selRes.combo.cards[selRes.combo.cards.length - 1].value ?? 0)
      : selRes.combo.kind === 'pairsRun' ? t.game.playPairs
      : selRes.combo.kind === 'x2' ? t.game.playX2
      : undefined)
    : playInvalid ? t.game.invalidSet : undefined;
  const sortedHand = visibleHand([...hand].sort(compareHand), pendingPlay);   // display order only; selection is by id
  // Pending cards sit on top of the pile with the same layoutId, so they fly straight from the hand.
  const pileView = [
    ...pile,
    ...(pendingPlay?.cards ?? [])
      .filter((c) => !pile.some((p) => p.card.id === c.id))
      .map((card) => ({ card, fromX: 0, fromY: 0, fromMe: true })),
  ];
  // Screen-reader cue: announce when it becomes the player's turn (the moment they must act).
  const liveMessage = !eliminated && myTurn && ACTIONABLE_PHASES.includes(pub.phase) ? t.game.yourTurn : '';

  return (
    <MotionConfig reducedMotion="user">
    <LayoutGroup>
    <div className="mx-auto grid w-full max-w-5xl gap-4 px-4 py-6 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-4">
        <div aria-live="polite" aria-atomic="true" className="sr-only">{liveMessage}</div>
        <TurnTimeoutEnforcer
          myId={myId}
          turnId={pub.turnId}
          turnDeadline={pub.turnDeadline}
          phase={meta.phase}
          paused={!!meta.paused}
          turnOnline={presence[pub.turnId ?? '']?.online !== false}
        />
        {mode === 'online'
          ? <Suspense fallback={null}><ConnectionBanner eliminated={!!eliminated} /></Suspense>
          : eliminated && <div className="rounded-lg bg-muted px-4 py-2 text-center text-sm font-semibold">{t.game.audienceBanner}</div>}
        <RoundEndDialog key={meta.phase === 'gameOver' ? 'over' : 'live'} meta={meta} seats={seats} winnerId={pub.winnerId} />

        {/* Paused overlay: blocks the table for everyone; only the host can resume. */}
        {meta.paused && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="max-w-sm rounded-xl border bg-card p-6 text-center">
              <h3 className="text-lg font-bold">{t.game.pausedTitle}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{t.game.pausedByHost}</p>
              <div className="mt-4 flex flex-col gap-2">
                {isHost && (
                  <Button size="lg" disabled={pauseBusy} onClick={() => togglePause(false)}>{t.game.resume}</Button>
                )}
                <Button size="lg" variant="outline" onClick={() => navigate('/')}>{t.common.backToHome}</Button>
              </div>
            </div>
          </div>
        )}

        {/* Your-turn banner: a bright, pulsing bar so the active player can't miss it. */}
        {!eliminated && myTurn && !meta.paused && ACTIONABLE_PHASES.includes(pub.phase) && (
          <div className="play-ready play-ready-inset relative overflow-hidden rounded-lg bg-lc-yellow px-4 py-2 text-center text-base font-black uppercase tracking-wide text-lc-ink">
            {t.game.yourTurn}
            <TurnTimerBar deadline={timerDeadline} />
          </div>
        )}

        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4 py-2 text-sm">
          <span className="font-bold">{t.game.room(meta.code)}</span>
          <span className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 bg-card px-3 py-1 text-sm font-bold shadow-sm">
              <span className="text-muted-foreground">{t.game.current}:</span>
              <span className="inline-block h-4 w-4 rounded-full border border-black/20" style={{ backgroundColor: colorHex(pub.currentColor) }} aria-hidden />
              <span className="font-black">{t.colors[pub.currentColor]}</span>
            </span>
            {pub.colorLocked && <span className="rounded bg-muted px-2 py-0.5 text-xs">{t.game.colorLocked}</span>}
            <TurnTimerPill deadline={timerDeadline} />
            <span aria-label={pub.direction === 1 ? 'clockwise' : 'counter-clockwise'}>{pub.direction === 1 ? '↻' : '↺'}</span>
            {setPaused && isHost && canPause && !meta.paused && (
              <Button size="sm" variant="outline" disabled={pauseBusy} onClick={() => togglePause(true)}>{t.game.pause}</Button>
            )}
            <SoundToggle />
            <LanguageToggle />
            {mode === 'online' && (
              <Suspense fallback={null}>
                <LeaveRoomButton roomId={roomId} canBecomeAudience={!iAmAudience && !eliminated} />
              </Suspense>
            )}
          </span>
        </div>

        {/* Spectators */}
        {seats.some((s) => s.isAudience) && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-semibold">{t.game.spectatorsLabel}</span>
            {seats.filter((s) => s.isAudience).map((s) => (
              <span key={s.id} className="rounded-full border px-2 py-0.5">{s.name}</span>
            ))}
          </div>
        )}

        {/* Center: round table with draw pile + fanned discard pile in the middle */}
        <RoundTable seats={seats} myId={myId} direction={pub.direction} presence={presence} accent={colorHex(pub.currentColor)} callout={lastAction}>
          <motion.div
            animate={pileShake}
            className={cn(
              'relative flex items-center justify-center gap-3 rounded-2xl p-1 transition-all',
              dragId && 'ring-2 ring-lc-yellow ring-offset-2 ring-offset-lc-table',
            )}
            onDragOver={(e) => { if (dragId) e.preventDefault(); }}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData('text/plain') || dragId;
              setDragId(null);
              if (id) tryPlay([id]);
            }}
          >
            <button
              type="button"
              disabled={!myTurn || eliminated || !!pendingPlay}
              onClick={() => submit({ type: 'draw', playerId: myId })}
              aria-label={pub.pending ? `draw ${pub.pending.total}` : 'draw a card'}
              className="relative h-28 w-20 rounded-xl transition-transform duration-150 enabled:hover:brightness-110 enabled:active:scale-95 disabled:opacity-60"
            >
              {[2, 1, 0].map((i) => (
                <CardBack key={i} className="absolute inset-0" style={{ transform: `translate(${i * 2}px, ${i * 2}px)` }} />
              ))}
              <span className="absolute inset-0 z-10 flex items-center justify-center text-xs font-bold uppercase text-white drop-shadow">
                <span className="rounded bg-black/60 px-1.5 py-0.5">{t.game.draw}</span>
              </span>
            </button>
            <div className="flex flex-col items-center gap-1">
              {/* Fanned discard pile: older cards scattered underneath, newest on top flies in from the hand. */}
              <div data-testid="discard-pile" className="relative h-28 w-20">
                {pileView.map((entry, i) => {
                  const c = entry.card;
                  const isTop = i === pileView.length - 1;
                  const { rot, dx, dy } = scatter(c.id);
                  return (
                    <motion.span
                      key={c.id}
                      layoutId={c.id}
                      className="absolute inset-0 block"
                      style={{ zIndex: i }}
                      initial={isTop && !entry.fromMe ? { x: entry.fromX, y: entry.fromY, opacity: 0 } : false}
                      animate={{ x: dx, y: dy, rotate: rot, opacity: 1 }}
                      transition={PILE_SPRING}
                    >
                      {isTop ? <GameCard card={c} onInspect={() => setInspect(c)} /> : <GameCard card={c} />}
                    </motion.span>
                  );
                })}
              </div>
              <span className="text-xs text-white/80">{pub.drawCount} {t.game.deckSuffix}</span>
            </div>
            {pub.pending && (
              <div className="absolute -right-3 -top-3 rounded-lg bg-black/60 px-2 py-1 text-center text-white shadow-lg">
                {/* Re-key on the total so the number pops each time the stack grows. */}
                <div key={pub.pending.total} className="animate-badge-bump text-lg font-black motion-reduce:animate-none">+{pub.pending.total}</div>
                <div className="text-[10px]">{t.game.incoming}</div>
              </div>
            )}
          </motion.div>
        </RoundTable>

        {/* Duel banner */}
        {pub.phase === 'duel' && pub.duel && (
          <div className="rounded-lg bg-lc-red/15 px-4 py-2 text-center text-sm font-semibold text-lc-red">
            {t.game.duel(seatName(seats, pub.duel.challengerId), seatName(seats, pub.duel.opponentId), seatName(seats, pub.turnId))}
          </div>
        )}
        {pub.phase === 'bombResponse' && (
          <div className="rounded-lg bg-lc-black px-4 py-2 text-center text-sm font-semibold text-white">
            💣 {pub.turnId === myId ? t.game.bombYour : t.game.waitingFor(seatName(seats, pub.turnId))}
          </div>
        )}
        {pub.pendingUntil && (
          <div className="rounded-lg bg-lc-blue/15 px-4 py-2 text-center text-sm font-semibold text-lc-blue">
            🃏 {t.game.drawUntil(t.colors[pub.pendingUntil.color])}! {pub.turnId === myId
              ? t.game.drawUntilBounce : t.game.waitingFor(seatName(seats, pub.turnId))}
          </div>
        )}

        {/* Action bar */}
        {!eliminated && myTurn && (
          <div className="flex flex-wrap items-center gap-2">
            {pub.phase === 'bombResponse' ? (
              <>
                <Button size="lg" onClick={() => submit({ type: 'draw', playerId: myId })}>{t.game.accept}</Button>
                <PlaySelectedButton count={selected.length} onClick={() => tryPlay()} label={playLabel} invalid={playInvalid} />
              </>
            ) : pub.pending ? (
              <>
                <Button size="lg" variant="outline" onClick={() => submit({ type: 'draw', playerId: myId })}>{t.game.drawAmount(pub.pending.total)}</Button>
                <PlaySelectedButton count={selected.length} onClick={() => tryPlay()} label={playLabel} invalid={playInvalid} />
              </>
            ) : pub.pendingUntil ? (
              <>
                <Button size="lg" variant="outline" onClick={() => submit({ type: 'draw', playerId: myId })}>{t.game.drawUntil(t.colors[pub.pendingUntil.color])}</Button>
                <PlaySelectedButton count={selected.length} onClick={() => tryPlay()} label={playLabel} invalid={playInvalid} />
              </>
            ) : drawnPlayableCardId ? (
              <>
                <PlaySelectedButton count={selected.length} onClick={() => tryPlay()} label={playLabel} invalid={playInvalid} />
                <Button size="lg" variant="outline" onClick={() => submit({ type: 'draw', playerId: myId })}>{t.game.keepCard}</Button>
                <span className="text-sm text-muted-foreground">{t.game.drewPlayable}</span>
              </>
            ) : (
              <>
                <PlaySelectedButton count={selected.length} onClick={() => tryPlay()} label={playLabel} invalid={playInvalid} />
                {selected.length === 0 && <span className="text-sm text-muted-foreground">{t.game.selectHint}</span>}
              </>
            )}
          </div>
        )}
        {!eliminated && !myTurn && (
          <p className="text-sm text-muted-foreground">
            {t.game.waitingToPlayPrefix}<span className="font-semibold text-foreground">{seatName(seats, pub.turnId)}</span>{t.game.waitingToPlaySuffix}
          </p>
        )}
        {eliminated && <p className="text-sm font-semibold text-destructive">{t.game.inAudience}</p>}

        {/* Hand (hidden for spectators) */}
        {iAmAudience ? (
          <p className="rounded-lg border bg-card p-3 text-sm font-semibold text-muted-foreground">{t.game.spectatingHand}</p>
        ) : (
          // Hand cards always fan/overlap (each pulled 28px over the previous). The container's left
          // padding (pl-8) absorbs the first card's pull so nothing spills past the border, and pt-6
          // leaves room for the hover/selected lift.
          // Single row: centered when it fits, scrolls sideways when it does not (w-max + mx-auto).
          <div data-testid="hand" className="overflow-x-auto rounded-lg border bg-card pb-3 pl-8 pr-3 pt-6">
            <div className="mx-auto flex w-max flex-nowrap">
              {sortedHand.length === 0 && <span className="-ml-5 text-sm text-muted-foreground">{t.game.noCards}</span>}
              <AnimatePresence initial={false}>
                {sortedHand.map((c) => {
                  const canDrag = myTurn && !eliminated && clientPlayable(c);
                  return (
                    <motion.div
                      key={c.id}
                      data-testid="hand-card"
                      layout
                      layoutId={c.id}
                      initial={{ y: -80, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={HAND_SPRING}
                      style={{ marginLeft: -28 }}
                      className={cn(
                        'relative hover:z-30 focus-within:z-30',
                        selected.includes(c.id) && 'z-20',
                      )}
                    >
                      {/* Plain div keeps the HTML5 drag-and-drop; Motion's own drag stays off. */}
                      <div
                        draggable={canDrag}
                        onDragStart={(e) => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; setDragId(c.id); }}
                        onDragEnd={() => setDragId(null)}
                        className={cn(
                          dragId === c.id && 'opacity-40',
                          canDrag && 'cursor-grab active:cursor-grabbing',
                        )}
                      >
                        <GameCard
                          card={c}
                          selected={selected.includes(c.id)}
                          playable={canDrag}
                          dimmed={!eliminated && myTurn && !clientPlayable(c) && !selected.includes(c.id)}
                          onClick={() => toggle(c.id)}
                          onInspect={() => setInspect(c)}
                        />
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        )}

        {/* Effect of the selected card (or the lead of a selected combo) */}
        {!iAmAudience && describeCard && (
          <div className="flex items-start gap-3 rounded-lg border bg-card p-3">
            <GameCard card={describeCard} small />
            <div className="min-w-0">
              <div className="text-sm font-bold">{cardInfo(describeCard, t).name}</div>
              <p className="mt-0.5 text-xs text-muted-foreground">{cardInfo(describeCard, t).effect}</p>
            </div>
          </div>
        )}
      </div>

      {mode === 'online'
        ? (
          <Suspense fallback={null}>
            <OnlineChat roomId={roomId} senderName={me?.name ?? myName} log={pub.log} seats={seats} myId={myId} isHost={isHost} />
          </Suspense>
        )
        : <div className="h-64 rounded-xl border bg-card p-2 lg:h-[480px]"><GameLog log={pub.log} seats={seats} embedded /></div>}

      {/* Overlays: color / target / gift / minus pickers - driven by the effective (copied) card */}
      {draft && (
        <PlayDraftOverlay
          draft={draft}
          setDraft={setDraft}
          finalizeDraft={finalizeDraft}
          submit={submit}
          hand={hand}
          activeOpponents={activeOpponents}
          myId={myId}
        />
      )}

      {/* Card inspect */}
      {inspect && (
        <Overlay onClose={() => setInspect(null)}>
          <div className="max-w-xs rounded-xl border bg-card p-5 text-center">
            <div className="mb-3 flex justify-center"><GameCard card={inspect} /></div>
            <h3 className="font-bold">{cardInfo(inspect, t).name}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{cardInfo(inspect, t).effect}</p>
            <Button size="lg" className="mt-4" onClick={() => setInspect(null)}>{t.game.close}</Button>
          </div>
        </Overlay>
      )}

      {/* Eye peek modal */}
      {peek && (
        <Overlay onClose={dismiss}>
          <Picker title={t.game.handOf(seatName(seats, peek.targetId))}>
            <div className="flex max-w-md flex-wrap gap-2">
              {peek.cards.map((c) => <GameCard key={c.id} card={c} small />)}
            </div>
            <Button size="lg" className="mt-3" onClick={dismiss}>{t.game.done}</Button>
          </Picker>
        </Overlay>
      )}
    </div>
    </LayoutGroup>
    </MotionConfig>
  );
}

// re-export so consumers can label cards if needed
export { cardLabel };
