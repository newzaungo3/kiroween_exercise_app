/**
 * Test support for the Candy_Burst, Bonus_Moment and Sound_Player tests:
 * a Screen_Script arbitrary and a driver that plays a script through the
 * Workout_Screen's `runReducer`, one action per step, and records the
 * Workout_View after each step. Every clock value is an argument; no real
 * time is read.
 */
import fc from 'fast-check';
import type { RoutineEntry } from '@/catalog';
import { advance, workoutView } from '@/workout-engine';
import type { Workout, WorkoutView } from '@/workout-engine';
import type { AudioBackend, AudioClipHandle } from '@/ui/sound/sound-player';
import { initialRunState, runReducer } from '@/ui/workout/run';
import type { RunAction, RunState } from '@/ui/workout/run';
import { commandScriptArbitrary } from './workout';
import type { ScriptKind, ScriptStep } from './workout';

/** One Screen_Script step: wait `wait` ms on the screen's clock, then issue `kind`. */
export type ScreenStep = ScriptStep;

/** The step kinds of a Screen_Script. */
export type ScreenKind = Exclude<ScriptKind, 'advance'> | 'tick';

/**
 * A Screen_Script of 0 to `maxLength` steps (default 200): confirm with actual
 * reps 0 to 200, skip Set, skip Rest, pause, Auto_Pause, resume, quit and
 * tick, with waits of 0 to 700 000 ms. `tick` is the engine's `advance`.
 */
export function screenScriptArbitrary(maxLength = 200): fc.Arbitrary<readonly ScreenStep[]> {
  return commandScriptArbitrary(maxLength);
}

/** Called after every step; the celebration side of a test hangs on this. */
export type StepObserver = (observed: {
  /** The Workout_View before the step, or null before the first step. */
  readonly previous: WorkoutView | null;
  readonly view: WorkoutView;
  /** Index into the script, or -1 for the view right after start. */
  readonly step: number;
  /** The screen's clock when the step ran. */
  readonly now: number;
}) => void;

export interface DriveOptions {
  /** Called with each consecutive pair of views, including the first view. */
  readonly celebrate?: StepObserver;
}

/** The recording of a driven script. */
export interface ScreenRun {
  readonly routine: RoutineEntry;
  readonly startAt: number;
  /** The final run state. */
  readonly state: RunState;
  /** The screen's clock after the last step. */
  readonly clock: number;
  /** The view right after start, then one view after each step. */
  readonly views: readonly WorkoutView[];
  /** The clock value of each view in `views`. */
  readonly clocks: readonly number[];
}

function currentWorkout(state: RunState): Workout {
  if (state.workout === null) throw new Error('the Workout has not started');
  return state.workout;
}

/** The action a step turns into, after waiting out a seconds Set_Timer for a confirm. */
function actionOf(state: RunState, step: ScreenStep, now: number): { action: RunAction; now: number } {
  const workout = currentWorkout(state);
  switch (step.kind) {
    case 'advance':
      return { action: { type: 'tick', now }, now };
    case 'confirm': {
      const view = workoutView(advance(workout, now));
      if (view.phase === 'exercising' && view.timer.kind === 'seconds') {
        const at = now + view.timer.remainingMs;
        return { action: { type: 'confirm', now: at }, now: at };
      }
      const actualReps = view.phase === 'exercising' ? step.reps : undefined;
      return { action: { type: 'confirm', now, actualReps }, now };
    }
    case 'skipSet':
      return { action: { type: 'skipSet', now }, now };
    case 'skipRest':
      return { action: { type: 'skipRest', now }, now };
    case 'pause':
      return { action: { type: 'pause', now }, now };
    case 'autoPause':
      return { action: { type: 'autoPause', now }, now };
    case 'resume':
      return { action: { type: 'resume', now }, now };
    case 'quit':
      return { action: { type: 'quit', now }, now };
  }
}

/**
 * Play a script through `runReducer`: one `start` action, then one action per
 * step with its clock value. The clock never goes backwards. Records the
 * Workout_View after the start and after each step.
 */
