import { completionBonus } from '@/workout-engine';
import type { SummaryView } from '@/workout-engine';

/** Bonus_Rule: the Completion_Bonus for a Summary_View with bonusIncluded; null otherwise. */
export function bonusOf(view: SummaryView): number | null {
  return view.bonusIncluded ? completionBonus : null;
}
