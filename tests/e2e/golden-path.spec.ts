/**
 * Smoke_Test: the Golden_Path as one new visitor in one browser context.
 *
 * Empty storage is Playwright's fresh context; nothing is seeded. The
 * Fast_Clock is installed before the only `page.goto`, so seconds targets and
 * Rests end through `page.clock.fastForward` inside `completeWorkout`. Every
 * amount comes from the code it protects and every text from the English
 * Locale. The page guard fails the step in which an uncaught page error or a
 * request to another origin happens (ADR 0002).
 */
import { expect, test } from '@playwright/test';

import { routines, type RoutineEntry } from '@/catalog';
import { welcomeGiftCandy } from '@/progress-store';
import { routineName } from '@/ui/routines/labels';
import { sectionName } from '@/ui/sections';
import { format, t } from '@/ui/strings';
import { buildSetSlots, candyPerSet, completionBonus } from '@/workout-engine';

import { cryptBalance, equipToggle, findOption, unlockButton, unlockOption } from './support/crypt';
import { backHomeLink, homeNavLink, routineListLink, routineStartLink } from './support/navigation';
import { guardPage } from './support/page-guard';
import { homeBalance, readCandyBalance, readProgress } from './support/progress';
import { completeWorkout, startWorkout, summaryPanel } from './support/workout';

const graveyardShiftId = 'graveyard-shift';

const graveyardShift: RoutineEntry = (() => {
  const found = routines.find((routine) => routine.id === graveyardShiftId);
  if (found === undefined) throw new Error(`The Catalog has no Routine "${graveyardShiftId}".`);
  return found;
})();

const slots = buildSetSlots(graveyardShift);
/** Every Set is confirmed: no position is skipped. */
const noSkippedPositions: readonly number[] = [];
/** Full_Workout_Candy: every Set confirmed, Cool-down included, plus the Completion_Bonus. */
const fullWorkoutCandy = slots.length * candyPerSet + completionBonus;
const witchHat = findOption('witch-hat');

const candy = (amount: number) => ({ candy: String(amount) });
const guardMessage = 'uncaught page errors and requests to another origin';

test.use({ reducedMotion: 'reduce' });

test('a new visitor receives the Welcome gift, completes Graveyard Shift with the bonus and Unlocks the witch hat', async ({
  page,
  baseURL,
}) => {
  const guard = guardPage(page, baseURL);
  await page.clock.install();
  await page.goto('/');

  const startBalance = await test.step('the home screen gives a new visitor the Welcome gift', async () => {
    await expect(page.getByText(format('home.candy.welcome', candy(welcomeGiftCandy)), { exact: true })).toBeVisible();
    await expect(homeBalance(page)).toHaveText(format('home.candy.balance', candy(welcomeGiftCandy)));
    expect(await readProgress(page)).toMatchObject({
      candy: welcomeGiftCandy,
      history: [],
      unlocks: [],
      settings: { soundOn: false },
    });
    const balance = await readCandyBalance(homeBalance(page));
    expect(guard.problems(), guardMessage).toEqual([]);
    return balance;
  });
  const afterWorkout = startBalance + fullWorkoutCandy;
  const afterUnlock = afterWorkout - witchHat.price;

  await test.step('the Routine screens lead to the Graveyard Shift Workout', async () => {
    await homeNavLink(page, 'routines').click();
    await expect(page.getByRole('heading', { name: sectionName('routines'), exact: true })).toBeVisible();
    await routineListLink(page, graveyardShift).click();
    await expect(page.getByRole('heading', { name: routineName(graveyardShift), exact: true })).toBeVisible();
    await routineStartLink(page).click();
    await expect(page.getByRole('button', { name: t('workout.start'), exact: true })).toBeVisible();
    await startWorkout(page);
    expect(guard.problems(), guardMessage).toEqual([]);
  });

  await test.step('every Set of Graveyard Shift is confirmed, Cool-down included', async () => {
    await completeWorkout(page, graveyardShift, noSkippedPositions);
    expect(guard.problems(), guardMessage).toEqual([]);
  });

  await test.step('the summary shows a completed Workout with the bonus', async () => {
    const summary = summaryPanel(page);
    const shows = (text: string) => expect(summary.getByText(text, { exact: true })).toBeVisible();
    await shows(format('summary.outcome', { outcome: t('summary.outcome.completed') }));
    await shows(format('summary.bonusMoment', { bonus: String(completionBonus) }));
    await shows(format('summary.candy', candy(fullWorkoutCandy)));
    await shows(format('summary.setsConfirmed', { count: String(slots.length) }));
    await shows(format('summary.setsSkipped', { count: String(noSkippedPositions.length) }));
    await shows(format('summary.balance', { balance: String(afterWorkout) }));
    expect(guard.problems(), guardMessage).toEqual([]);
  });

  await test.step('the home screen shows the raised Candy balance', async () => {
    await backHomeLink(summaryPanel(page)).click();
    await expect(page.getByRole('heading', { name: t('app.name'), exact: true })).toBeVisible();
    await expect(homeBalance(page)).toHaveText(format('home.candy.balance', candy(afterWorkout)));
    expect(await readCandyBalance(homeBalance(page))).toBeGreaterThan(startBalance);
    await expect(page.getByText(format('home.candy.welcome', candy(welcomeGiftCandy)), { exact: true })).toBeHidden();
    expect(guard.problems(), guardMessage).toEqual([]);
  });

  await test.step('the witch hat is Unlocked in the Crypt and kept after a reload', async () => {
    await homeNavLink(page, 'crypt').click();
    await expect(cryptBalance(page)).toHaveText(format('crypt.balance', candy(afterWorkout)));
    await expect(unlockButton(page, witchHat)).toBeEnabled();
    await unlockOption(page, witchHat.id);

    const expectOwned = async () => {
      await expect(cryptBalance(page)).toHaveText(format('crypt.balance', candy(afterUnlock)));
      await expect(unlockButton(page, witchHat)).toBeHidden();
      await expect(equipToggle(page, witchHat)).toBeVisible();
    };
    await expectOwned();
    await page.reload();
    await expectOwned();
    expect(guard.problems(), guardMessage).toEqual([]);
  });
});
