import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { findRoutine, routines } from '@/catalog';
import type { RoutineEntry } from '@/catalog';
import {
  advance,
  autoPause,
  confirmSet,
  pauseWorkout,
  resumeWorkout,
  skipRest,
  startWorkout,
  workoutView,
} from '@/workout-engine';
import type { Workout, WorkoutView } from '@/workout-engine';
import { finishedReducer, initialFinished, setFinishedOf } from '@/ui/workout/finished-rule';
import { driveScreen, screenScriptArbitrary } from './support/celebration';

const graveyardShift = ((): RoutineEntry => {
  const routine = findRoutine('graveyard-shift');
  if (routine === undefined) throw new Error('Graveyard Shift is missing from the Catalog');
  return routine;
})();

/** Bring a new Workout to the first Set of the given kind, confirming and skipping Rests. */
function reachFirst(routine: RoutineEntry, kind: 'reps' | 'seconds'): { w: Workout; at: number } {
  let w = startWorkout(routine, 0);
  let at = 0;
  for (let guard = 0; guard < 200; guard += 1) {
    const view = workoutView(w);
    if (view.phase === 'exercising' && view.timer.kind === kind) return { w, at };
    if (view.phase === 'exercising') {
      at += view.timer.kind === 'seconds' ? view.timer.remainingMs : 1000;
      w = confirmSet(w, at);
    } else if (view.phase === 'resting') {
      w = skipRest(w, at);
    } else {
      break;
    }
  }
  throw new Error(`no ${kind} Set in ${routine.slug}`);
}

/** How many times the rule fires over a list of consecutive views, by position. */
function firesOf(views: readonly WorkoutView[]): number[] {
  const fired: number[] = [];
  let previous: WorkoutView | null = null;
  for (const view of views) {
    const position = setFinishedOf(previous, view);
    if (position !== null) fired.push(position);
    previous = view;
  }
  return fired;
}

