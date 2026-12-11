import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { GameState, Move } from '@last-card/engine';
import type { Peek } from '@/lib/hooks/usePeek';
import { useT } from '@/lib/i18n/context';
import { TIMING } from '@/lib/constants';
import {
  PRACTICE_ME, startPractice, applyPracticeMove, nextBotMove, toView, isMyActionableTurn, practiceTimeoutMove,
} from '@/lib/practice/practice-game';
import { GameSourceContext, type GameSourceValue } from './GameSource';

const BOT_DELAY_MS = 900;
const NO_PRESENCE = {};

interface PracticeGameSourceProps { botCount: number; myName: string; myPhotoUrl?: string; seed?: string; children: ReactNode }

/** In-browser game source: runs the engine locally with bots, no Firebase. */
export function PracticeGameSource({ botCount, myName, myPhotoUrl, seed, children }: PracticeGameSourceProps) {
  const t = useT();
  const navigate = useNavigate();
  const [state, setState] = useState<GameState>(() => startPractice(botCount, myName, seed ?? crypto.randomUUID()));
  const [peek, setPeek] = useState<Peek | null>(null);
  // Always the latest state, so submitMove stays stable and rejects against current legality.
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  useEffect(() => {
    const move = nextBotMove(state);
    if (!move) return;
    const timer = setTimeout(() => setState(applyPracticeMove(state, move).state), BOT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const submitMove = useCallback((move: Move): Promise<void> => {
    try {
      const res = applyPracticeMove(stateRef.current, move);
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
    setState(startPractice(botCount, myName, crypto.randomUUID()));
  }, [botCount, myName]);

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
    setPaused: null,
    roundEnd: { primaryLabel: t.practice.playAgain, onPrimary: playAgain, onHome: () => navigate('/') },
  }), [view, peek, myName, t, dismissPeek, submitMove, forceTimeout, playAgain, navigate]);

  return <GameSourceContext.Provider value={value}>{children}</GameSourceContext.Provider>;
}
