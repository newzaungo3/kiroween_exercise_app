import fc from 'fast-check';

import { describe, expect, it } from 'vitest';
import { entries, findStretch } from '@/catalog';
import { mentionsSide, sideRuleTexts } from '@/ui/exercises/sides';
import { t } from '@/ui/strings';
import { sideRuleBreaks } from './support/side-words';

type Token = { text: string; breaks: string | null };

const casings: ((word: string) => string)[] = [
  (w) => w,
  (w) => w.toUpperCase(),
  (w) => w.charAt(0).toUpperCase() + w.slice(1),
  (w) => w.charAt(0) + w.slice(1).toUpperCase(),
];

function applyCasing(index: number, word: string): string {
  const casing = casings[index];
  if (casing === undefined) {
    throw new Error(`No casing at index ${index}`);
  }
  return casing(word);
}

const sideToken = fc
  .record({
    word: fc.constantFrom('left', 'right'),
    wordCase: fc.integer({ min: 0, max: casings.length - 1 }),
    prefixed: fc.boolean(),
    prefixCase: fc.integer({ min: 0, max: casings.length - 1 }),
  })
  .map(({ word, wordCase, prefixed, prefixCase }): Token => {
    const side = applyCasing(wordCase, word);
    return prefixed
      ? { text: `${applyCasing(prefixCase, 'your')} ${side}`, breaks: null }
      : { text: side, breaks: side };
  });

const plainToken = fc
  .constantFrom('leftover', 'bright', 'lefty', 'copyright', 'straight', 'hello', 'knees', 'Coach,')
  .map((text): Token => ({ text, breaks: null }));

describe('the Side_Rule matcher', () => {
  // Feature: accessibility-pass, Property 6: The Side_Rule matcher accepts only "your left"/"your right"
  // **Validates: Requirements 8.1, 8.8, 8.9**
  it('accepts a Side_Word only directly after "your " and never flags words that contain one', () => {
    fc.assert(
      fc.property(fc.array(fc.oneof(sideToken, plainToken), { maxLength: 12 }), (tokens) => {
        const text = tokens.map((t) => t.text).join(' ');
        const expected = tokens.flatMap((t) => (t.breaks === null ? [] : [t.breaks]));
        expect(sideRuleBreaks(text)).toEqual(expected);
      }),
      { numRuns: 100 },
    );
  });

  it('leftover and bright are not Side_Words', () => {
    expect(sideRuleBreaks('The leftover light is bright.')).toEqual([]);
  });

  it('Your Right passes the Side_Rule', () => {
    expect(sideRuleBreaks('Raise Your Right arm.')).toEqual([]);
  });

  it('a bare Side_Word breaks the Side_Rule', () => {
    expect(sideRuleBreaks('Lean left, then RIGHT.')).toEqual(['left', 'RIGHT']);
  });
});

describe('the Side_Rule over the Catalog', () => {
  // **Validates: Requirements 8.1, 8.8, 8.9**
  it("left and right always mean the Coach's own sides", () => {
    const failures: string[] = [];
    for (const entry of entries) {
      const ids = [...entry.stepIds, ...entry.cueIds, ...entry.safetyNoteIds];
      for (const id of ids) {
        const text = t(id);
        if (sideRuleBreaks(text).length > 0) {
          failures.push(`${entry.id} / ${id}: ${text}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  // **Validates: Requirements 8.2, 11.5**
  it('Gravestone Lean has the five Instruction_Steps that match its Demo_Clip', () => {
    const entry = findStretch('gravestone-lean');
    expect(entry).toBeDefined();
    expect(entry?.stepIds).toEqual([
      'exercise.gravestoneLean.step1',
      'exercise.gravestoneLean.step2',
      'exercise.gravestoneLean.step3',
      'exercise.gravestoneLean.step4',
      'exercise.gravestoneLean.step5',
    ]);
    expect(entry?.stepIds.map((id) => t(id))).toEqual([
      'Stand with your feet hip-width apart and your arms by your sides.',
      'Raise both arms overhead.',
      'Lean gently to your left until you feel a mild pull along your right side, and hold.',
      'Come back to the middle, then lean gently to your right until you feel a mild pull along your left side, and hold.',
      'Come back to standing and lower your arms.',
    ]);
  });

  // **Validates: Requirements 8.3**
  it('Gravestone Lean stays a Stretch with its seconds target', () => {
    const entry = findStretch('gravestone-lean');
    expect(entry?.kind).toBe('stretch');
    expect(entry?.target.seconds).toBe(30);
    expect(entry?.target.reps).toBeUndefined();
  });

  // **Validates: Requirements 8.5**
  it('the Side_Note is wanted for exactly the entries that have a Side_Word', () => {
    for (const entry of entries) {
      const texts = sideRuleTexts(entry);
      const hasSideWord = texts.some((text) => /\b(left|right)\b/i.test(text));
      expect(mentionsSide(texts), entry.id).toBe(hasSideWord);
    }
    expect(mentionsSide(['Lean to your left.'])).toBe(true);
    expect(mentionsSide(['Stand tall.'])).toBe(false);
  });
});
