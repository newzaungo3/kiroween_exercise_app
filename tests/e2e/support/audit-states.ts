/**
 * Audit_States: the fixed list of screens and states that every Site-wide
 * accessibility check runs over. Built from `screens`, the Catalog and the
 * Crypt_Content, so a new Section, Exercise_Entry or Routine joins every
 * check without a spec edit.
 *
 * Workout states are reached through the Workout_Screen's own buttons and
 * Playwright's clock. Seeds go through `progress.ts` at the current
 * Schema_Version. Nothing here calls the Workout_Engine except
 * `buildSetSlots`, which only reads the Routine's Set slots.
 */
import { expect, type Locator, type Page } from '@playwright/test';

import { cryptContent, findRoutine } from '@/catalog';
import type { CryptOption } from '@/catalog';
import type { UnlockRecord, WorkoutRecord } from '@/progress-store';
import { locales } from '@/ui/strings';
import { buildSetSlots } from '@/workout-engine';

import {
  graveyardShiftCheckpoint,
  seedCheckpoint,
  seedCurrent,
} from './progress';
import { exerciseDetailScreens, screens } from './screens';
import {
  completeWorkout,
  confirmCurrentSet,
  openPreparing,
  pauseWorkout,
  skipCurrentSet,
  startWorkout,
} from './workout';
import { disableWebGL } from './webgl';

const en = locales.en;

export type AuditGroup = 'screen' | 'resume' | 'workout' | 'crypt' | 'history' | 'still';

export interface AuditState {
  /** Stable id used in test names, e.g. "screen /exercises/grave-rise" or "workout seconds-set-finished". */
  readonly id: string;
  readonly group: AuditGroup;
  /** True when the state shows a Viewer (waits for ready or fallback). */
  readonly hasViewer: boolean;
  /** True when the state shows a timer. */
  readonly hasTimer: boolean;
  /** Seeds, installs the clock if needed, navigates and drives the controls. Never touches the Workout_Engine. */
  open(page: Page): Promise<void>;
  /** The element that proves the state is showing. */
  expected(page: Page): Locator;
}

const routineId = 'graveyard-shift';
const showTimeoutMs = 10_000;
const viewerTimeoutMs = 30_000;

function graveyardShift() {
  const routine = findRoutine(routineId);
  if (routine === undefined) throw new Error(`The Catalog has no Routine "${routineId}".`);
  return routine;
}

const h1 = (page: Page): Locator => page.getByRole('heading', { level: 1 });
const h2 = (page: Page, name: string): Locator =>
  page.getByRole('heading', { level: 2, name, exact: true });
const confirmButton = (page: Page): Locator =>
  page.getByRole('button', { name: en['workout.confirm'] });
const openDialog = (page: Page): Locator => page.locator('dialog[open]');

/** Screens outside the Exercise_Detail_Screens that also show a Viewer. */
const otherViewerScreens: ReadonlySet<string> = new Set(['/crypt']);

/**
 * Texts a screen shows only until the Progress_Store has been read in the
 * browser. A state is shown once none of them is on the page, so every check
 * samples the screen the visitor actually reads, not its server-rendered
 * loading state.
 */
const progressLoadingTexts: readonly string[] = [
  en['home.candy.loading'],
  en['resume.loading'],
  en['history.loading'],
  en['crypt.loading'],
];

/** Starts the Workout on `graveyard-shift` with the clock installed before `goto`. */
async function openStarted(page: Page): Promise<void> {
  await page.clock.install();
  await openPreparing(page, graveyardShift());
  await startWorkout(page);
}

/** Index of the first seconds Set slot of `graveyard-shift`, and its target in seconds. */
function firstSecondsSet(): { readonly index: number; readonly seconds: number } {
  const slots = buildSetSlots(graveyardShift());
  const index = slots.findIndex((slot) => slot.target.seconds !== undefined);
  const seconds = slots[index]?.target.seconds;
  if (index < 0 || seconds === undefined) {
    throw new Error(`The Routine "${routineId}" has no seconds Set.`);
  }
  return { index, seconds };
}

