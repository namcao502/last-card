import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { GameState, Move } from '@last-card/engine';
import type { Peek } from '@/lib/hooks/usePeek';
import { useT } from '@/lib/i18n/context';
import { TIMING } from '@/lib/constants';
import { AFTER_MY_MOVE_MS, botDelayMs, type BotSpeed, type ColorCount } from '@/lib/practice/bot-speed';
import {
  PRACTICE_ME, startPractice, applyPracticeMove, nextBotMove, toView, isMyActionableTurn, practiceTimeoutMove,
} from '@/lib/practice/practice-game';
import { GameSourceContext, type GameSourceValue } from './GameSource';

const NO_PRESENCE = {};

interface PracticeGameSourceProps { botCount: number; speed: BotSpeed; colors: ColorCount; myName: string; myPhotoUrl?: string; seed?: string; children: ReactNode }

/** In-browser game source: runs the engine locally with bots, no Firebase. */
export function PracticeGameSource({ botCount, speed, colors, myName, myPhotoUrl, seed, children }: PracticeGameSourceProps) {
  const t = useT();
  const navigate = useNavigate();
  const [state, setState] = useState<GameState>(() => startPractice(botCount, myName, seed ?? crypto.randomUUID(), colors));
  const [peek, setPeek] = useState<Peek | null>(null);
  // Always the latest state, so submitMove stays stable and rejects against current legality.
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  // True while my move is the last one applied: the first bot reply waits a bit longer.
  const lastMoveMineRef = useRef(false);

  useEffect(() => {
    const move = nextBotMove(state);
    if (!move) return;
    const delay = botDelayMs(speed, Math.random) + (lastMoveMineRef.current ? AFTER_MY_MOVE_MS : 0);
    const timer = setTimeout(() => {
      lastMoveMineRef.current = false;
      setState(applyPracticeMove(state, move).state);
    }, delay);
    return () => clearTimeout(timer);
  }, [state, speed]);

  const submitMove = useCallback((move: Move): Promise<void> => {
    try {
      const res = applyPracticeMove(stateRef.current, move);
      lastMoveMineRef.current = true;
      stateRef.current = res.state;
      setState(res.state);
      if (res.peek) setPeek(res.peek);
      return Promise.resolve();
    } catch (e) {
      return Promise.reject(e);
    }
  }, []);
  const forceTimeout = useCallback(() => Promise.resolve(), []);
  const dismissPeek = useCallback(() => setPeek(null), []);
  const playAgain = useCallback(async () => {
    setPeek(null);
    setState(startPractice(botCount, myName, crypto.randomUUID(), colors));
  }, [botCount, myName, colors]);

  // My turn clock: restamped whenever the event count or phase changes on my actionable turn.
  const turnKey = isMyActionableTurn(state) ? `${state.eventSeq}:${state.phase}` : null;
  const [clock, setClock] = useState<{ key: string | null; deadline: number }>({ key: null, deadline: 0 });
  useEffect(() => {
    if (turnKey === null) return;
    const stamp = setTimeout(() => setClock({ key: turnKey, deadline: Date.now() + TIMING.turnSeconds * 1000 }), 0);
    const timer = setTimeout(() => {
      const move = practiceTimeoutMove(stateRef.current);
      if (move) void submitMove(move);
    }, TIMING.turnSeconds * 1000);
    return () => { clearTimeout(stamp); clearTimeout(timer); };
  }, [turnKey, submitMove]);
  // A stale stamp from an earlier turn is ignored until the effect restamps.
  const deadline = turnKey !== null && clock.key === turnKey ? clock.deadline : null;

  const view = useMemo(() => toView(state, myPhotoUrl, deadline), [state, myPhotoUrl, deadline]);
  const value = useMemo<GameSourceValue>(() => ({
    mode: 'practice',
    roomId: 'practice',
    myId: PRACTICE_ME,
    myName,
    meta: view.meta,
    seats: view.seats,
    pub: view.pub,
    presence: NO_PRESENCE,
    clockOffsetMs: 0,
    hand: view.hand,
    peek,
    dismissPeek,
    submitMove,
    forceTimeout,
    onUnlocked: null,
    setPaused: null,
    roundEnd: { primaryLabel: t.practice.playAgain, onPrimary: playAgain, onHome: () => navigate('/') },
  }), [view, peek, myName, t, dismissPeek, submitMove, forceTimeout, playAgain, navigate]);

  return <GameSourceContext.Provider value={value}>{children}</GameSourceContext.Provider>;
}
