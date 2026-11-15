/**
 * The Candy_Burst, the Bonus_Moment and the Sound_Toggle on the Workout_Screen,
 * on the phone and laptop projects.
 *
 * Time comes from Playwright's clock. Most tests install it before the page
 * loads and then pause it, so a burst or a Bonus_Moment stays on screen until
 * the test moves the clock on. `HTMLMediaElement.prototype.play` is stubbed in
 * an init script, so no sound is ever played and every play is recorded.
 */
import { expect, type Page, test } from '@playwright/test';

import { findEntryById, findRoutine, type ExerciseEntry, type RoutineEntry } from '@/catalog';
import { storageKey } from '@/progress-store';
import { routinePath, workoutPath } from '@/ui/routines/labels';
import { format, locales } from '@/ui/strings';
import { buildSetSlots, candyPerSet, completionBonus } from '@/workout-engine';

import {
  blockStorageWrites,
  graveyardShiftCheckpoint,
  readProgress,
  resumePrompt,
  seedCurrent,
} from './support/progress';
import {
  completeWorkout,
  confirmCurrentSet,
  openPreparing,
  skipCurrentSet,
  startWorkout,
} from './support/workout';

const en = locales.en;

function graveyardShift(): RoutineEntry {
  const routine = findRoutine('graveyard-shift');
  if (routine === undefined) throw new Error('The Catalog has no Routine "graveyard-shift".');
  return routine;
}

function entryById(id: string): ExerciseEntry {
  const entry = findEntryById(id);
  if (entry === undefined) throw new Error(`The Catalog has no entry "${id}".`);
  return entry;
}

const routine = graveyardShift();
const slots = buildSetSlots(routine);
const totalSets = slots.length;

function slotAt(index: number): (typeof slots)[number] {
  const slot = slots[index];
  if (slot === undefined) throw new Error(`The Routine has no Set slot ${index}.`);
  return slot;
}

/** Extra time past every wait, so a Set or Rest is certainly over. */
const marginMs = 1_000;
/** Longer than a burst (1,200 ms) and a whole Bonus_Moment (600 + 1,200 ms). */
const longEnoughMs = 3_000;

const setClipPath = '/assets/sounds/set_confirmed.mp3';
const popClipPath = '/assets/sounds/candy_pop.mp3';

const setHeading = (page: Page, entry: ExerciseEntry) =>
  page.getByRole('heading', { level: 2, name: en[entry.nameId], exact: true });
const restHeading = (page: Page) =>
  page.getByRole('heading', { level: 2, name: en['workout.rest.heading'], exact: true });
const summaryHeading = (page: Page) =>
  page.getByRole('heading', { level: 2, name: en['summary.heading'], exact: true });
const confirmButton = (page: Page) =>
  page.getByRole('button', { name: en['workout.confirm'], exact: true });
const liveRegion = (page: Page) => page.getByRole('status').first();
const burst = (page: Page) => page.locator('[data-candy-burst]');
const bonusMoment = (page: Page) => page.locator('[data-bonus-moment]');
const soundToggle = (page: Page) =>
  page.getByRole('button', { name: en['workout.sound.name'], exact: true });

/** Installs the clock before the page loads, shows the Preparing_Panel, then stops time. */
async function openFrozen(page: Page): Promise<void> {
  await page.clock.install();
  await openPreparing(page, routine);
  await page.clock.pauseAt(new Date(Date.now() + 10_000));
}

/**
 * Confirms every Set from `fromIndex` on but the last, and waits until the last Set
 * can be confirmed. The Set before `fromIndex` is already confirmed and its Rest over.
 */
async function reachLastSet(page: Page, fromIndex = 0): Promise<void> {
  const lastIndex = slots.length - 1;
  for (const [index, slot] of slots.entries()) {
    if (index < fromIndex) continue;
    await expect(setHeading(page, entryById(slot.entryId))).toBeVisible();
    if (slot.target.seconds !== undefined) {
      await page.clock.fastForward(slot.target.seconds * 1_000 + marginMs);
      await expect(confirmButton(page)).toBeEnabled();
    }
    if (index === lastIndex) return;
    await confirmCurrentSet(page);
    if (slot.restSeconds > 0) {
      await expect(restHeading(page)).toBeVisible();
      await page.clock.fastForward(slot.restSeconds * 1_000 + marginMs);
    }
  }
}

// --- the audio probe -----------------------------------------------------------------------------

interface AudioProbe {
  plays: { path: string; at: number }[];
  summarySeenAt: number | null;
}

