/**
 * The Workout is readable without being noisy (Requirements 3.1 to 3.9): the
 * Set_Panel exposes its Exercise, Set and target as text, focus and the
 * Workout_Live_Region follow each panel change once, a Confirm_Dialog changes
 * no live region, timers are silent `m:ss` timers, a seconds Set that reaches
 * its target is announced once, and the Rest_Panel names what comes next.
 *
 * Time comes from Playwright's clock, installed before `goto`.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';

import { findEntryById, findRoutine } from '@/catalog';
import { format, locales } from '@/ui/strings';
import { buildSetSlots } from '@/workout-engine';

import { auditStates, showAuditState } from './support/audit-states';
import { collectLiveTexts } from './support/collect';
import { isMmSs } from './support/measure';
import { simulatePageHidden } from './support/webgl';
import {
  confirmCurrentSet,
  openPreparing,
  pauseWorkout,
  quitWorkout,
  resumeWorkout,
  skipCurrentSet,
  startWorkout,
  timerSeconds,
} from './support/workout';

const en = locales.en;

const routine = (() => {
  const found = findRoutine('graveyard-shift');
  if (found === undefined) throw new Error('The Catalog has no Routine "graveyard-shift".');
  return found;
})();
const slots = buildSetSlots(routine);

function entryName(entryId: string): string {
  const entry = findEntryById(entryId);
  if (entry === undefined) throw new Error(`The Catalog has no entry "${entryId}".`);
  return en[entry.nameId];
}

function targetText(slot: (typeof slots)[number]): string {
  return slot.target.reps !== undefined
    ? format('workout.set.targetReps', { reps: String(slot.target.reps) })
    : format('workout.set.targetSeconds', { seconds: String(slot.target.seconds) });
}

/** The heading that takes focus when a panel changes. */
const panelHeading = (page: Page): Locator => page.locator('h2[tabindex="-1"]');
const finishedRegion = (page: Page): Locator => page.locator('[data-set-finished-region]');
const firstSecondsIndex = slots.findIndex((slot) => slot.target.seconds !== undefined);

async function openStarted(page: Page): Promise<void> {
  await page.clock.install();
  await openPreparing(page, routine);
  await startWorkout(page);
  await expect(panelHeading(page)).toHaveText(entryName(slots[0]?.entryId ?? ''));
  await waitForViewer(page);
}

/** The Viewer's own Loading_State is a live region; wait until it has settled. */
async function waitForViewer(page: Page): Promise<void> {
  await expect
    .poll(() => page.locator('[data-viewer-phase]').first().getAttribute('data-viewer-phase'), { timeout: 30_000 })
    .toMatch(/^(ready|fallback)$/);
}

/** Skips every Set before the first seconds Set; returns its target in seconds. */
async function openAtSecondsSet(page: Page): Promise<number> {
  await openStarted(page);
  for (let i = 0; i < firstSecondsIndex; i += 1) {
    await skipCurrentSet(page);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  }
  const seconds = slots[firstSecondsIndex]?.target.seconds;
  if (seconds === undefined) throw new Error('The Routine has no seconds Set.');
  await expect(page.getByRole('timer')).toBeVisible();
  await waitForViewer(page);
  return seconds;
}

// --- live region log ------------------------------------------------------------------

interface LiveLog {
  readonly workout: string[];
  readonly finished: string[];
}

/** Records every distinct text of the Workout_Live_Region and the Set_Finished_Region from now on. */
async function startLiveLog(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __liveObserver?: MutationObserver; __liveLog?: LiveLog };
    w.__liveObserver?.disconnect();
    const read = (): LiveLog => {
      const finished = document.querySelector('[data-set-finished-region]');
      const workout = finished?.previousElementSibling ?? null;
      const clean = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
      return { workout: [clean(workout)], finished: [clean(finished)] };
    };
    const log = read();
    w.__liveLog = log;
    const observer = new MutationObserver(() => {
      const now = read();
      if (now.workout[0] !== log.workout[log.workout.length - 1]) log.workout.push(now.workout[0] ?? '');
      if (now.finished[0] !== log.finished[log.finished.length - 1]) log.finished.push(now.finished[0] ?? '');
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    w.__liveObserver = observer;
  });
}

async function readLiveLog(page: Page): Promise<LiveLog> {
  return page.evaluate(() => (window as unknown as { __liveLog: LiveLog }).__liveLog);
}

