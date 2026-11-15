import { candyPerSet } from '@/workout-engine';
import type { WorkoutView } from '@/workout-engine';

/** One confirmed Set: the Candy gained and its 1-based position in the Workout. */
export interface BurstEvent {
  readonly candy: number;
  readonly position: number;
}

/** Number of Set_Results equal to 'confirmed'. */
export function confirmedCount(view: WorkoutView): number {
  let count = 0;
  for (const result of view.results) {
    if (result === 'confirmed') count += 1;
  }
  return count;
}

/**
 * Burst_Rule. One Burst_Event when exactly one more Set is confirmed than in the previous
 * view; otherwise none. Reads `results` only and mutates nothing.
 */
export function burstOf(previous: WorkoutView | null, next: WorkoutView): BurstEvent | null {
  if (previous === null) return null;
  if (previous.results.length !== next.results.length) return null;
  if (confirmedCount(next) - confirmedCount(previous) !== 1) return null;
  for (let i = 0; i < next.results.length; i += 1) {
    if (previous.results[i] !== 'confirmed' && next.results[i] === 'confirmed') {
      return { candy: candyPerSet, position: i + 1 };
    }
  }
  return null;
}
