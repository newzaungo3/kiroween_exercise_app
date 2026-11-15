'use client';

import { useEffect, useRef, useState } from 'react';
import type { WorkoutView } from '@/workout-engine';
import { useReducedMotion } from '@/ui/motion/useReducedMotion';
import type { SoundPlayer } from '@/ui/sound/sound-player';
import { bonusOf } from './bonus-rule';
import {
  bonusDelayMs,
  burstDurationMs,
  firstBonusStage,
  nextBonusStage,
} from './celebration';
import type { BonusStage } from './celebration';
import { useOnPageHidden } from './usePageHidden';

export interface BonusMomentView {
  readonly bonus: number;
  readonly stage: BonusStage;
}

interface BonusState {
  readonly active: boolean;
  readonly stage: BonusStage;
}

/**
 * The Bonus_Moment of a completed summary. The stage is fixed on entry and
 * never replays on re-render. Reads no Workout_Clock; timers are UI timers.
 */
export function useBonusMoment(
  view: WorkoutView | null,
  sound: SoundPlayer | null,
  soundOn: boolean,
): BonusMomentView | null {
  const reducedMotion = useReducedMotion();
  const bonus = view !== null && view.phase === 'summary' ? bonusOf(view) : null;
  const active = bonus !== null;

  const [stored, setStored] = useState<BonusState>({ active: false, stage: 'still' });
  let state = stored;
  if (stored.active !== active) {
    state = { active, stage: active ? firstBonusStage(reducedMotion) : 'still' };
    setStored(state);
  }

  const soundRef = useRef(sound);
  const soundOnRef = useRef(soundOn);
  useEffect(() => {
    soundRef.current = sound;
    soundOnRef.current = soundOn;
  });

  useEffect(() => {
    if (!active) return;
    const player = soundRef.current;
    if (soundOnRef.current) player?.playAfter('candyPop', bonusDelayMs);
    const delay = setTimeout(() => {
      setStored((s) => ({ ...s, stage: nextBonusStage(s.stage, 'delayEnded') }));
    }, bonusDelayMs);
    const end = setTimeout(() => {
      setStored((s) => ({ ...s, stage: nextBonusStage(s.stage, 'animationEnded') }));
    }, bonusDelayMs + burstDurationMs);
    return () => {
      clearTimeout(delay);
      clearTimeout(end);
      player?.cancelPending();
    };
  }, [active]);

  useOnPageHidden(() => {
    setStored((s) => ({ ...s, stage: nextBonusStage(s.stage, 'hidden') }));
  }, active && state.stage !== 'still');

  return active && bonus !== null ? { bonus, stage: state.stage } : null;
}
