import type { WorkoutView } from '@/workout-engine';

/**
 * Set_Finished_Rule. The 1-based position of the seconds Set whose countdown just reached
 * its target, or null. Fires only when both views are `exercising` at the same position,
 * the timer is a seconds timer, the previous view had time left and the next view has none.
 * A view that follows a `paused` view never fires. Reads views only.
 */
export function setFinishedOf(
  previous: WorkoutView | null,
  next: WorkoutView | null,
): number | null {
  if (previous === null || next === null) return null;
  if (previous.phase !== 'exercising' || next.phase !== 'exercising') return null;
  if (previous.position !== next.position) return null;
  if (previous.timer.kind !== 'seconds' || next.timer.kind !== 'seconds') return null;
  if (previous.timer.remainingMs <= 0) return null;
  if (next.timer.remainingMs > 0) return null;
  return next.position;
}

/** The note the Set_Finished_Region shows while its panel is shown. */
export interface FinishedNote {
  readonly panelKey: string;
  readonly position: number;
}

export interface FinishedState {
  readonly lastView: WorkoutView | null;
  readonly note: FinishedNote | null;
}

export const initialFinished: FinishedState = { lastView: null, note: null };

/**
 * Records `view`; sets the note when setFinishedOf fires, keeps it while `panelKey` is the
 * same, drops it otherwise.
 */
export function finishedReducer(
  state: FinishedState,
  action: { readonly view: WorkoutView | null; readonly panelKey: string },
): FinishedState {
  const position = setFinishedOf(state.lastView, action.view);
  if (position !== null) {
    return { lastView: action.view, note: { panelKey: action.panelKey, position } };
  }
  const kept = state.note !== null && state.note.panelKey === action.panelKey ? state.note : null;
  return { lastView: action.view, note: kept };
}
