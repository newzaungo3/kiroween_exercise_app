'use client';

import { useState } from 'react';
import type { WorkoutView } from '@/workout-engine';
import { finishedReducer, initialFinished } from './finished-rule';
import type { FinishedNote } from './finished-rule';

/**
 * The note for the Set_Finished_Region. Lives outside the run state: reads no
 * Workout_Clock and dispatches no run action.
 */
export function useSetFinishedNote(
  view: WorkoutView | null,
  panelKey: string,
): FinishedNote | null {
  const [stored, setStored] = useState(initialFinished);

  // Render-phase update, so the note and the new view commit together.
  let state = stored;
  if (stored.lastView !== view) {
    state = finishedReducer(stored, { view, panelKey });
    setStored(state);
  }
  return state.note;
}
