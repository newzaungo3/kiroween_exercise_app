/**
 * Reduced motion across the Site (Requirements 1.1, 1.2, 1.3, 1.6-1.10).
 *
 * With the Reduced_Motion_Preference on, no CSS animation or transition runs
 * or is pending in any Audit_State, the Coach starts paused and draws no
 * frames, the Candy_Burst is the still "+1" and the Bonus_Moment does not
 * animate. With the preference off, the same pieces do animate, so the
 * checks above are not vacuous.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';

import { entries, findEntry, findEntryById, findRoutine, type RoutineEntry } from '@/catalog';
import { exercisePath } from '@/ui/exercises/labels';
import { format, locales, t } from '@/ui/strings';
import { buildSetSlots, candyPerSet } from '@/workout-engine';

import { auditStates, showAuditState } from './support/audit-states';
import { collectRunningAnimations } from './support/collect';
import { openPreparing, startWorkout } from './support/workout';
import { countDrawCalls, waitForCoach } from './support/webgl';

const en = locales.en;

// Software WebGL and real waits: a generous budget per test.
test.describe.configure({ timeout: 180_000 });

const marginMs = 1_000;

function graveyardShift(): RoutineEntry {
  const routine = findRoutine('graveyard-shift');
  if (routine === undefined) throw new Error('The Catalog has no Routine "graveyard-shift".');
  return routine;
}

const routine = graveyardShift();
const slots = buildSetSlots(routine);

const burst = (page: Page): Locator => page.locator('[data-candy-burst]');
const bonusMoment = (page: Page): Locator => page.locator('[data-bonus-moment]');
const confirmButton = (page: Page): Locator =>
  page.getByRole('button', { name: en['workout.confirm'], exact: true });
const viewerRegion = (page: Page): Locator =>
  page.getByRole('region', { name: en['viewer.region.label'], exact: true, includeHidden: true });

/** Running or pending animations inside one element and its descendants. */
function animationsIn(locator: Locator): Promise<string[]> {
  return locator.evaluate((element) =>
    element
      .getAnimations({ subtree: true })
      .filter((a) => a.playState === 'running' || a.pending)
      .map((a) => `${a.id}:${a.playState}`),
  );
}

/** Installs the clock, shows the Preparing_Panel, then stops time so a burst stays on screen. */
async function openFrozen(page: Page): Promise<void> {
  await page.clock.install();
  await openPreparing(page, routine);
  await page.clock.pauseAt(new Date(Date.now() + 10_000));
}

/** Confirms every Set but the last and waits until the last Set can be confirmed. */
async function reachLastSet(page: Page): Promise<void> {
  const lastIndex = slots.length - 1;
  for (const [index, slot] of slots.entries()) {
    const entry = findEntryById(slot.entryId);
    if (entry === undefined) throw new Error(`The Catalog has no entry "${slot.entryId}".`);
    await expect(page.getByRole('heading', { level: 2, name: t(entry.nameId), exact: true })).toBeVisible();
    if (slot.target.seconds !== undefined) {
      await page.clock.fastForward(slot.target.seconds * 1_000 + marginMs);
      await expect(confirmButton(page)).toBeEnabled();
    }
    if (index === lastIndex) return;
    await confirmButton(page).click();
    if (slot.restSeconds > 0) {
      await expect(
        page.getByRole('heading', { level: 2, name: en['workout.rest.heading'], exact: true }),
      ).toBeVisible();
      await page.clock.fastForward(slot.restSeconds * 1_000 + marginMs);
    }
  }
}