/** Starts the Workout and skips every Set before the first seconds Set. */
async function openAtFirstSecondsSet(page: Page): Promise<number> {
  await openStarted(page);
  const { index, seconds } = firstSecondsSet();
  for (let i = 0; i < index; i += 1) {
    await skipCurrentSet(page);
    await expect(openDialog(page)).toHaveCount(0);
  }
  return seconds;
}

function workoutState(
  name: string,
  options: {
    readonly hasViewer: boolean;
    readonly hasTimer: boolean;
    readonly open: (page: Page) => Promise<void>;
    readonly expected: (page: Page) => Locator;
  },
): AuditState {
  return { id: `workout ${name}`, group: 'workout', ...options };
}

/** The cheapest option with a Price and the one Unlock the Crypt state equips. */
function cryptSeed(): {
  readonly candy: number;
  readonly unlocks: readonly UnlockRecord[];
  readonly coach: { readonly color?: string; readonly accessories?: readonly string[] };
} {
  const paid: readonly CryptOption[] = [...cryptContent.coachColors, ...cryptContent.accessories]
    .filter((option) => option.price > 0)
    .sort((a, b) => a.price - b.price);
  const [owned, ...locked] = paid;
  const cheapestLocked = locked[0];
  if (owned === undefined || cheapestLocked === undefined) {
    throw new Error('The Crypt_Content needs at least two options with a Price.');
  }
  return {
    candy: Math.max(0, cheapestLocked.price - 1),
    unlocks: [{ id: owned.id, kind: owned.kind, candySpent: owned.price }],
    coach: owned.kind === 'color' ? { color: owned.id } : { accessories: [owned.id] },
  };
}

const historyRecords: readonly WorkoutRecord[] = [
  {
    id: `${routineId}:1700000000000`,
    routineId,
    finishedAt: 1_700_000_000_000,
    outcome: 'completed',
    candyEarned: 20,
  },
  {
    id: `${routineId}:1700086400000`,
    routineId,
    finishedAt: 1_700_086_400_000,
    outcome: 'partial',
    candyEarned: 8,
  },
];