/** Stubs `play`, recording each call, and records when the summary heading first appears. */
async function stubAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const probe: AudioProbe = { plays: [], summarySeenAt: null };
    (window as unknown as { __probe: AudioProbe }).__probe = probe;
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
      const source = this.currentSrc || this.src;
      probe.plays.push({ path: new URL(source, location.href).pathname, at: performance.now() });
      return Promise.resolve();
    };
    new MutationObserver(() => {
      if (probe.summarySeenAt === null && document.getElementById('summary-heading') !== null) {
        probe.summarySeenAt = performance.now();
      }
    }).observe(document, { childList: true, subtree: true });
  });
}

async function readProbe(page: Page): Promise<AudioProbe> {
  return page.evaluate(() => (window as unknown as { __probe: AudioProbe }).__probe);
}

async function playsOf(page: Page, path: string): Promise<number> {
  return (await readProbe(page)).plays.filter((play) => play.path === path).length;
}

/** Records the request URLs and methods of a page. */
function recordRequests(page: Page): { url: string; method: string }[] {
  const requests: { url: string; method: string }[] = [];
  page.on('request', (request) => {
    requests.push({ url: request.url(), method: request.method() });
  });
  return requests;
}

const soundRequests = (requests: readonly { url: string }[]) =>
  requests.filter((request) => new URL(request.url).pathname.startsWith('/assets/sounds/'));

// --- burst geometry --------------------------------------------------------------------------------

interface GeometrySnapshot {
  readonly burstShown: boolean;
  /** Controls and the timer that the Burst_Layer overlaps. */
  readonly overlapped: readonly string[];
  readonly layerTakesInput: boolean;
  /** Boxes of the panel's elements, relative to the panel; the timer and aria-hidden art left out. */
  readonly boxes: readonly (readonly number[])[];
}

async function snapshotGeometry(page: Page, panelSelector: string): Promise<GeometrySnapshot> {
  return page.evaluate((selector) => {
    const layer = document.querySelector('[data-burst-layer]');
    const panel = document.querySelector(selector);
    if (layer === null || panel === null) throw new Error(`No layer or panel "${selector}".`);
    layer.scrollIntoView({ block: 'center' });
    const layerBox = layer.getBoundingClientRect();
    const panelBox = panel.getBoundingClientRect();
    const overlapped = Array.from(
      panel.querySelectorAll('button, input, a, [role="timer"]'),
    )
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return (
          box.width > 0 &&
          box.height > 0 &&
          box.left < layerBox.right &&
          box.right > layerBox.left &&
          box.top < layerBox.bottom &&
          box.bottom > layerBox.top
        );
      })
      .map((element) => element.textContent ?? element.tagName);
    const hit = document.elementFromPoint(
      layerBox.left + layerBox.width / 2,
      layerBox.top + layerBox.height / 2,
    );
    const boxes = Array.from(panel.querySelectorAll('*'))
      .filter((element) => element.closest('[aria-hidden="true"], [role="timer"]') === null)
      .map((element) => {
        const box = element.getBoundingClientRect();
        return [box.left - panelBox.left, box.top - panelBox.top, box.width, box.height];
      });
    return {
      burstShown: document.querySelector('[data-candy-burst]') !== null,
      overlapped,
      layerTakesInput: hit !== null && layer.contains(hit),
      boxes,
    };
  }, panelSelector);
}

/** With a burst showing, then after it ended: no overlap, no input, no layout shift. */
async function expectBurstGeometry(page: Page, panelSelector: string, label: string): Promise<void> {
  await expect(burst(page)).toHaveCount(1);
  const showing = await snapshotGeometry(page, panelSelector);
  expect(showing.burstShown, `${label}: a burst shows`).toBe(true);
  expect(showing.overlapped, `${label}: the Burst_Layer covers no control or timer`).toEqual([]);
  expect(showing.layerTakesInput, `${label}: the Burst_Layer takes no pointer input`).toBe(false);
  expect(showing.boxes.length).toBeGreaterThan(1);

  await page.clock.fastForward(longEnoughMs);
  await expect(burst(page)).toHaveCount(0);
  const after = await snapshotGeometry(page, panelSelector);
  expect(after.boxes, `${label}: no box moved when the burst ended`).toEqual(showing.boxes);
}

// --- the specs -------------------------------------------------------------------------------------

