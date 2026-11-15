import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { findRoutine, routines } from '@/catalog';
import type { RoutineEntry } from '@/catalog';
import {
  checkpointOf,
  completionBonus,
  confirmSet,
  candyPerSet,
  quitWorkout,
  restoreWorkout,
  skipRest,
  skipSet,
  startWorkout,
  workoutView,
} from '@/workout-engine';
import type { Workout, WorkoutView } from '@/workout-engine';
import { burstOf, confirmedCount } from '@/ui/workout/burst-rule';
import { completeToSummary, driveScreen, screenScriptArbitrary } from './support/celebration';

/** Freeze a value and everything reachable from it, so a mutation throws. */
function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const member of Object.values(value)) deepFreeze(member);
  }
  return value;
}

const graveyardShift = ((): RoutineEntry => {
  const routine = findRoutine('graveyard-shift');
  if (routine === undefined) throw new Error('Graveyard Shift is missing from the Catalog');
  return routine;
})();

/** The view after each command of a hand-written run. */
function viewsOf(routine: RoutineEntry, commands: readonly ((w: Workout) => Workout)[]): WorkoutView[] {
  let workout = startWorkout(routine, 0);
  const views = [workoutView(workout)];
  for (const command of commands) {
    workout = command(workout);
    views.push(workoutView(workout));
  }
  return views;
}

/** The view at the start and the view after the last command. */
function beforeAfter(
  routine: RoutineEntry,
  commands: readonly ((w: Workout) => Workout)[],
): [WorkoutView, WorkoutView] {
  const views = viewsOf(routine, commands);
  const before = views[0];
  const after = views[views.length - 1];
  if (before === undefined || after === undefined) throw new Error('the run has no views');
  return [before, after];
}

describe('the Burst_Rule', () => {
  it('a confirmed Set bursts once with +1', () => {
    const [before, after] = beforeAfter(graveyardShift, [(w) => confirmSet(w, 1_000, 10)]);
    expect(burstOf(before, after)).toEqual({ candy: candyPerSet, position: 1 });
    expect(candyPerSet).toBe(1);
  });

  it('a skipped Set bursts nothing', () => {
    const [before, after] = beforeAfter(graveyardShift, [(w) => skipSet(w, 1_000)]);
    expect(burstOf(before, after)).toBeNull();
  });

  it('a restored Workout bursts nothing for earlier Sets', () => {
    let workout = startWorkout(graveyardShift, 0);
    workout = confirmSet(workout, 1_000, 10);
    workout = skipRest(workout, 1_500);
    workout = confirmSet(workout, 2_500, 10);
    const checkpoint = checkpointOf(workout);
    expect(checkpoint).not.toBeNull();
    const restored = restoreWorkout(checkpoint, graveyardShift, 5_000);
    expect(restored).not.toBeNull();
    if (restored === null) return;
    const view = workoutView(restored);
    expect(confirmedCount(view)).toBe(2);
    expect(burstOf(null, view)).toBeNull();
    expect(burstOf(view, view)).toBeNull();
  });

  it('a Stretch of the Cool-down bursts like any Set', () => {
    const run = completeToSummary(graveyardShift, 0, [], 'confirm');
    const events = run.views.map((view, i) => burstOf(i === 0 ? null : (run.views[i - 1] ?? null), view));
    const total = graveyardShift.steps.reduce((sum, s) => sum + s.sets, 0) +
      graveyardShift.coolDown.reduce((sum, s) => sum + s.sets, 0);
    const bursts = events.filter((event) => event !== null);
    expect(bursts).toHaveLength(total);
    const lastPosition = bursts[bursts.length - 1]?.position;
    expect(lastPosition).toBe(total);
  });

  it('a confirm with a Rest of 0 bursts once', () => {
    const [before, after] = beforeAfter(graveyardShift, [(w) => confirmSet(w, 1_000, 10)]);
    const burst = burstOf(before, after);
    expect(burst).not.toBeNull();
    // Whatever phase follows the confirm (Rest, or the next Set when the Rest is 0), one burst.
    const [, next] = beforeAfter(graveyardShift, [(w) => confirmSet(w, 1_000, 10), (w) => skipRest(w, 1_000)]);
    expect(burstOf(before, next)).toEqual(burst);
  });

  it('the final confirm bursts at the summary', () => {
    const run = completeToSummary(graveyardShift, 0, [], 'confirm');
    const final = run.views[run.views.length - 1];
    const beforeFinal = run.views[run.views.length - 2];
    if (final === undefined || beforeFinal === undefined) throw new Error('the run has no views');
    expect(final.phase).toBe('summary');
    const burst = burstOf(beforeFinal, final);
    expect(burst).toEqual({ candy: candyPerSet, position: final.totalSets });
  });

  it('a lower count, a jump of two or a different Set count bursts nothing', () => {
    const views = viewsOf(graveyardShift, [
      (w) => confirmSet(w, 1_000, 10),
      (w) => skipRest(w, 1_000),
      (w) => confirmSet(w, 2_000, 10),
    ]);
    const [start, one, , two] = views;
    if (start === undefined || one === undefined || two === undefined) throw new Error('missing views');
    expect(burstOf(one, start)).toBeNull();
    expect(burstOf(start, two)).toBeNull();
    const other = routines.find((routine) => routine.id !== graveyardShift.id);
    if (other === undefined) return;
    const otherView = workoutView(startWorkout(other, 0));
    if (otherView.totalSets !== start.totalSets) {
      expect(burstOf(start, otherView)).toBeNull();
    }
  });

  it('a quit bursts nothing', () => {
    const [before, after] = beforeAfter(graveyardShift, [(w) => quitWorkout(w, 1_000)]);
    expect(burstOf(before, after)).toBeNull();
  });

  // Feature: candy-burst-and-sound, Property 1: One burst per confirmed Set
  // **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 14.1, 14.3**
  it('Property 1: one burst per confirmed Set', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...routines),
        fc.integer({ min: 0, max: 1_000_000 }),
        screenScriptArbitrary(),
        (routine, startAt, script) => {
          const run = driveScreen(routine, startAt, script);
          run.views.forEach((view) => deepFreeze(view));

          const events = run.views.map((view, i) => ({
            position: i,
            event: burstOf(i === 0 ? null : (run.views[i - 1] ?? null), view),
          }));
          const bursts = events.flatMap(({ position, event }) => (event === null ? [] : [{ position, event }]));

          const final = run.views[run.views.length - 1];
          if (final === undefined) throw new Error('the run has no views');
          expect(bursts).toHaveLength(confirmedCount(final));

          const seen = new Set<number>();
          for (const { position, event } of bursts) {
            expect(event.candy).toBe(candyPerSet);
            expect(seen.has(event.position)).toBe(false);
            seen.add(event.position);
            const before = run.views[position - 1];
            const after = run.views[position];
            expect(before?.results[event.position - 1]).not.toBe('confirmed');
            expect(after?.results[event.position - 1]).toBe('confirmed');
          }

          const candy = bursts.reduce((sum, { event }) => sum + event.candy, 0);
          const bonus = final.phase === 'summary' && final.bonusIncluded ? completionBonus : 0;
          expect(candy).toBe(final.candyEarned - bonus);
        },
      ),
      { numRuns: 200 },
    );
  });
});
