import { describe, expect, it } from 'vitest';
import { cryptContent } from '@/catalog';
import type { OptionState } from '@/ui/crypt/offers';
import { optionStateWord } from '@/ui/crypt/option-state';

const WORDS = ['locked', 'unlocked', 'equipped', 'previewed'];
const OWNERSHIPS = ['locked', 'free', 'unlocked'] as const;

const [firstAccessory] = cryptContent.accessories;
if (firstAccessory === undefined) {
  throw new Error('The Crypt_Content has no Accessory');
}

function state(
  ownership: OptionState['ownership'],
  equipped: boolean,
  previewed: boolean,
): OptionState {
  return {
    option: firstAccessory as NonNullable<typeof firstAccessory>,
    ownership,
    equipped,
    previewed,
    unlock: null,
    hiddenBy: null,
  };
}

describe('the Crypt shows each option\'s state in a word, not colour alone', () => {
  it('every combination of ownership, equipped and previewed gives exactly one word', () => {
    for (const ownership of OWNERSHIPS) {
      for (const equipped of [false, true]) {
        for (const previewed of [false, true]) {
          const word = optionStateWord(state(ownership, equipped, previewed));
          expect(WORDS).toContain(word);
        }
      }
    }
  });

  it('an equipped Unlocked option shows only Equipped', () => {
    expect(optionStateWord(state('unlocked', true, false))).toBe('equipped');
  });

  it('a previewed locked option shows Previewed', () => {
    expect(optionStateWord(state('locked', false, true))).toBe('previewed');
  });

  it('a locked option that is not previewed shows Locked', () => {
    expect(optionStateWord(state('locked', false, false))).toBe('locked');
  });

  it('a free option that is not equipped shows Unlocked', () => {
    expect(optionStateWord(state('free', false, false))).toBe('unlocked');
  });
});
