import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { findRoutine, routines } from '@/catalog';
import type { RoutineEntry } from '@/catalog';
import { completionBonus } from '@/workout-engine';
import type { SummaryView, WorkoutView } from '@/workout-engine';
import { bonusOf } from '@/ui/workout/bonus-rule';
import { completeToSummary, screenScriptArbitrary } from './support/celebration';
import type { ScreenStep } from './support/celebration';

function summaryOf(views: readonly WorkoutView[]): SummaryView {
  const last = views[views.length - 1];
  if (last === undefined || last.phase !== 'summary') throw new Error('the run did not reach the summary');
  return last;
}

function routineNamed(slug: string): RoutineEntry {
  const routine = findRoutine(slug);
  if (routine === undefined) throw new Error(`the Catalog holds no Routine ${slug}`);
  return routine;
}

function setCountOf(routine: RoutineEntry): number {
  return [...routine.steps, ...routine.coolDown].reduce((sum, step) => sum + step.sets, 0);
}

/** Steps that resolve one Set: leave a pause, skip the Rest, then confirm or skip. */
function resolveSet(kind: 'confirm' | 'skipSet'): readonly ScreenStep[] {
  return [
    { kind: 'resume', wait: 0, reps: 0 },
    { kind: 'skipRest', wait: 0, reps: 0 },
    { kind, wait: 0, reps: 10 },
  ];
}

describe('the Bonus_Rule', () => {
  it('the bonus shows exactly for a completed Workout', () => {
    // Feature: candy-burst-and-sound, Property 2: The bonus shows exactly for a completed Workout
    // **Validates: Requirements 5.1, 5.4, 5.8, 14.1, 14.3**
    fc.assert(
      fc.property(
        fc.constantFrom(...routines),
        fc.integer({ min: 0, max: 1_000_000 }),
        screenScriptArbitrary(),
        fc.constantFrom('confirm' as const, 'skip' as const),
        (routine, startAt, script, mode) => {
          const run = completeToSummary(routine, startAt, script, mode);
          const summary = summaryOf(run.views);
          const bonus = bonusOf(summary);
          if (summary.outcome === 'completed') {
            expect(bonus).toBe(completionBonus);
          } else {
            expect(bonus).toBeNull();
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  it('the Bonus_Moment shows only when every Set including the Cool-down was confirmed', () => {
    const routine = routineNamed('graveyard-shift');
    const total = setCountOf(routine);

    const allConfirmed = summaryOf(completeToSummary(routine, 0, [], 'confirm').views);
    expect(allConfirmed.outcome).toBe('completed');
    expect(bonusOf(allConfirmed)).toBe(completionBonus);

    // Every Set confirmed except the last one, a Stretch of the Cool-down.
    const lastSkipped: ScreenStep[] = [];
    for (let i = 0; i < total - 1; i += 1) lastSkipped.push(...resolveSet('confirm'));
    lastSkipped.push(...resolveSet('skipSet'));
    const oneSkipped = summaryOf(completeToSummary(routine, 0, lastSkipped, 'confirm').views);
    expect(oneSkipped.outcome).toBe('partial');
    expect(bonusOf(oneSkipped)).toBeNull();

    const quit = summaryOf(completeToSummary(routine, 0, [{ kind: 'quit', wait: 0, reps: 0 }], 'confirm').views);
    expect(quit.outcome).toBe('abandoned');
    expect(bonusOf(quit)).toBeNull();
  });
});
