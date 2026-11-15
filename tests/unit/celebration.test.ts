import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findRoutine, routines } from '@/catalog';
import type { RoutineEntry } from '@/catalog';
import {
  advance,
  completionBonus,
  confirmSet,
  pauseWorkout,
  resumeWorkout,
  skipRest,
  skipSet,
  startWorkout,
  workoutView,
} from '@/workout-engine';
import type { Workout, WorkoutView } from '@/workout-engine';
import { format } from '@/ui/strings';
import { createSoundPlayer } from '@/ui/sound/sound-player';
import { bonusOf } from '@/ui/workout/bonus-rule';
import {
  bonusDelayMs,
  burstDurationMs,
  candyAnnouncement,
  celebrationReducer,
  firstBonusStage,
  initialCelebration,
  nextBonusStage,
} from '@/ui/workout/celebration';
import type { CelebrationState } from '@/ui/workout/celebration';
import {
  completeToSummary,
  createFakeAudioBackend,
  screenScriptArbitrary,
} from './support/celebration';
import type { FakePlayMode } from './support/celebration';

const graveyardShift = ((): RoutineEntry => {
  const routine = findRoutine('graveyard-shift');
  if (routine === undefined) throw new Error('Graveyard Shift is missing from the Catalog');
  return routine;
})();

/** The identity of the panel a view shows, as the Workout_Screen computes it. */
function keyOf(view: WorkoutView): string {
  if (view.phase === 'exercising') return `set-${view.position}`;
  if (view.phase === 'resting') return `rest-${view.nextPosition}`;
  if (view.phase === 'paused') return 'paused';
  return 'summary';
}

function show(state: CelebrationState, view: WorkoutView, reducedMotion = false): CelebrationState {
  return celebrationReducer(state, { type: 'view', view, panelKey: keyOf(view), reducedMotion });
}

/** Confirm the current Set, waiting out a seconds Set_Timer first. */
function confirmNow(workout: Workout, at: number): Workout {
  const view = workoutView(advance(workout, at));
  if (view.phase === 'exercising' && view.timer.kind === 'seconds') {
    return confirmSet(workout, at + view.timer.remainingMs);
  }
  return confirmSet(workout, at, 10);
}

/** Views of a hand-written run of Graveyard Shift: start, confirm, pause, resume, skip Rest, confirm. */
function firstSets() {
  let workout = startWorkout(graveyardShift, 0);
  const start = workoutView(workout);
  workout = confirmNow(workout, 1_000);
  const confirmed = workoutView(workout);
  const paused = workoutView((workout = pauseWorkout(workout, 2_000)));
  const resumed = workoutView((workout = resumeWorkout(workout, 3_000)));
  const afterRest = workoutView((workout = skipRest(workout, 3_500)));
  workout = confirmNow(workout, 5_000);
  const secondConfirmed = workoutView(workout);
  return { start, confirmed, paused, resumed, afterRest, secondConfirmed };
}

/** Play a whole Workout, confirming each Set for which `confirm(position, total)` is true. */
function playToSummary(
  routine: RoutineEntry,
  confirm: (position: number, total: number) => boolean,
): WorkoutView[] {
  let workout = startWorkout(routine, 0);
  const views = [workoutView(workout)];
  let now = 0;
  for (let guard = 0; guard < 1_000; guard += 1) {
    const view = views[views.length - 1];
    if (view === undefined || view.phase === 'summary') break;
    now += 1_000;
    if (view.phase === 'exercising') {
      workout = confirm(view.position, view.totalSets) ? confirmNow(workout, now) : skipSet(workout, now);
    } else if (view.phase === 'resting') {
      workout = skipRest(workout, now);
    } else {
      workout = resumeWorkout(workout, now);
    }
    views.push(workoutView(workout));
  }
  return views;
}

