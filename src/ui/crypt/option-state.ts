/**
 * The one state word of a Crypt_Option, so state is never shown by colour
 * alone. Pure.
 */
import type { OptionState } from './offers';

export type OptionStateWord = 'locked' | 'unlocked' | 'equipped' | 'previewed';

/**
 * equipped: Owned and equipped. previewed: Locked and previewed.
 * unlocked: Owned (free or Unlocked), not equipped. locked: Locked, not previewed.
 */
export function optionStateWord(state: OptionState): OptionStateWord {
  if (state.ownership === 'locked') {
    return state.previewed ? 'previewed' : 'locked';
  }
  return state.equipped ? 'equipped' : 'unlocked';
}