/** After one panel change: focus on the new heading within 1 s and exactly one Workout_Live_Region change. */
async function expectOnePanelChange(page: Page, change: () => Promise<void>, heading: string | RegExp): Promise<void> {
  await startLiveLog(page);
  await change();
  await expect(panelHeading(page)).toHaveText(heading, { timeout: 1_000 });
  await expect(panelHeading(page)).toBeFocused({ timeout: 1_000 });
  const log = await readLiveLog(page);
  expect(log.workout.length - 1, `Workout_Live_Region texts: ${JSON.stringify(log.workout)}`).toBe(1);
}

// --- 3.1 ------------------------------------------------------------------------------

test('the Set_Panel exposes the Exercise, the Set number and the target as text', async ({ page }) => {
  await openStarted(page);
  const first = slots[0];
  if (first === undefined) throw new Error('The Routine has no Set.');
  await expect(page.getByRole('heading', { level: 2, name: entryName(first.entryId) })).toBeVisible();
  const panel = page.locator('section[aria-labelledby="set-heading"]');
  await expect(
    panel.getByText(format('workout.set.of', { number: String(first.setNumber), count: String(first.setCount) }), {
      exact: true,
    }),
  ).toBeVisible();
  await expect(panel.getByText(targetText(first), { exact: true })).toBeVisible();
});

// --- 3.2 ------------------------------------------------------------------------------

test('each panel change moves focus to the heading and changes the Workout_Live_Region once', async ({ page }) => {
  await openStarted(page);
  const second = slots[1];
  if (second === undefined) throw new Error('The Routine has no second Set.');

  await expectOnePanelChange(page, () => confirmCurrentSet(page), en['workout.rest.heading']);
  await expectOnePanelChange(
    page,
    () => page.getByRole('button', { name: en['workout.skipRest'], exact: true }).click(),
    entryName(second.entryId),
  );
  await expectOnePanelChange(page, () => pauseWorkout(page), en['workout.paused.heading']);
  await expectOnePanelChange(page, () => resumeWorkout(page), entryName(second.entryId));
  await expectOnePanelChange(page, () => quitWorkout(page), en['summary.heading.ended']);
});

test('the next Set of the same Exercise is a panel change too', async ({ page }) => {
  await openStarted(page);
  const [first, second] = slots;
  if (first === undefined || second === undefined || first.entryId !== second.entryId) {
    throw new Error('The Routine must start with two Sets of one Exercise.');
  }
  await confirmCurrentSet(page);
  await expectOnePanelChange(
    page,
    () => page.getByRole('button', { name: en['workout.skipRest'], exact: true }).click(),
    entryName(second.entryId),
  );
  await expect(page.locator('section[aria-labelledby="set-heading"]')).toContainText(
    format('workout.set.of', { number: String(second.setNumber), count: String(second.setCount) }),
  );
});

// --- 3.3 ------------------------------------------------------------------------------

test('opening and closing a Confirm_Dialog changes no live region', async ({ page }) => {
  await openStarted(page);
  await startLiveLog(page);
  const before = await collectLiveTexts(page);

  await page.getByRole('button', { name: en['workout.skipSet'], exact: true }).click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  expect(await collectLiveTexts(page), 'a live region changed when the dialog opened').toEqual(before);

  await page.getByRole('button', { name: en['workout.dialog.cancel'], exact: true }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(await collectLiveTexts(page), 'a live region changed when the dialog closed').toEqual(before);

  const log = await readLiveLog(page);
  expect(log.workout).toHaveLength(1);
  expect(log.finished).toHaveLength(1);
});

// --- 3.4 and 3.6 ----------------------------------------------------------------------

for (const state of auditStates().filter((candidate) => candidate.hasTimer)) {
  test(`every timer has the timer role, a name and m:ss text, outside every live region in ${state.id}`, async ({
    page,
  }) => {
    await showAuditState(page, state);
    const timers = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('[role="timer"]')).map((el) => ({
        name: el.getAttribute('aria-label') ?? '',
        text: (el.textContent ?? '').trim(),
        ariaLive: el.getAttribute('aria-live'),
        inLiveRegion:
          el.closest(
            '[aria-live="polite"], [aria-live="assertive"], [role="status"], [role="alert"], [role="log"]',
          ) !== null,
      })),
    );
    expect(timers.length, `${state.id} shows no timer`).toBeGreaterThan(0);
    for (const timer of timers) {
      expect(timer.name.trim(), `${state.id}: timer name`).not.toBe('');
      expect(isMmSs(timer.text), `${state.id}: timer text "${timer.text}" is not m:ss`).toBe(true);
      expect(timer.inLiveRegion, `${state.id}: timer sits in a live region`).toBe(false);
      expect([null, 'off'], `${state.id}: timer aria-live`).toContain(timer.ariaLive);
    }
  });
}

