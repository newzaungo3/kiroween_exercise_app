import fc from 'fast-check';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { findRoutine, routines, type RoutineEntry } from '@/catalog';
import { RoutineDetailScreen } from '@/ui/routines/RoutineDetailScreen';
import { countLabel, lengthLabel, showsStepsHeading, stepLine } from '@/ui/routines/labels';

function graveyardShift(): RoutineEntry {
  const routine = findRoutine('graveyard-shift');
  if (routine === undefined) throw new Error('Graveyard Shift is missing from the Catalog');
  return routine;
}

/** A Routine whose estimate is exactly the given seconds: one Set, no Cool-down. */
function routineOfSeconds(seconds: number): RoutineEntry {
  return {
    ...graveyardShift(),
    steps: [{ entryId: 'grave-rise', sets: 1, target: { seconds }, restSeconds: 0 }],
    coolDown: [],
  };
}

describe('Routine labels', () => {
  it("Graveyard Shift's length reads About 10 minutes", () => {
    expect(lengthLabel(graveyardShift())).toBe('About 10 minutes');
  });

  it('a Routine of 1 minute reads About 1 minute', () => {
    expect(lengthLabel(routineOfSeconds(60))).toBe('About 1 minute');
  });

  it('a Routine of another number of minutes reads minutes in the plural', () => {
    expect(lengthLabel(routineOfSeconds(120))).toBe('About 2 minutes');
  });

  it('a count of 1 reads in the singular and a count of 2 in the plural', () => {
    expect(countLabel('exercises', 1)).toBe('1 Exercise');
    expect(countLabel('exercises', 2)).toBe('2 Exercises');
    expect(countLabel('stretches', 1)).toBe('1 Stretch');
    expect(countLabel('stretches', 2)).toBe('2 Stretches');
  });

  it('a Graveyard Shift step reads its Sets, target and Rest', () => {
    const graveRise = graveyardShift().steps.find((step) => step.entryId === 'grave-rise');
    if (graveRise === undefined) throw new Error('Grave Rise is missing from the Routine');
    expect(stepLine(graveRise)).toBe('3 Sets · 10 reps · Rest 30 seconds');
  });
});

function renderDetail(routine: RoutineEntry): string {
  return renderToStaticMarkup(createElement(RoutineDetailScreen, { routine }));
}

function shippedRoutine(slug: string): RoutineEntry {
  const routine = findRoutine(slug);
  if (routine === undefined) throw new Error(`${slug} is missing from the Catalog`);
  return routine;
}

describe('Routine detail Exercises block', () => {
  // Feature: nice-to-have-content, Property 2: The Routine_Detail_Screen shows the Exercises block exactly when steps is non-empty
  // **Validates: Requirements 6.6, 6.7**
  it('a Routine shows the Exercises block exactly when it has Exercise steps', () => {
    fc.assert(
      fc.property(fc.constantFrom(...routines), (routine) => {
        expect(showsStepsHeading(routine)).toBe(routine.steps.length > 0);
      }),
      { numRuns: 200 },
    );
  });

  it('Moonlight Stretch shows the Cool-down but no Exercises heading or list', () => {
    const html = renderDetail(shippedRoutine('moonlight-stretch'));
    expect(html).not.toContain('>Exercises</h2>');
    expect(html).toContain('>Cool-down</h2>');
    expect(html.match(/<ol/g)).toHaveLength(1);
    expect(html.match(/<li/g)).toHaveLength(3);
  });

  it('Graveyard Shift shows both the Exercises block and the Cool-down', () => {
    const html = renderDetail(graveyardShift());
    expect(html).toContain('>Exercises</h2>');
    expect(html).toContain('>Cool-down</h2>');
    expect(html.match(/<ol/g)).toHaveLength(2);
  });
});