describe('the Candy_Burst and Workout_Live_Region state', () => {
  it('a burst ends when the panel changes', () => {
    const { start, confirmed, afterRest } = firstSets();
    const shown = show(show(initialCelebration, start), confirmed);
    expect(shown.burst).not.toBeNull();
    expect(keyOf(afterRest)).not.toBe(keyOf(confirmed));
    const next = show(shown, afterRest);
    expect(next.burst).toBeNull();
    expect(next.note).toBeNull();
  });

  it('a pause ends a burst and resume does not bring it back', () => {
    const { start, confirmed, paused, resumed } = firstSets();
    const shown = show(show(initialCelebration, start), confirmed);
    const whilePaused = show(shown, paused);
    expect(whilePaused.burst).toBeNull();
    expect(show(whilePaused, resumed).burst).toBeNull();
  });

  it('page hidden ends a burst', () => {
    const { start, confirmed } = firstSets();
    const shown = show(show(initialCelebration, start), confirmed);
    const ended = celebrationReducer(shown, { type: 'end' });
    expect(ended.burst).toBeNull();
    expect(ended.note).toEqual(shown.note);
  });

  it('a stale expiry never ends a newer burst', () => {
    const { start, confirmed, secondConfirmed } = firstSets();
    const first = show(show(initialCelebration, start), confirmed);
    const second = show(first, secondConfirmed);
    expect(second.burst?.id).not.toBe(first.burst?.id);
    const staleId = first.burst?.id ?? -1;
    expect(celebrationReducer(second, { type: 'expire', id: staleId })).toBe(second);
  });

  it('a new burst replaces the showing one', () => {
    const { start, confirmed, secondConfirmed } = firstSets();
    const first = show(show(initialCelebration, start), confirmed);
    const second = show(first, secondConfirmed);
    expect(second.burst?.event.position).toBe(2);
    expect(second.burst?.id).toBe((first.burst?.id ?? 0) + 1);
  });

  it('the burst form is fixed when it starts', () => {
    const { start, confirmed } = firstSets();
    const still = show(show(initialCelebration, start), confirmed, true);
    expect(still.burst?.form).toBe('still');
    const animated = show(show(initialCelebration, start), confirmed, false);
    expect(animated.burst?.form).toBe('animated');
    // A later view on the same panel with the opposite preference keeps the form.
    const ticked = show(still, { ...confirmed }, false);
    expect(ticked.burst?.form).toBe('still');
  });

  it('an expiry keeps the live region text', () => {
    const { start, confirmed } = firstSets();
    const shown = show(show(initialCelebration, start), confirmed);
    const id = shown.burst?.id ?? -1;
    const expired = celebrationReducer(shown, { type: 'expire', id });
    expect(expired.burst).toBeNull();
    expect(expired.note).toEqual(shown.note);
  });

  it('the Candy gained is announced once with the next panel', () => {
    const { start, confirmed } = firstSets();
    const shown = show(show(initialCelebration, start), confirmed);
    const key = keyOf(confirmed);
    expect(candyAnnouncement(shown.note, key, 'Rest panel')).toBe(
      format('workout.announce.candy', { candy: '1', next: 'Rest panel' }),
    );
    expect(candyAnnouncement(shown.note, 'other-panel', 'Other panel')).toBe('Other panel');
    expect(candyAnnouncement(null, key, 'Rest panel')).toBe('Rest panel');
  });

  it('a pause and resume during the Rest does not repeat the Candy gained', () => {
    const { start, confirmed, paused, resumed } = firstSets();
    let state = show(show(initialCelebration, start), confirmed);
    state = show(state, paused);
    state = show(state, resumed);
    expect(keyOf(resumed)).toBe(keyOf(confirmed));
    expect(candyAnnouncement(state.note, keyOf(resumed), 'Rest panel')).toBe('Rest panel');
  });

  it('a partial summary announces the Candy gained without a bonus', () => {
    const views = playToSummary(graveyardShift, (position, total) => position === total);
    let state = initialCelebration;
    for (const view of views) state = show(state, view);
    const last = views[views.length - 1];
    expect(last?.phase).toBe('summary');
    if (last === undefined || last.phase !== 'summary') return;
    expect(last.outcome).toBe('partial');
    expect(state.note?.bonus).toBeNull();
    expect(candyAnnouncement(state.note, 'summary', 'Summary')).toBe(
      format('workout.announce.candy', { candy: '1', next: 'Summary' }),
    );
  });

  it('a completed summary announces the Candy gained and the bonus', () => {
    const views = playToSummary(graveyardShift, () => true);
    let state = initialCelebration;
    for (const view of views) state = show(state, view);
    const last = views[views.length - 1];
    expect(last?.phase === 'summary' && last.outcome).toBe('completed');
    expect(state.note?.bonus).toBe(completionBonus);
    expect(candyAnnouncement(state.note, 'summary', 'Summary')).toBe(
      format('workout.announce.candyBonus', {
        candy: '1',
        bonus: String(completionBonus),
        next: 'Summary',
      }),
    );
  });

  it('the Bonus_Moment goes waiting, animating, still', () => {
    expect(firstBonusStage(false)).toBe('waiting');
    const animating = nextBonusStage('waiting', 'delayEnded');
    expect(animating).toBe('animating');
    expect(nextBonusStage(animating, 'animationEnded')).toBe('still');
    expect(burstDurationMs).toBe(1_200);
    expect(bonusDelayMs).toBe(600);
  });

  it('page hidden makes the Bonus_Moment still, and reduced motion starts it still', () => {
    expect(nextBonusStage('waiting', 'hidden')).toBe('still');
    expect(nextBonusStage('animating', 'hidden')).toBe('still');
    expect(firstBonusStage(true)).toBe('still');
    expect(nextBonusStage('still', 'delayEnded')).toBe('still');
  });
});