export function driveScreen(
  routine: RoutineEntry,
  startAt: number,
  script: readonly ScreenStep[],
  options: DriveOptions = {},
): ScreenRun {
  let state = runReducer(initialRunState, { type: 'start', routine, now: startAt });
  let clock = startAt;
  let previous: WorkoutView | null = null;
  const views: WorkoutView[] = [];
  const clocks: number[] = [];

  const record = (step: number, now: number): void => {
    const view = workoutView(currentWorkout(state));
    options.celebrate?.({ previous, view, step, now });
    views.push(view);
    clocks.push(now);
    previous = view;
  };

  record(-1, clock);
  script.forEach((step, index) => {
    const planned = actionOf(state, step, clock + step.wait);
    clock = planned.now;
    state = runReducer(state, planned.action);
    record(index, clock);
  });

  return { routine, startAt, state, clock, views, clocks };
}

/** How the remaining Sets are resolved by `completeToSummary`. */
export type CompleteMode = 'confirm' | 'skip';

/** The steps that resolve every remaining Set of a running Workout. */
function finishingSteps(mode: CompleteMode, count: number): readonly ScreenStep[] {
  const steps: ScreenStep[] = [];
  for (let i = 0; i < count; i += 1) {
    steps.push({ kind: 'resume', wait: 0, reps: 0 });
    steps.push({ kind: 'skipRest', wait: 0, reps: 0 });
    steps.push({ kind: mode === 'confirm' ? 'confirm' : 'skipSet', wait: 0, reps: 10 });
  }
  return steps;
}

/**
 * Continue a driven script to the summary by confirming or skipping every
 * remaining Set (resuming a pause and skipping a Rest on the way). The result
 * covers the whole run: `script` first, then the finishing steps. A script
 * that already quit stays at its summary.
 */
export function completeToSummary(
  routine: RoutineEntry,
  startAt: number,
  script: readonly ScreenStep[],
  mode: CompleteMode,
  options: DriveOptions = {},
): ScreenRun {
  const setCount = [...routine.steps, ...routine.coolDown].reduce((sum, step) => sum + step.sets, 0);
  // Each Set needs at most one resume, one skipRest and one resolving step.
  return driveScreen(routine, startAt, [...script, ...finishingSteps(mode, setCount)], options);
}

/** How a fake clip answers `play()`. */
export type FakePlayMode = 'succeed' | 'reject' | 'throw';

export interface FakeAudioOptions {
  /** The answer of each `play()`; a function decides per call (0-based call index). */
  readonly playMode?: FakePlayMode | ((call: number) => FakePlayMode);
}

/** A recording Audio_Backend: no real audio object, only the calls made on it. */
export interface FakeAudioBackend extends AudioBackend {
  /** Every path passed to `load`, in order. */
  readonly loads: string[];
  /** Every `play()` call, by path, in order. */
  readonly plays: string[];
  /** Every `stop()` call, by path, in order. */
  readonly stops: string[];
  /** Every `release()` call, by path, in order. */
  readonly releases: string[];
  /** Paths whose clip was playing when `play()` was called again (a restart). */
  readonly restarts: string[];
  /** Change how later `play()` calls answer. */
  setPlayMode(mode: FakePlayMode | ((call: number) => FakePlayMode)): void;
}

/** Create a recording fake Audio_Backend for the Sound_Player tests. */
export function createFakeAudioBackend(options: FakeAudioOptions = {}): FakeAudioBackend {
  let mode: FakePlayMode | ((call: number) => FakePlayMode) = options.playMode ?? 'succeed';
  let calls = 0;
  const loads: string[] = [];
  const plays: string[] = [];
  const stops: string[] = [];
  const releases: string[] = [];
  const restarts: string[] = [];

  return {
    loads,
    plays,
    stops,
    releases,
    restarts,
    setPlayMode(next) {
      mode = next;
    },
    load(path) {
      loads.push(path);
      let playing = false;
      const handle: AudioClipHandle = {
        play() {
          const answer = typeof mode === 'function' ? mode(calls) : mode;
          calls += 1;
          plays.push(path);
          if (playing) restarts.push(path);
          if (answer === 'throw') throw new Error('play threw');
          if (answer === 'reject') return Promise.reject(new Error('play rejected'));
          playing = true;
          return Promise.resolve();
        },
        stop() {
          playing = false;
          stops.push(path);
        },
        release() {
          playing = false;
          releases.push(path);
        },
      };
      return handle;
    },
  };
}