/** Every Audit_State, built from `screens` and the Catalog. */
export function auditStates(): readonly AuditState[] {
  const detailPaths = new Set<string>(exerciseDetailScreens);
  const states: AuditState[] = screens.map((path): AuditState => ({
    id: `screen ${path}`,
    group: 'screen',
    hasViewer: detailPaths.has(path) || otherViewerScreens.has(path),
    hasTimer: false,
    open: async (page) => {
      await page.goto(path);
    },
    expected: h1,
  }));

  states.push({
    id: 'resume home',
    group: 'resume',
    hasViewer: false,
    hasTimer: false,
    open: async (page) => {
      await seedCheckpoint(page, graveyardShiftCheckpoint(1));
      await page.goto('/');
    },
    expected: (page) => page.getByRole('region', { name: en['resume.heading'] }),
  });

  states.push(
    workoutState('preparing', {
      hasViewer: false,
      hasTimer: false,
      open: async (page) => {
        await page.clock.install();
        await openPreparing(page, graveyardShift());
      },
      expected: (page) => page.getByRole('button', { name: en['workout.start'] }),
    }),
    workoutState('rep-set', {
      hasViewer: true,
      hasTimer: false,
      open: openStarted,
      expected: confirmButton,
    }),
    workoutState('seconds-set-counting', {
      hasViewer: true,
      hasTimer: true,
      open: async (page) => {
        await openAtFirstSecondsSet(page);
        await page.clock.fastForward(2_000);
      },
      expected: (page) => page.getByRole('timer'),
    }),
    workoutState('seconds-set-finished', {
      hasViewer: true,
      hasTimer: true,
      open: async (page) => {
        const seconds = await openAtFirstSecondsSet(page);
        await page.clock.fastForward(seconds * 1_000 + 1_000);
      },
      expected: (page) => confirmButton(page).and(page.locator(':enabled')),
    }),
    workoutState('rest', {
      hasViewer: true,
      hasTimer: true,
      open: async (page) => {
        await openStarted(page);
        await confirmCurrentSet(page);
      },
      expected: (page) => h2(page, en['workout.rest.heading']),
    }),
    workoutState('paused', {
      hasViewer: true,
      // A paused rep Set shows no timer; only a held seconds Set or Rest does.
      hasTimer: false,
      open: async (page) => {
        await openStarted(page);
        await pauseWorkout(page);
      },
      expected: (page) => page.getByRole('region', { name: en['workout.paused.heading'] }),
    }),
    workoutState('skip-dialog', {
      hasViewer: true,
      hasTimer: false,
      open: async (page) => {
        await openStarted(page);
        await page.getByRole('button', { name: en['workout.skipSet'], exact: true }).click();
      },
      expected: openDialog,
    }),
    workoutState('quit-dialog', {
      hasViewer: true,
      hasTimer: false,
      open: async (page) => {
        await openStarted(page);
        await page.getByRole('button', { name: en['workout.quit'], exact: true }).click();
      },
      expected: openDialog,
    }),
    workoutState('summary-completed', {
      hasViewer: false,
      hasTimer: false,
      open: async (page) => {
        await openStarted(page);
        await completeWorkout(page, graveyardShift());
      },
      expected: (page) => page.locator('[data-bonus-moment]'),
    }),
    workoutState('summary-partial', {
      hasViewer: false,
      hasTimer: false,
      open: async (page) => {
        await openStarted(page);
        await completeWorkout(page, graveyardShift(), [0]);
      },
      expected: (page) => h2(page, en['summary.heading']),
    }),
  );

  states.push({
    id: 'crypt locked-and-equipped',
    group: 'crypt',
    hasViewer: true,
    hasTimer: false,
    open: async (page) => {
      const seed = cryptSeed();
      await seedCurrent(page, { candy: seed.candy, unlocks: seed.unlocks, coach: seed.coach });
      await page.goto('/crypt');
    },
    expected: (page) => page.locator('button:disabled').first(),
  });

  states.push({
    id: 'history entries',
    group: 'history',
    hasViewer: false,
    hasTimer: false,
    open: async (page) => {
      await seedCurrent(page, { candy: 28, history: historyRecords });
      await page.goto('/history');
    },
    expected: (page) => page.getByRole('list', { name: en['history.list.label'] }),
  });

  const firstDetail = exerciseDetailScreens[0];
  if (firstDetail === undefined) throw new Error('The Catalog has no Exercise_Detail_Screen.');
  states.push({
    id: 'still exercise-detail',
    group: 'still',
    hasViewer: true,
    hasTimer: false,
    open: async (page) => {
      await disableWebGL(page);
      await page.goto(firstDetail);
    },
    expected: (page) => page.locator('[data-viewer-phase="fallback"]'),
  });

  return states;
}

/** Waits up to 10 s for `expected`, then for no Loading_State and loaded fonts. Fails naming the state. */
export async function waitForAuditState(page: Page, state: AuditState): Promise<void> {
  await expect(
    state.expected(page).first(),
    `Audit_State "${state.id}" did not show within 10 s`,
  ).toBeVisible({ timeout: showTimeoutMs });

  for (const text of progressLoadingTexts) {
    await expect(
      page.getByText(text, { exact: true }),
      `Audit_State "${state.id}" still shows "${text}" after 10 s`,
    ).toHaveCount(0, { timeout: showTimeoutMs });
  }

  if (state.hasViewer) {
    await expect
      .poll(() => page.locator('[data-viewer-phase]').first().getAttribute('data-viewer-phase'), {
        message: `Audit_State "${state.id}": the Viewer reached neither ready nor fallback`,
        timeout: viewerTimeoutMs,
      })
      .toMatch(/^(ready|fallback)$/);
  }

  await page.evaluate(() => document.fonts.ready.then(() => true));
}

/** Opens and waits; the one entry point every Site-wide spec uses. */
export async function showAuditState(page: Page, state: AuditState): Promise<void> {
  await state.open(page);
  await waitForAuditState(page, state);
}