describe('celebrations and sound', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** One Screen_Script run with the celebration and sound sides optionally attached. */
  function runWith(
    routine: RoutineEntry,
    startAt: number,
    script: Parameters<typeof completeToSummary>[2],
    mode: 'confirm' | 'skip',
    options: {
      readonly fed: boolean;
      readonly soundOn: boolean;
      readonly noise: readonly number[];
      readonly playModes: readonly FakePlayMode[];
    },
  ) {
    const backend = createFakeAudioBackend({
      playMode: (call) => options.playModes[call % options.playModes.length] ?? 'succeed',
    });
    const player = createSoundPlayer(backend);
    if (options.soundOn) player.setEnabled(true);
    let state = initialCelebration;
    let lastBurstId = 0;

    const run = completeToSummary(routine, startAt, script, mode, {
      celebrate: ({ previous, view, step }) => {
        if (options.fed) {
          state = show(state, view);
          if (state.burst !== null && state.burst.id !== lastBurstId) {
            lastBurstId = state.burst.id;
            player.play('setConfirmed');
          }
          const noise = options.noise[(step + 1) % options.noise.length] ?? 0;
          if (noise === 0 && state.burst !== null) {
            state = celebrationReducer(state, { type: 'expire', id: state.burst.id });
          } else if (noise === 1) {
            state = celebrationReducer(state, { type: 'end' });
          } else if (noise === 2) {
            state = celebrationReducer(state, { type: 'expire', id: 0 });
          }
        }
        if (view.phase === 'summary' && previous?.phase !== 'summary' && bonusOf(view) !== null) {
          player.playAfter('candyPop', bonusDelayMs);
        }
        if (options.noise[(step + 1) % options.noise.length] === 3) {
          vi.advanceTimersByTime(700);
        }
      },
    });
    vi.advanceTimersByTime(2_000);
    player.dispose();
    return run;
  }

  // Feature: candy-burst-and-sound, Property 3: Celebrations and sound never change the Workout
  // **Validates: Requirements 2.11, 5.11, 6.5, 6.6, 6.8**
  it('Property 3: celebrations and sound never change the Workout', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...routines),
        fc.integer({ min: 0, max: 1_000_000 }),
        screenScriptArbitrary(),
        fc.constantFrom<'confirm' | 'skip'>('confirm', 'skip'),
        fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 1, maxLength: 64 }),
        fc.array(fc.constantFrom<FakePlayMode>('succeed', 'reject'), { minLength: 1, maxLength: 16 }),
        (routine, startAt, script, mode, noise, playModes) => {
          const baseline = runWith(routine, startAt, script, mode, {
            fed: false,
            soundOn: false,
            noise,
            playModes,
          });
          const baseFinal = baseline.views[baseline.views.length - 1];
          expect(baseFinal?.phase).toBe('summary');
          if (baseFinal === undefined || baseFinal.phase !== 'summary') return;

          for (const fed of [false, true]) {
            for (const soundOn of [false, true]) {
              const other = runWith(routine, startAt, script, mode, { fed, soundOn, noise, playModes });
              expect(other.views).toEqual(baseline.views);
              const final = other.views[other.views.length - 1];
              expect(final?.phase).toBe('summary');
              if (final === undefined || final.phase !== 'summary') return;
              expect(final.candyEarned).toBe(baseFinal.candyEarned);
              expect(final.outcome).toBe(baseFinal.outcome);
              expect(final.activeMs).toBe(baseFinal.activeMs);
            }
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  it('bursts and sound never change Workout time', () => {
    const attached = runWith(graveyardShift, 0, [], 'confirm', {
      fed: true,
      soundOn: true,
      noise: [0, 1, 2, 3, 4, 5],
      playModes: ['succeed', 'reject'],
    });
    const plain = runWith(graveyardShift, 0, [], 'confirm', {
      fed: false,
      soundOn: false,
      noise: [4],
      playModes: ['succeed'],
    });
    const a = attached.views[attached.views.length - 1];
    const b = plain.views[plain.views.length - 1];
    expect(a?.phase === 'summary' && b?.phase === 'summary').toBe(true);
    if (a?.phase !== 'summary' || b?.phase !== 'summary') return;
    expect(a.activeMs).toBe(b.activeMs);
    expect(a.candyEarned).toBe(b.candyEarned);
    expect(attached.clock).toBe(plain.clock);
  });
});
