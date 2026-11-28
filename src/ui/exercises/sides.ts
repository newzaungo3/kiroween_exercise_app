/**
 * Side_Rule helpers for the Exercise_Detail_Screen.
 *
 * Pure: no React, no storage. The Side_Note is shown only when the written
 * content of an Exercise mentions "left" or "right" as a whole word.
 */
import type { ExerciseEntry } from '@/catalog';

import { t } from '../strings';

const SIDE_WORD = /(?<!\p{L})(left|right)(?!\p{L})/iu;

/** True when any text contains "left" or "right" as a whole word, in any letter case. */
export function mentionsSide(texts: readonly string[]): boolean {
  return texts.some((text) => SIDE_WORD.test(text));
}

/** The texts of an entry that the Side_Rule covers: Instruction_Steps, Cues and Safety_Notes. */
export function sideRuleTexts(entry: ExerciseEntry): readonly string[] {
  return [...entry.stepIds, ...entry.cueIds, ...entry.safetyNoteIds].map((id) => t(id));
}
