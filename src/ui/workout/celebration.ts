import type { WorkoutView } from '@/workout-engine';
import { format } from '@/ui/strings';
import { bonusOf } from './bonus-rule';
import { burstOf } from './burst-rule';
import type { BurstEvent } from './burst-rule';

/** How long a Candy_Burst shows (UI timer, never the Workout_Clock). */
export const burstDurationMs = 1_200;
/** Wait before the Bonus_Moment animates and the Candy_Pop_Sound plays. */
export const bonusDelayMs = 600;

export type BurstForm = 'animated' | 'still';

export interface ShownBurst {
  /** Increases by one per Burst_Event; the React key. */
  readonly id: number;
  readonly event: BurstEvent;
  /** Fixed when the burst starts. */
  readonly form: BurstForm;
  /** The panel the confirm produced. */
  readonly panelKey: string;
}

/** What the Workout_Live_Region adds to the panel text, until the panel key changes. */
export interface CandyNote {
  readonly panelKey: string;
  readonly candy: number;
  /** The Completion_Bonus at a completed summary; otherwise null. */
  readonly bonus: number | null;
}

export interface CelebrationState {
  readonly lastView: WorkoutView | null;
  readonly burst: ShownBurst | null;
  readonly note: CandyNote | null;
  readonly nextId: number;
}

export type CelebrationAction =
  | {
      readonly type: 'view';
      readonly view: WorkoutView | null;
      readonly panelKey: string;
      readonly reducedMotion: boolean;
    }
  | { readonly type: 'expire'; readonly id: number }
  | { readonly type: 'end' };

export const initialCelebration: CelebrationState = {
  lastView: null,
  burst: null,
  note: null,
  nextId: 1,
};

export function celebrationReducer(
  state: CelebrationState,
  action: CelebrationAction,
): CelebrationState {
  switch (action.type) {
    case 'view': {
      const { view, panelKey, reducedMotion } = action;
      if (view === state.lastView) return state;
      const event = view === null ? null : burstOf(state.lastView, view);
      if (view !== null && event !== null) {
        return {
          lastView: view,
          burst: {
            id: state.nextId,
            event,
            form: reducedMotion ? 'still' : 'animated',
            panelKey,
          },
          note: {
            panelKey,
            candy: event.candy,
            bonus: view.phase === 'summary' ? bonusOf(view) : null,
          },
          nextId: state.nextId + 1,
        };
      }
      return {
        ...state,
        lastView: view,
        burst: state.burst !== null && state.burst.panelKey === panelKey ? state.burst : null,
        note: state.note !== null && state.note.panelKey === panelKey ? state.note : null,
      };
    }
    case 'expire':
      if (state.burst === null || state.burst.id !== action.id) return state;
      return { ...state, burst: null };
    case 'end':
      if (state.burst === null) return state;
      return { ...state, burst: null };
  }
}

/** The live-region text: the panel text, prefixed with the Candy_Note when it belongs to this panel. */
export function candyAnnouncement(
  note: CandyNote | null,
  panelKey: string,
  panelText: string,
): string {
  if (note === null || note.panelKey !== panelKey) return panelText;
  if (note.bonus === null) {
    return format('workout.announce.candy', { candy: String(note.candy), next: panelText });
  }
  return format('workout.announce.candyBonus', {
    candy: String(note.candy),
    bonus: String(note.bonus),
    next: panelText,
  });
}

export type BonusStage = 'waiting' | 'animating' | 'still';
export type BonusEvent = 'delayEnded' | 'animationEnded' | 'hidden';

export function firstBonusStage(reducedMotion: boolean): BonusStage {
  return reducedMotion ? 'still' : 'waiting';
}

export function nextBonusStage(stage: BonusStage, event: BonusEvent): BonusStage {
  if (event === 'hidden') return 'still';
  if (stage === 'waiting' && event === 'delayEnded') return 'animating';
  if (stage === 'animating' && event === 'animationEnded') return 'still';
  return stage;
}