/** The timer facts of the page: role, name, text and whether a live region holds it. */
async function expectSilentTimers(page: Page, label: string): Promise<void> {
  const timers = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('[role="timer"]')).map((el) => ({
      name: el.getAttribute('aria-label') ?? '',
      text: (el.textContent ?? '').trim(),
      ariaLive: el.getAttribute('aria-live'),
      inLiveRegion:
        el.closest('[aria-live="polite"], [aria-live="assertive"], [role="status"], [role="alert"], [role="log"]') !==
        null,
    })),
  );
  expect(timers.length, `${label} shows no timer`).toBeGreaterThan(0);
  for (const timer of timers) {
    expect(timer.name.trim(), `${label}: timer name`).not.toBe('');
    expect(isMmSs(timer.text), `${label}: timer text "${timer.text}" is not m:ss`).toBe(true);
    expect(timer.inLiveRegion, `${label}: timer sits in a live region`).toBe(false);
    expect([null, 'off'], `${label}: timer aria-live`).toContain(timer.ariaLive);
  }
}

test('the timer on the Paused_Panel of a seconds Set is a silent m:ss timer', async ({ page }) => {
  await openAtSecondsSet(page);
  await pauseWorkout(page);
  await expect(page.getByRole('region', { name: en['workout.paused.heading'] })).toBeVisible();
  await expectSilentTimers(page, 'paused seconds Set');
});

test('the timer on the Paused_Panel of a Rest is a silent m:ss timer', async ({ page }) => {
  await openStarted(page);
  await confirmCurrentSet(page);
  await expect(panelHeading(page)).toHaveText(en['workout.rest.heading']);
  await pauseWorkout(page);
  await expect(page.getByRole('region', { name: en['workout.paused.heading'] })).toBeVisible();
  await expectSilentTimers(page, 'paused Rest');
});

// --- 3.5 ------------------------------------------------------------------------------

test('a countdown that ends before its target changes no live text', async ({ page }) => {
  const seconds = await openAtSecondsSet(page);
  expect(seconds).toBeGreaterThan(6);
  await startLiveLog(page);
  const before = await collectLiveTexts(page);
  const timer = page.getByRole('timer');
  const start = await timerSeconds(timer);

  for (let step = 0; step < 5; step += 1) {
    await page.clock.runFor(1_000);
  }
  await expect.poll(() => timerSeconds(timer)).toBeLessThanOrEqual(start - 4);

  expect(await collectLiveTexts(page), 'a live region changed while the timer counted down').toEqual(before);
  const log = await readLiveLog(page);
  expect(log.workout).toHaveLength(1);
  expect(log.finished).toHaveLength(1);
});

// --- 3.7 and 3.8 ----------------------------------------------------------------------

const finishedText = (): string => {
  const slot = slots[firstSecondsIndex];
  if (slot === undefined) throw new Error('The Routine has no seconds Set.');
  return format('workout.announce.setFinished', {
    exercise: entryName(slot.entryId),
    number: String(slot.setNumber),
    count: String(slot.setCount),
  });
};

/** Counts down to just before the target, then crosses it with the log running. */
async function reachTarget(page: Page, seconds: number): Promise<LiveLog> {
  // The installed clock also flows in real time, so a slow machine can cross the target early.
  // Pause it first, then count down from what the timer shows. The pause lies 5 s ahead, because
  // the clock keeps flowing between reading the page time and pausing, and pauseAt cannot go back.
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 5_000);
  const remaining = await timerSeconds(page.getByRole('timer'));
  expect(remaining, `only ${remaining} s of ${seconds} s left before the target`).toBeGreaterThan(1);
  await page.clock.runFor((remaining - 1) * 1_000);
  await expect(page.getByRole('timer')).not.toHaveText('0:00');
  await startLiveLog(page);
  await page.clock.runFor(2_000);
  await expect(page.getByRole('timer')).toHaveText('0:00');
  await expect(finishedRegion(page)).toHaveText(finishedText(), { timeout: 1_000 });
  return readLiveLog(page);
}

