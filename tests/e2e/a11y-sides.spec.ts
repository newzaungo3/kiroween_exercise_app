/**
 * Left and right on the Exercise_Detail_Screen (Requirements 8.4-8.7).
 *
 * Every Exercise_Entry whose Instruction_Steps, Cues or Safety_Notes contain
 * a Side_Word shows the Side_Note exactly once, directly before the first
 * Instruction_Step, in the prerendered HTML. Entries without a Side_Word
 * show none. Gravestone Lean keeps the Side_Note visible in every Viewer
 * state, and its side Still_Image and Side Camera_Preset name the Coach's
 * left side.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';

import { entries, type ExerciseEntry } from '@/catalog';
import { exercisePath } from '@/ui/exercises/labels';
import { format, locales, t } from '@/ui/strings';

import { disableWebGL, waitForCoach } from './support/webgl';

const en = locales.en;

/** Whole-word left or right in any letter case, written independently of the app. */
const sideWord = /(?<![\p{L}\p{N}_])(?:left|right)(?![\p{L}\p{N}_])/iu;

function hasSideWord(entry: ExerciseEntry): boolean {
  return [...entry.stepIds, ...entry.cueIds, ...entry.safetyNoteIds].some((id) => sideWord.test(t(id)));
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function decodeEntities(html: string): string {
  return html
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** The page markup without scripts (which hold the framework payload) and comments, entities decoded. */
function markupOf(html: string): string {
  return decodeEntities(html.replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, ''));
}

const gravestoneLean: ExerciseEntry = (() => {
  const found = entries.find((entry) => t(entry.nameId) === 'Gravestone Lean');
  if (found === undefined) throw new Error('The Catalog has no Gravestone Lean entry.');
  return found;
})();

const detailPath = exercisePath(gravestoneLean);
const sideNote = en['exercise.sideNote'];
const exerciseTitle = t(gravestoneLean.nameId);

function viewerArea(page: Page): Locator {
  return page.locator('[data-viewer-phase]');
}

function viewerRegion(page: Page): Locator {
  return page.getByRole('region', { name: en['viewer.region.label'], exact: true });
}

function noteLocator(page: Page): Locator {
  return page.getByText(sideNote, { exact: true });
}

async function expectNoteVisibleOnce(page: Page, state: string): Promise<void> {
  await expect(noteLocator(page), `the Side_Note while ${state}`).toHaveCount(1);
  await expect(noteLocator(page), `the Side_Note while ${state}`).toBeVisible();
}

test.describe.configure({ timeout: 120_000 });

test.describe('Left and right', () => {
  test('the Side_Note is in the prerendered HTML once, before the first Instruction_Step, only for entries with a Side_Word', async ({
    request,
  }) => {
    expect(entries.some(hasSideWord), 'at least one Exercise_Entry has a Side_Word').toBe(true);
    for (const entry of entries) {
      const response = await request.get(exercisePath(entry));
      expect(response.status(), exercisePath(entry)).toBe(200);
      const markup = markupOf(await response.text());
      const occurrences = markup.split(sideNote).length - 1;
      const name = t(entry.nameId);
      if (hasSideWord(entry)) {
        expect(occurrences, `${name}: the Side_Note appears exactly once`).toBe(1);
        const first = t(entry.stepIds[0] as (typeof entry.stepIds)[number]);
        const directlyBefore = new RegExp(
          `${escapeRegExp(sideNote)}</p>\\s*<ol\\b[^>]*>\\s*<li\\b[^>]*>${escapeRegExp(first)}</li>`,
        );
        expect(markup, `${name}: the Side_Note sits directly before the first Instruction_Step`).toMatch(
          directlyBefore,
        );
      } else {
        expect(occurrences, `${name}: no Side_Note without a Side_Word`).toBe(0);
      }
    }
  });

  test('Gravestone Lean keeps the Side_Note visible while loading', async ({ page }) => {
    await page.route(`**${gravestoneLean.coach.asset}`, () => {
      // Never answered: the Viewer stays in the Loading_State.
    });
    await page.goto(detailPath);
    await expect(viewerArea(page)).toHaveAttribute('data-viewer-phase', 'loading');
    await expectNoteVisibleOnce(page, 'loading');
  });

  test('Gravestone Lean keeps the Side_Note visible when ready, playing and paused', async ({ page }) => {
    await page.goto(detailPath);
    await waitForCoach(page, { exercise: gravestoneLean });
    await expectNoteVisibleOnce(page, 'ready');

    const pause = viewerRegion(page).getByRole('button', { name: en['viewer.pause'], exact: true });
    const play = viewerRegion(page).getByRole('button', { name: en['viewer.play'], exact: true });
    // Ready with reduced motion off starts playing.
    await expect(pause).toBeVisible();
    await expectNoteVisibleOnce(page, 'playing');

    await pause.click();
    await expect(play).toBeVisible();
    await expectNoteVisibleOnce(page, 'paused');
  });

  test('Gravestone Lean keeps the Side_Note visible in the Still_Fallback', async ({ page }) => {
    await disableWebGL(page);
    await page.goto(detailPath);
    await expect(viewerArea(page)).toHaveAttribute('data-viewer-phase', 'fallback', { timeout: 30_000 });
    await expectNoteVisibleOnce(page, 'in the Still_Fallback');
  });

  test("the side Still_Image alt text names the Coach's left side", async ({ page }) => {
    await disableWebGL(page);
    await page.goto(detailPath);
    await expect(viewerArea(page)).toHaveAttribute('data-viewer-phase', 'fallback', { timeout: 30_000 });
    const alt = format('viewer.still.side.alt', { exercise: exerciseTitle });
    expect(alt.toLowerCase()).toContain('left side');
    const figure = viewerArea(page).getByRole('figure', { name: en['viewer.view.side'], exact: true });
    const image = figure.locator('img');
    await expect(image).toHaveAttribute('alt', alt);
    await expect(image).toHaveAttribute('alt', /Coach's left side/);
  });

  test("the Side Camera_Preset name contains \"Side\" and names the Coach's left side", async ({ page }) => {
    await page.route(`**${gravestoneLean.coach.asset}`, () => {
      // Never answered: the Camera_Controls are shown, disabled, while loading.
    });
    await page.goto(detailPath);
    await expect(viewerArea(page)).toHaveAttribute('data-viewer-phase', 'loading');
    const name = en['viewer.view.side.name'];
    expect(name).toContain('Side');
    expect(name.toLowerCase()).toContain('left side');
    await expect(viewerRegion(page).getByRole('button', { name, exact: true })).toHaveCount(1);
  });
});