test.describe('Candy burst and sound', () => {
  test.setTimeout(120_000);

  test.describe('the Candy_Burst', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('a confirmed Set shows +1 in the animated form, announces the Candy gained and ends by itself', async ({
      page,
    }) => {
      await openFrozen(page);
      await startWorkout(page);
      await confirmCurrentSet(page);

      await expect(restHeading(page)).toBeVisible();
      await expect(burst(page)).toHaveCount(1);
      await expect(burst(page)).toHaveAttribute('data-burst-form', 'animated');
      await expect(burst(page)).toHaveText(format('workout.burst.candy', { candy: String(candyPerSet) }));
      const next = entryById(slotAt(1).entryId);
      await expect(liveRegion(page)).toHaveText(
        format('workout.announce.candy', {
          candy: String(candyPerSet),
          next: format('workout.announce.rest', { exercise: en[next.nameId] }),
        }),
      );

      await page.clock.fastForward(2_000);
      await expect(burst(page)).toHaveCount(0);
      // The announcement stays after the burst ends.
      await expect(liveRegion(page)).toContainText(String(candyPerSet));
    });

    test('a skipped Set shows no burst', async ({ page }) => {
      await openFrozen(page);
      await startWorkout(page);
      await skipCurrentSet(page);

      await expect(setHeading(page, entryById(slotAt(1).entryId))).toBeVisible();
      await expect(burst(page)).toHaveCount(0);
      await page.clock.fastForward(2_000);
      await expect(burst(page)).toHaveCount(0);
    });

    test('the burst covers no control, takes no input and moves nothing on the Rest panel and the summary', async ({
      page,
    }) => {
      await openFrozen(page);
      await startWorkout(page);
      await confirmCurrentSet(page);
      await expect(restHeading(page)).toBeVisible();
      await expectBurstGeometry(page, 'section[aria-labelledby="rest-heading"]', 'Rest panel');

      await page.clock.fastForward(slotAt(0).restSeconds * 1_000 + marginMs);
      await reachLastSet(page, 1);
      await confirmCurrentSet(page);
      await expect(summaryHeading(page)).toBeVisible();
      // The recorded balance line is part of the settled layout.
      await expect(page.getByText(/^Your Candy balance is now \d+\.$/)).toBeVisible();
      await expectBurstGeometry(page, 'section[aria-labelledby="summary-heading"]', 'Summary panel');
    });

    test('at 200% text size the burst still covers no control and moves nothing', async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name !== 'phone', 'Large text is checked on the phone.');
      await openFrozen(page);
      await startWorkout(page);
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await confirmCurrentSet(page);
      await expect(restHeading(page)).toBeVisible();
      await expectBurstGeometry(page, 'section[aria-labelledby="rest-heading"]', 'Rest panel at 200%');

      await page.clock.fastForward(slotAt(0).restSeconds * 1_000 + marginMs);
      await reachLastSet(page, 1);
      await confirmCurrentSet(page);
      await expect(summaryHeading(page)).toBeVisible();
      await expect(page.getByText(/^Your Candy balance is now \d+\.$/)).toBeVisible();
      await expectBurstGeometry(
        page,
        'section[aria-labelledby="summary-heading"]',
        'Summary panel at 200%',
      );
    });
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('a confirm shows the still +1 with no Candy piece and no running animation', async ({
      page,
    }) => {
      await openFrozen(page);
      await startWorkout(page);
      await confirmCurrentSet(page);

      await expect(burst(page)).toHaveCount(1);
      await expect(burst(page)).toHaveAttribute('data-burst-form', 'still');
      await expect(burst(page)).toHaveText(format('workout.burst.candy', { candy: String(candyPerSet) }));
      await expect(burst(page).locator('[data-piece]')).toHaveCount(0);
      const running = await burst(page).evaluate(
        (element) => element.getAnimations({ subtree: true }).length,
      );
      expect(running).toBe(0);
    });
  });

  test.describe('the Bonus_Moment', () => {
    test('a completed Workout shows it, announces the bonus and keeps the links usable', async ({
      page,
    }) => {
      await openFrozen(page);
      await startWorkout(page);
      await reachLastSet(page);
      await confirmCurrentSet(page);
      await expect(summaryHeading(page)).toBeVisible();

      await expect(bonusMoment(page)).toHaveCount(1);
      await expect(bonusMoment(page)).toContainText(
        format('summary.bonusMoment', { bonus: String(completionBonus) }),
      );
      await expect(liveRegion(page)).toHaveText(
        format('workout.announce.candyBonus', {
          candy: String(candyPerSet),
          bonus: String(completionBonus),
          next: en['workout.announce.summary'],
        }),
      );

      const back = page.getByRole('link', { name: en['summary.backToRoutine'], exact: true });
      const home = page.getByRole('link', { name: en['common.backHome'], exact: true });
      await expect(bonusMoment(page)).toHaveAttribute('data-bonus-stage', 'waiting');
      await back.click({ trial: true });
      await home.click({ trial: true });

      await page.clock.fastForward(700);
      await expect(bonusMoment(page)).toHaveAttribute('data-bonus-stage', 'animating');
      await back.click({ trial: true });
      await home.click({ trial: true });

      await page.clock.fastForward(longEnoughMs);
      await expect(bonusMoment(page)).toHaveAttribute('data-bonus-stage', 'still');
      await expect(back).toHaveAttribute('href', routinePath(routine));
      await back.click();
      await expect(page).toHaveURL(new RegExp(`${routinePath(routine)}$`));
    });

    test('a partial Workout shows no Bonus_Moment and says why', async ({ page }) => {
      await page.clock.install();
      await openPreparing(page, routine);
      await startWorkout(page);
      await completeWorkout(page, routine, [0]);

      await expect(bonusMoment(page)).toHaveCount(0);
      await expect(
        page.getByText(format('summary.noBonus', { bonus: String(completionBonus) }), { exact: true }),
      ).toBeVisible();
    });
  });

  test.describe('the Sound_Toggle', () => {
    test('starts off, makes no sound request during a whole Workout and plays nothing', async ({
      page,
    }) => {
      const requests = recordRequests(page);
      await stubAudio(page);
      await openFrozen(page);

      const toggle = soundToggle(page);
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      await expect(toggle).toContainText(en['workout.sound.off']);

      await startWorkout(page);
      await completeWorkout(page, routine);
      await page.clock.fastForward(longEnoughMs);

      expect(soundRequests(requests)).toEqual([]);
      expect((await readProbe(page)).plays).toEqual([]);
    });

    test('turning it on is stored and still on after a reload', async ({ page }) => {
      await page.goto(workoutPath(routine));
      const toggle = soundToggle(page);
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await expect(toggle).toContainText(en['workout.sound.on']);
      await expect
        .poll(async () => {
          const stored = (await readProgress(page)) as { settings?: { soundOn?: unknown } } | null;
          return stored?.settings?.soundOn;
        })
        .toBe(true);

      await page.reload();
      await expect(soundToggle(page)).toHaveAttribute('aria-pressed', 'true');
      await expect(soundToggle(page)).toContainText(en['workout.sound.on']);
    });

    test('one confirm plays one Set_Confirmed_Sound and the Candy_Pop_Sound waits 600 ms after the summary', async ({
      page,
    }) => {
      await stubAudio(page);
      await seedCurrent(page, { soundOn: true });
      await openFrozen(page);
      await expect(soundToggle(page)).toHaveAttribute('aria-pressed', 'true');

      await startWorkout(page);
      await confirmCurrentSet(page);
      await expect(restHeading(page)).toBeVisible();
      await expect.poll(() => playsOf(page, setClipPath)).toBe(1);
      expect(await playsOf(page, popClipPath)).toBe(0);

      await page.clock.fastForward(slotAt(0).restSeconds * 1_000 + marginMs);
      await reachLastSet(page, 1);
      await confirmCurrentSet(page);
      await expect(summaryHeading(page)).toBeVisible();
      await expect.poll(() => playsOf(page, setClipPath)).toBe(totalSets);
      expect(await playsOf(page, popClipPath), 'nothing before the delay').toBe(0);

      await page.clock.fastForward(700);
      await expect.poll(() => playsOf(page, popClipPath)).toBe(1);
      const probe = await readProbe(page);
      const pop = probe.plays.find((play) => play.path === popClipPath);
      expect(probe.summarySeenAt).not.toBeNull();
      expect((pop?.at ?? 0) - (probe.summarySeenAt ?? Number.POSITIVE_INFINITY)).toBeGreaterThanOrEqual(600);

      await page.clock.fastForward(longEnoughMs);
      expect(await playsOf(page, popClipPath)).toBe(1);
      expect(await playsOf(page, setClipPath)).toBe(totalSets);
    });

    test('activating it keeps focus, plays nothing and changes neither the timer nor the live region', async ({
      page,
    }) => {
      await stubAudio(page);
      await seedCurrent(page, { soundOn: true });
      await openFrozen(page);
      await startWorkout(page);
      await confirmCurrentSet(page);
      await expect(restHeading(page)).toBeVisible();
      await expect.poll(() => playsOf(page, setClipPath)).toBe(1);

      const timer = page.getByRole('timer');
      const timerBefore = await timer.textContent();
      const liveBefore = await liveRegion(page).textContent();
      const toggle = soundToggle(page);

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      await expect(toggle).toBeFocused();
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await expect(toggle).toBeFocused();

      expect((await readProbe(page)).plays).toHaveLength(1);
      expect(await timer.textContent()).toBe(timerBefore);
      expect(await liveRegion(page).textContent()).toBe(liveBefore);
    });

    test('is inert while a Confirm_Dialog is open', async ({ page }) => {
      await seedCurrent(page, { soundOn: true });
      await openFrozen(page);
      await startWorkout(page);
      await page.getByRole('button', { name: en['workout.skipSet'], exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible();

      const reachable = await soundToggle(page).evaluate((toggle) => {
        toggle.scrollIntoView({ block: 'center' });
        const box = toggle.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return hit !== null && toggle.contains(hit);
      });
      expect(reachable, 'the dialog covers the toggle').toBe(false);
      await expect(soundToggle(page)).toHaveAttribute('aria-pressed', 'true');
    });

    test('browsing Exercises and Stretches makes no request for a sound', async ({ page }) => {
      const requests = recordRequests(page);
      await seedCurrent(page, { soundOn: true });
      for (const list of ['/exercises', '/stretches']) {
        await page.goto(list);
        const hrefs = await page
          .locator('main a')
          .evaluateAll((links) =>
            links.map((link) => link.getAttribute('href') ?? '').filter((href) => href !== ''),
          );
        const details = hrefs.filter((href) => new RegExp(`^${list}/[^/]+$`).test(href));
        expect(details.length, `${list} links to its entries`).toBeGreaterThan(0);
        for (const href of details) {
          await page.goto(href);
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
      }
      expect(soundRequests(requests)).toEqual([]);
    });

    test('with sound on, a whole Workout leaves only the Storage_Key and makes only GET or HEAD requests to the origin', async ({
      page,
    }) => {
      const requests = recordRequests(page);
      await stubAudio(page);
      await seedCurrent(page, { soundOn: true });
      await openFrozen(page);
      await startWorkout(page);
      await completeWorkout(page, routine);
      await page.clock.fastForward(longEnoughMs);

      const stored = await page.evaluate(async () => ({
        local: Object.keys(window.localStorage),
        session: window.sessionStorage.length,
        databases: (await window.indexedDB.databases()).length,
      }));
      expect(stored.local).toEqual([storageKey]);
      expect(stored.session).toBe(0);
      expect(stored.databases).toBe(0);
      expect(await page.context().cookies()).toEqual([]);

      const origin = new URL(page.url()).origin;
      for (const request of requests) {
        if (!request.url.startsWith('http')) continue;
        expect(new URL(request.url).origin, `${request.url} goes to the origin`).toBe(origin);
        expect(['GET', 'HEAD'], `${request.method} ${request.url}`).toContain(request.method);
      }
      for (const request of soundRequests(requests)) {
        expect([setClipPath, popClipPath]).toContain(new URL(request.url).pathname);
      }
    });

    test('with browser storage unavailable, the toggle works for the page, says so, and is off after a reload', async ({
      page,
    }) => {
      await blockStorageWrites(page);
      await page.goto(workoutPath(routine));
      const toggle = soundToggle(page);
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByText(en['progress.unavailable'], { exact: true })).toBeVisible();

      await page.reload();
      await expect(soundToggle(page)).toHaveAttribute('aria-pressed', 'false');
    });
  });

  test.describe('hydration', () => {
    const states: readonly [string, (page: Page) => Promise<void>, boolean][] = [
      ['no stored progress', async () => {}, false],
      ['sound off', (page) => seedCurrent(page, { candy: 15 }), false],
      ['sound on', (page) => seedCurrent(page, { candy: 15, soundOn: true }), false],
      [
        'a Stored_Checkpoint',
        (page) =>
          seedCurrent(page, {
            candy: 15,
            soundOn: true,
            checkpoint: graveyardShiftCheckpoint(1),
          }),
        true,
      ],
    ];

    for (const [name, seed, hasCheckpoint] of states) {
      test(`the Workout route logs no hydration warning with ${name}`, async ({ page }) => {
        const messages: string[] = [];
        page.on('console', (message) => messages.push(message.text()));
        page.on('pageerror', (error) => messages.push(error.message));
        await seed(page);
        await page.goto(workoutPath(routine));
        if (hasCheckpoint) {
          await expect(resumePrompt(page)).toBeVisible();
        } else {
          await expect(soundToggle(page)).toBeVisible();
        }
        await page.waitForLoadState('networkidle');
        expect(
          messages.filter((text) => /hydrat|react\.dev\/errors\/(418|423|425)|React error #(418|423|425)/i.test(text)),
        ).toEqual([]);
      });
    }
  });
});