test('reaching the target changes the Set_Finished_Region once and nothing more until confirm', async ({ page }) => {
  const seconds = await openAtSecondsSet(page);
  const log = await reachTarget(page, seconds);
  expect(log.finished, 'Set_Finished_Region texts').toEqual(['', finishedText()]);
  expect(log.workout, 'Workout_Live_Region texts').toHaveLength(1);

  const live = await collectLiveTexts(page);
  for (let step = 0; step < 4; step += 1) await page.clock.runFor(1_000);
  expect(await collectLiveTexts(page), 'a live region changed after the target').toEqual(live);
  const later = await readLiveLog(page);
  expect(later.finished).toEqual(['', finishedText()]);
  expect(later.workout).toHaveLength(1);

  await confirmCurrentSet(page);
  await expect(finishedRegion(page)).toHaveText('');
});

async function expectNotAnnouncedAgain(page: Page, pause: () => Promise<void>, resume: () => Promise<void>): Promise<void> {
  await expect(finishedRegion(page)).toHaveText(finishedText());
  await pause();
  await expect(page.getByRole('region', { name: en['workout.paused.heading'] })).toBeVisible();
  await startLiveLog(page);
  await resume();
  await expect(panelHeading(page)).toHaveText(entryName(slots[firstSecondsIndex]?.entryId ?? ''), { timeout: 1_000 });
  await page.clock.runFor(2_000);
  const log = await readLiveLog(page);
  expect(log.finished, 'the finished text came back after the resume').toEqual(['']);
  await expect(finishedRegion(page)).toHaveText('');
  expect(log.workout.length - 1, `Workout_Live_Region texts: ${JSON.stringify(log.workout)}`).toBe(1);
  expect(log.workout[log.workout.length - 1]).toContain(
    format('workout.announce.resumed', { next: '' }).trim(),
  );
}

test('the finished text is not announced again after a pause and resume', async ({ page }) => {
  const seconds = await openAtSecondsSet(page);
  await reachTarget(page, seconds);
  await expectNotAnnouncedAgain(
    page,
    () => pauseWorkout(page),
    () => resumeWorkout(page),
  );
});

test('the finished text is not announced again after an Auto_Pause and resume', async ({ page }) => {
  const seconds = await openAtSecondsSet(page);
  await reachTarget(page, seconds);
  await expectNotAnnouncedAgain(
    page,
    () => simulatePageHidden(page, true),
    async () => {
      await simulatePageHidden(page, false);
      await resumeWorkout(page);
    },
  );
});

// --- 3.9 ------------------------------------------------------------------------------

test('every Rest_Panel names the next Exercise, Set and target', async ({ page }) => {
  await openStarted(page);
  let sameExercise = 0;
  let otherExercise = 0;

  for (const [index, slot] of slots.entries()) {
    await expect(panelHeading(page)).toHaveText(entryName(slot.entryId));
    if (slot.target.seconds !== undefined) {
      await page.clock.fastForward(slot.target.seconds * 1_000 + 1_000);
      await expect(page.getByRole('button', { name: en['workout.confirm'] })).toBeEnabled();
    }
    await confirmCurrentSet(page);

    const next = slots[index + 1];
    if (next === undefined) break;
    if (slot.restSeconds <= 0) continue;
    await expect(panelHeading(page)).toHaveText(en['workout.rest.heading']);
    const expected = format('workout.rest.next', {
      exercise: entryName(next.entryId),
      number: String(next.setNumber),
      count: String(next.setCount),
      target:
        next.target.reps !== undefined
          ? format('routine.target.reps', { reps: String(next.target.reps) })
          : format('routine.target.seconds', { seconds: String(next.target.seconds) }),
    });
    await expect(page.locator('section[aria-labelledby="rest-heading"]').getByText(expected, { exact: true })).toBeVisible();
    if (next.entryId === slot.entryId) sameExercise += 1;
    else otherExercise += 1;
    await page.clock.fastForward(slot.restSeconds * 1_000 + 1_000);
  }

  expect(sameExercise, 'no Rest before a Set of the same Exercise').toBeGreaterThan(0);
  expect(otherExercise, 'no Rest before a Set of another Exercise').toBeGreaterThan(0);
});
