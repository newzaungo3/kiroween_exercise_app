/**
 * State is never shown by colour alone (Requirements 7.1 to 7.9): pressed and
 * disabled looks differ by more than colour, Crypt rows carry a state word,
 * the Price and the Shortfall, the rep field says it is invalid in words and
 * ARIA, and the Workout outcome and skipped Sets are written out.
 */
import { expect, test, type Locator } from '@playwright/test';

import { locales } from '@/ui/strings';

import { auditStates, showAuditState, type AuditState } from './support/audit-states';
import { collectControlLook, collectDisabledLooks } from './support/collect';
import { disabledLookDiffers, pressedLookDiffers } from './support/measure';

const en = locales.en;
const states = auditStates();

function stateById(id: string): AuditState {
  const found = states.find((state) => state.id === id);
  if (found === undefined) throw new Error(`No Audit_State "${id}".`);
  return found;
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Regular expression for a Strings_Module template with `{count}`-style holes as `\d+`. */
function templateRegExp(template: string): RegExp {
  const parts = template.split(/\{[a-z]+\}/i).map(escapeRegExp);
  return new RegExp(`^${parts.join('(\\d+)')}$`);
}

const pressedOf = (button: Locator): Promise<string | null> => button.getAttribute('aria-pressed');

/**
 * Flips `target` and returns the click that flips it back. A button that flips
 * itself is clicked. A button that stays pressed on click (a Playback_Speed or
 * an equipped Coach color) is flipped by pressing another button of its group,
 * which takes the pressed state away from it; clicking `target` undoes that.
 */
async function flip(target: Locator): Promise<() => Promise<void>> {
  const before = await pressedOf(target);
  const group = target.locator('xpath=ancestor::*[self::section or self::ul or @role="group"][1]');
  const members = group.locator('button[aria-pressed]');
  const count = await members.count();
  const pressedBefore: (string | null)[] = [];
  for (let i = 0; i < count; i += 1) pressedBefore.push(await pressedOf(members.nth(i)));

  /** Clicks the target back; in a one-of group, presses the member that was pressed before. */
  const undo = async (): Promise<void> => {
    await target.click();
    if ((await pressedOf(target)) === before) return;
    for (let i = 0; i < count; i += 1) {
      const member = members.nth(i);
      if (pressedBefore[i] === 'true' && (await pressedOf(member)) !== 'true') await member.click();
    }
  };

  await target.click();
  if ((await pressedOf(target)) !== before) return undo;

  for (let i = 0; i < count; i += 1) {
    const other = members.nth(i);
    if ((await other.isDisabled()) || (await pressedOf(other)) === 'true') continue;
    await other.click();
    if ((await pressedOf(target)) !== before) return () => target.click();
    await other.click();
  }
  throw new Error('A button that carries aria-pressed could not be flipped.');
}

for (const state of states) {
  test(`${state.id}: a pressed button differs from a not pressed one by more than colour`, async ({ page }) => {
    test.setTimeout(240_000);
    await showAuditState(page, state);
    if ((await page.locator('dialog[open]').count()) > 0) return; // dialogs hold no aria-pressed button

    const buttons = page.locator('button[aria-pressed]:visible');
    const count = await buttons.count();
    for (let i = 0; i < count; i += 1) {
      const button = buttons.nth(i);
      if (await button.isDisabled()) continue;
      const name = (await button.textContent())?.trim() ?? `button ${i}`;
      const lookBefore = await collectControlLook(button);
      const pressedBefore = await pressedOf(button);
      const undo = await flip(button);
      const lookAfter = await collectControlLook(button);
      expect(
        pressedLookDiffers(lookBefore, lookAfter),
        `${state.id}: "${name}" looks the same pressed and not pressed apart from colour (before ${JSON.stringify(lookBefore)}, after ${JSON.stringify(lookAfter)})`,
      ).toBe(true);
      await undo();
      await expect(button).toHaveAttribute('aria-pressed', pressedBefore ?? 'false');
    }
  });

  test(`${state.id}: a disabled control differs from the enabled one by more than colour`, async ({ page }) => {
    test.setTimeout(240_000);
    await showAuditState(page, state);
    const looks = await collectDisabledLooks(page);
    const same = looks
      .filter((look) => !disabledLookDiffers(look.enabled, look.disabled))
      .map((look) => `"${look.name}" (enabled ${JSON.stringify(look.enabled)}, disabled ${JSON.stringify(look.disabled)})`);
    expect(same, `${state.id}: disabled controls that look like enabled ones apart from colour:\n${same.join('\n')}`).toEqual([]);
  });
}

test('the Crypt shows each option with one state word, the Price on locked rows and the Shortfall', async ({ page }) => {
  test.setTimeout(240_000);
  await showAuditState(page, stateById('crypt locked-and-equipped'));

  const balanceText = (await page.getByText(templateRegExp(en['crypt.balance'])).first().textContent()) ?? '';
  const balance = Number(/(\d+)/.exec(balanceText)?.[1]);
  expect(Number.isNaN(balance)).toBe(false);

  const words = [en['crypt.option.locked'], en['crypt.option.unlocked'], en['crypt.option.equipped'], en['crypt.option.previewed']];

  let rows = 0;
  let lockedRows = 0;
  for (const heading of [en['crypt.colors.heading'], en['crypt.accessories.heading']]) {
    const items = page.getByRole('region', { name: heading }).getByRole('listitem');
    const count = await items.count();
    for (let i = 0; i < count; i += 1) {
      const row = items.nth(i);
      rows += 1;
      const rowText = ((await row.textContent()) ?? '').replace(/\s+/g, ' ').trim();
      let found = 0;
      for (const word of words) found += await row.getByText(word, { exact: true }).count();
      expect(found, `Crypt row "${rowText}" must show exactly one state word`).toBe(1);

      const unlock = row.getByRole('button', { name: /^Unlock / });
      if ((await unlock.count()) === 0) continue;
      lockedRows += 1;
      const unlockLabel = (await unlock.getAttribute('aria-label')) ?? (await unlock.textContent()) ?? '';
      const price = Number(/(\d+) Candy\s*$/.exec(unlockLabel.trim())?.[1]);
      expect(Number.isNaN(price), `no Price in "${unlockLabel}"`).toBe(false);
      await expect(row.getByText(en['crypt.option.price'].replace('{price}', String(price)), { exact: true })).toHaveCount(1);
      if (await unlock.isDisabled()) {
        const shortBy = price - balance;
        expect(shortBy).toBeGreaterThanOrEqual(1);
        await expect(
          row.getByText(en['crypt.needMore'].replace('{count}', String(shortBy)), { exact: true }),
          `row "${rowText}" must show a Shortfall of ${shortBy}`,
        ).toHaveCount(1);
      }
    }
  }
  expect(rows).toBeGreaterThan(0);
  expect(lockedRows).toBeGreaterThan(0);
});

test('an invalid rep field says so in words and ARIA, and a whole number clears it', async ({ page }) => {
  test.setTimeout(240_000);
  await showAuditState(page, stateById('workout rep-set'));

  const field = page.getByRole('spinbutton', { name: en['workout.reps.label'] });
  const invalidText = page.getByText(en['workout.reps.invalid'], { exact: true });

  for (const value of ['-1', '201', '3.5']) {
    await field.fill(value);
    await expect(invalidText, `"${value}" must show the invalid text`).toBeVisible();
    await expect(field, `"${value}" must set aria-invalid`).toHaveAttribute('aria-invalid', 'true');
    await expect(field, `"${value}" must describe the field`).toHaveAccessibleDescription(en['workout.reps.invalid']);
  }

  await field.fill('10');
  await expect(invalidText).toHaveCount(0);
  await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription('');
});

const summaryCases = [
  { id: 'workout summary-completed', outcome: en['summary.outcome.completed'], skipped: (n: number) => n === 0 },
  { id: 'workout summary-partial', outcome: en['summary.outcome.partial'], skipped: (n: number) => n >= 1 },
];

for (const item of summaryCases) {
  test(`${item.id}: the Summary_Panel names the Workout outcome and the skipped Sets in words`, async ({ page }) => {
    test.setTimeout(240_000);
    await showAuditState(page, stateById(item.id));
    const outcomeLine = en['summary.outcome'].replace('{outcome}', item.outcome);
    await expect(page.getByText(outcomeLine, { exact: true }), `${item.id} outcome`).toBeVisible();

    const badges = page.locator('[data-outcome-badge], [class*="badge" i]');
    for (let i = 0; i < (await badges.count()); i += 1) {
      await expect(badges.nth(i)).toHaveText(new RegExp(escapeRegExp(item.outcome), 'i'));
    }

    const skippedLine = page.getByText(templateRegExp(en['summary.setsSkipped']));
    await expect(skippedLine, `${item.id} skipped line`).toBeVisible();
    const skipped = Number(/(\d+)/.exec((await skippedLine.textContent()) ?? '')?.[1]);
    expect(item.skipped(skipped), `${item.id}: skipped count ${skipped}`).toBe(true);
  });
}

test('every History_Entry names its Workout outcome in words', async ({ page }) => {
  test.setTimeout(240_000);
  await showAuditState(page, stateById('history entries'));
  const entries = page.getByRole('list', { name: en['history.list.label'] }).getByRole('listitem');
  // Newest first: the partial Workout was finished after the completed one.
  await expect(entries).toHaveCount(2);
  await expect(entries.nth(0)).toContainText(en['summary.outcome'].replace('{outcome}', en['summary.outcome.partial']));
  await expect(entries.nth(1)).toContainText(en['summary.outcome'].replace('{outcome}', en['summary.outcome.completed']));
});
