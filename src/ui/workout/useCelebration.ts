'use client';

import { useEffect, useRef, useState } from 'react';
import type { WorkoutView } from '@/workout-engine';
import { useReducedMotion } from '@/ui/motion/useReducedMotion';
import type { SoundPlayer } from '@/ui/sound/sound-player';
import {
  burstDurationMs,
  celebrationReducer,
  initialCelebration,
} from './celebration';
import type { CandyNote, ShownBurst } from './celebration';
import { useOnPageHidden } from './usePageHidden';

export interface Celebration {
  readonly burst: ShownBurst | null;
  readonly note: CandyNote | null;
}

/**
 * The showing Candy_Burst and the Candy_Note for the Workout_Live_Region.
 * Lives outside the run state: reads no Workout_Clock and dispatches no run action.
 */
export function useCelebration(
  view: WorkoutView | null,
  panelKey: string,
  sound: SoundPlayer | null,
): Celebration {
  const reducedMotion = useReducedMotion();
  const [stored, setStored] = useState(initialCelebration);

  // Render-phase update, so the burst and the new panel commit together.
  let state = stored;
  if (stored.lastView !== view) {
    state = celebrationReducer(stored, { type: 'view', view, panelKey, reducedMotion });
    setStored(state);
  }

  const soundRef = useRef(sound);
  useEffect(() => {
    soundRef.current = sound;
  });

  const burstId = state.burst?.id ?? null;
  useEffect(() => {
    if (burstId === null) return;
    soundRef.current?.play('setConfirmed');
    const timer = setTimeout(() => {
      setStored((s) => celebrationReducer(s, { type: 'expire', id: burstId }));
    }, burstDurationMs);
    return () => clearTimeout(timer);
  }, [burstId]);

  useOnPageHidden(() => {
    setStored((s) => celebrationReducer(s, { type: 'end' }));
  }, state.burst !== null);

  return { burst: state.burst, note: state.note };
}