test.describe('with the Reduced_Motion_Preference on', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  for (const state of auditStates()) {
    test(`nothing animates and the Coach stays still in ${state.id}`, async ({ page }) => {
      const counter = await countDrawCalls(page);
      await showAuditState(page, state);

      expect(await collectRunningAnimations(page), 'running or pending animations right after the state shows').toEqual(
        [],
      );
      await page.waitForTimeout(1_000);
      expect(await collectRunningAnimations(page), 'running or pending animations 1 s later').toEqual([]);

      if (!state.hasViewer) return;

      const phase = await page.locator('[data-viewer-phase]').first().getAttribute('data-viewer-phase');
      if (phase === 'ready') {
        const region = viewerRegion(page);
        if ((await region.count()) > 0) {
          await expect(
            region.getByRole('button', { name: en['viewer.play'], exact: true, includeHidden: true }),
            'the Play/Pause button offers Play',
          ).toHaveCount(1);
          await expect(
            region.getByRole('button', { name: en['viewer.pause'], exact: true, includeHidden: true }),
            'the Play/Pause button does not offer Pause',
          ).toHaveCount(0);
        }
      }

      const before = await counter.read();
      await page.waitForTimeout(2_000);
      expect(await counter.read(), 'WebGL draw calls over 2 s').toBe(before);
    });
  }

  test('a confirmed rep Set shows the still +1 and nothing animates', async ({ page }) => {
    await openFrozen(page);
    await startWorkout(page);
    await confirmButton(page).click();

    await expect(burst(page)).toHaveCount(1);
    await expect(burst(page)).toHaveAttribute('data-burst-form', 'still');
    await expect(burst(page)).toHaveText(format('workout.burst.candy', { candy: String(candyPerSet) }));
    expect(await animationsIn(burst(page)), 'animations in the Candy_Burst').toEqual([]);
    expect(await collectRunningAnimations(page), 'animations on the page').toEqual([]);
  });

  test('the completed summary shows a Bonus_Moment with no animation', async ({ page }) => {
    await openFrozen(page);
    await startWorkout(page);
    await reachLastSet(page);
    await confirmButton(page).click();

    await expect(bonusMoment(page)).toHaveCount(1);
    await page.clock.fastForward(3_000);
    expect(await animationsIn(bonusMoment(page)), 'animations in the Bonus_Moment').toEqual([]);
    expect(await collectRunningAnimations(page), 'animations on the page').toEqual([]);
  });
});

test.describe('changing the preference while the Site is open', () => {
  test('turning it on stops every animation at once and a Viewer opened by a link starts paused', async ({
    page,
  }) => {
    const entry = entries[0];
    if (entry === undefined) throw new Error('The Catalog has no Exercise_Entry.');

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const bat = page.locator('[data-decoration="bat"]').first();
    await expect(bat).toBeAttached();
    await expect
      .poll(async () => (await animationsIn(bat)).length, {
        message: 'a Decoration animates without the preference',
      })
      .toBeGreaterThan(0);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await collectRunningAnimations(page), 'animations right after the preference turns on').toEqual([]);

    await page
      .getByRole('navigation', { name: en['home.nav.label'], exact: true })
      .getByRole('link', { name: en['section.exercises.name'] })
      .click();
    await page.waitForURL(/\/exercises\/?$/);
    await page.getByRole('link', { name: t(entry.nameId) }).first().click();
    await page.waitForURL(exercisePath(entry));
    await waitForCoach(page, { exercise: entry });

    await expect(viewerRegion(page).getByRole('button', { name: en['viewer.play'], exact: true })).toBeVisible();
    await expect(viewerRegion(page).getByRole('button', { name: en['viewer.pause'], exact: true })).toHaveCount(0);
  });
});

test.describe('with the Reduced_Motion_Preference off', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('a Decoration shows a running animation', async ({ page }) => {
    await page.goto('/');
    const bat = page.locator('[data-decoration="bat"]').first();
    await expect(bat).toBeAttached();
    await expect
      .poll(async () => (await animationsIn(bat)).length, { message: 'running animations in a Decoration' })
      .toBeGreaterThan(0);
  });

  test('the Loading art shows a running animation', async ({ page }) => {
    const exercise = findEntry('exercise', 'grave-rise');
    if (exercise === undefined) throw new Error('The Catalog has no Exercise "grave-rise".');

    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(`**${exercise.coach.asset}`, async (route) => {
      await released;
      await route.continue();
    });

    try {
      await page.goto(exercisePath(exercise));
      const area = page.locator('[data-viewer-phase]');
      await expect(area).toHaveAttribute('data-viewer-phase', 'loading');
      const art = area.locator('[data-viewer-loading-art]');
      await expect(art).toBeVisible();
      await expect
        .poll(async () => (await animationsIn(art)).length, { message: 'running animations in the Loading art' })
        .toBeGreaterThan(0);
    } finally {
      release();
    }
  });

  test('the Candy_Burst shows a running animation', async ({ page }) => {
    await openFrozen(page);
    await startWorkout(page);
    await confirmButton(page).click();

    await expect(burst(page)).toHaveAttribute('data-burst-form', 'animated');
    expect((await animationsIn(burst(page))).length, 'running animations in the Candy_Burst').toBeGreaterThan(0);
  });

  test('the Bonus_Moment shows a running animation', async ({ page }) => {
    await openFrozen(page);
    await startWorkout(page);
    await reachLastSet(page);
    await confirmButton(page).click();

    await expect(bonusMoment(page)).toHaveAttribute('data-bonus-stage', 'waiting');
    await page.clock.fastForward(700);
    await expect(bonusMoment(page)).toHaveAttribute('data-bonus-stage', 'animating');
    expect((await animationsIn(bonusMoment(page))).length, 'running animations in the Bonus_Moment').toBeGreaterThan(0);
  });
});