describe('the Set_Finished_Rule', () => {
  it('a seconds Set that reaches its target is announced once', () => {
    const { w, at } = reachFirst(graveyardShift, 'seconds');
    const first = workoutView(w);
    if (first.phase !== 'exercising' || first.timer.kind !== 'seconds') throw new Error('not seconds');
    const target = first.timer.remainingMs;
    const before = workoutView(advance(w, at + target - 1));
    const done = workoutView(advance(w, at + target));
    const later = workoutView(advance(w, at + target + 5000));
    expect(setFinishedOf(first, before)).toBeNull();
    expect(setFinishedOf(before, done)).toBe(first.position);
    expect(setFinishedOf(done, later)).toBeNull();
    expect(firesOf([first, before, done, later])).toEqual([first.position]);
  });

  it('a resume after a pause does not announce the finished Set again', () => {
    const { w, at } = reachFirst(graveyardShift, 'seconds');
    const first = workoutView(w);
    if (first.phase !== 'exercising' || first.timer.kind !== 'seconds') throw new Error('not seconds');
    const end = at + first.timer.remainingMs;
    const finished = advance(w, end);
    const paused = pauseWorkout(finished, end + 100);
    const resumed = resumeWorkout(paused, end + 900);
    const views = [first, workoutView(finished), workoutView(paused), workoutView(resumed)];
    expect(firesOf(views)).toEqual([first.position]);
  });

  it('an Auto_Pause and resume does not announce the finished Set again', () => {
    const { w, at } = reachFirst(graveyardShift, 'seconds');
    const first = workoutView(w);
    if (first.phase !== 'exercising' || first.timer.kind !== 'seconds') throw new Error('not seconds');
    const end = at + first.timer.remainingMs;
    const finished = advance(w, end);
    const paused = autoPause(finished, end + 50);
    const resumed = resumeWorkout(paused, end + 60_000);
    const views = [first, workoutView(finished), workoutView(paused), workoutView(resumed)];
    expect(firesOf(views)).toEqual([first.position]);
  });

  it('a pause before the target and a resume after it announce the finished Set once', () => {
    const { w, at } = reachFirst(graveyardShift, 'seconds');
    const first = workoutView(w);
    if (first.phase !== 'exercising' || first.timer.kind !== 'seconds') throw new Error('not seconds');
    const paused = pauseWorkout(w, at + 1000);
    const resumed = resumeWorkout(paused, at + 5000);
    const done = advance(resumed, at + 4000 + first.timer.remainingMs);
    const views = [first, workoutView(paused), workoutView(resumed), workoutView(done)];
    expect(firesOf(views)).toEqual([first.position]);
  });

  it('a rep Set is never announced as finished', () => {
    const { w, at } = reachFirst(graveyardShift, 'reps');
    const first = workoutView(w);
    const views = [first, workoutView(advance(w, at + 1000)), workoutView(advance(w, at + 3_600_000))];
    expect(firesOf(views)).toEqual([]);
  });

  it('the finished note is dropped when the panel changes', () => {
    const { w, at } = reachFirst(graveyardShift, 'seconds');
    const first = workoutView(w);
    if (first.phase !== 'exercising' || first.timer.kind !== 'seconds') throw new Error('not seconds');
    const end = at + first.timer.remainingMs;
    let state = finishedReducer(initialFinished, { view: first, panelKey: 'set-a' });
    expect(state.note).toBeNull();
    state = finishedReducer(state, { view: workoutView(advance(w, end)), panelKey: 'set-a' });
    expect(state.note).toEqual({ panelKey: 'set-a', position: first.position });
    state = finishedReducer(state, { view: workoutView(advance(w, end + 10)), panelKey: 'set-a' });
    expect(state.note).not.toBeNull();
    state = finishedReducer(state, { view: workoutView(advance(w, end + 20)), panelKey: 'set-b' });
    expect(state.note).toBeNull();
  });

  it('the finished note is not set while the first view arrives already finished', () => {
    const { w, at } = reachFirst(graveyardShift, 'seconds');
    const first = workoutView(w);
    if (first.phase !== 'exercising' || first.timer.kind !== 'seconds') throw new Error('not seconds');
    const done = workoutView(advance(w, at + first.timer.remainingMs));
    const state = finishedReducer(initialFinished, { view: done, panelKey: 'set-a' });
    expect(state.note).toBeNull();
  });

  // Feature: accessibility-pass, Property 2: The seconds-Set finished note fires once per completion
  // **Validates: Requirements 3.7, 3.8**
  it('a seconds Set is announced once per completion over every Routine', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...routines),
        fc.integer({ min: 0, max: 1_000_000 }),
        screenScriptArbitrary(),
        (routine, startAt, script) => {
          const run = driveScreen(routine, startAt, script);
          const views = run.views;
          const fired = firesOf(views);

          // At most one note per Set position.
          expect(new Set(fired).size).toBe(fired.length);

          // Expected: the first view of a seconds Set at 0 time left fires exactly
          // when the view just before it was the same Set, still exercising.
          const expected: number[] = [];
          const seen = new Set<number>();
          views.forEach((view, index) => {
            if (view.phase !== 'exercising' || view.timer.kind !== 'seconds') return;
            if (view.timer.remainingMs > 0 || seen.has(view.position)) return;
            seen.add(view.position);
            const before = index > 0 ? views[index - 1] : undefined;
            if (
              before !== undefined &&
              before.phase === 'exercising' &&
              before.position === view.position
            ) {
              expected.push(view.position);
            }
          });
          expect(fired).toEqual(expected);

          // Every announced Set is a seconds Set.
          const slots = [...routine.steps, ...routine.coolDown];
          expect(slots.length).toBeGreaterThan(0);
          for (const position of fired) {
            const view = views.find((v) => v.phase === 'exercising' && v.position === position);
            expect(view?.phase === 'exercising' && view.timer.kind).toBe('seconds');
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
