/**
 * Contrast over every Audit_State (Requirements 6.1 to 6.4, 6.6 to 6.8):
 * text (placeholders, disabled and pressed controls included) meets 4.5:1 or
 * 3:1 for large text; every button and text field has a border or fill with
 * 3:1 against its parent's Effective_Background; every Interactive_Element
 * focused by Tab then focus() shows an outline of at least 2 CSS px with 3:1.
 *
 * Viewports: the Phone_Viewport (360 × 640) in the phone project, the
 * Laptop_Viewport (1440 × 900) in the laptop project.
 */
import { expect, test } from '@playwright/test';

import { auditStates, showAuditState } from './support/audit-states';
import {
  collectFocusRing,
  collectPlaceholders,
  collectSurfaces,
  collectTexts,
  markFocusable,
} from './support/collect';
import {
  blendOver,
  contrastFailures,
  contrastRatio,
  effectiveBackground,
  parseCssColor,
  type Rgb,
} from './support/measure';

interface Viewport {
  readonly label: string;
  readonly width: number;
  readonly height: number;
}

const phone: Viewport = { label: 'Phone_Viewport', width: 360, height: 640 };
const laptop: Viewport = { label: 'Laptop_Viewport', width: 1440, height: 900 };

const round = (n: number): number => Math.round(n * 100) / 100;

/** Ratio of an own colour (possibly translucent) over a background; null when unreadable. */
function ratioOver(color: string, bg: Rgb): number | null {
  const fg = parseCssColor(color);
  if (fg === null) return null;
  return contrastRatio(blendOver(fg, bg), bg);
}

for (const state of auditStates()) {
  for (const viewport of [phone, laptop]) {
    const where = `${state.id}, ${viewport.label} ${viewport.width}×${viewport.height}`;

    test(`${state.id}: every text has the contrast its size requires in the ${viewport.label}`, async ({ page }, testInfo) => {
      test.skip(
        (testInfo.project.name === 'phone') !== (viewport === phone),
        'This viewport belongs to the other project.',
      );
      test.setTimeout(240_000);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await showAuditState(page, state);

      const samples = [...(await collectTexts(page)), ...(await collectPlaceholders(page))];
      const failures = contrastFailures(samples).map((f) =>
        f.ratio === null
          ? `"${f.text}" has no Effective_Background (needs ${f.required}:1)`
          : `"${f.text}" has ${round(f.ratio)}:1 (needs ${f.required}:1)`,
      );
      expect(failures, `${where}: texts below their required contrast:\n${failures.join('\n')}`).toEqual([]);
    });

    test(`${state.id}: every button and text field has a border or fill with 3:1 in the ${viewport.label}`, async ({ page }, testInfo) => {
      test.skip(
        (testInfo.project.name === 'phone') !== (viewport === phone),
        'This viewport belongs to the other project.',
      );
      test.setTimeout(240_000);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await showAuditState(page, state);

      const failures: string[] = [];
      for (const s of await collectSurfaces(page)) {
        const bg = effectiveBackground(s.parentBackgrounds);
        if (bg === null) {
          failures.push(`"${s.name}" (${s.kind}) has no Effective_Background on its parent`);
          continue;
        }
        const borderRatio =
          s.borderWidthPx > 0 && s.borderStyle !== 'none' && s.borderStyle !== 'hidden'
            ? ratioOver(s.borderColor, bg)
            : null;
        const fillImage = s.fillImage.trim().toLowerCase();
        const fillRatio = fillImage === '' || fillImage === 'none' ? ratioOver(s.fill, bg) : null;
        const best = Math.max(borderRatio ?? 0, fillRatio ?? 0);
        if (best < 3) {
          failures.push(
            `"${s.name}" (${s.kind}) border ${borderRatio === null ? 'none' : `${round(borderRatio)}:1`}, fill ${fillRatio === null ? 'none' : `${round(fillRatio)}:1`} (needs 3:1)`,
          );
        }
      }
      expect(failures, `${where}: controls without a 3:1 border or fill:\n${failures.join('\n')}`).toEqual([]);
    });

    test(`${state.id}: every focused control shows an outline of 2 CSS px with 3:1 in the ${viewport.label}`, async ({ page }, testInfo) => {
      test.skip(
        (testInfo.project.name === 'phone') !== (viewport === phone),
        'This viewport belongs to the other project.',
      );
      test.setTimeout(240_000);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await showAuditState(page, state);

      const names = await markFocusable(page);
      const failures: string[] = [];
      for (let i = 0; i < names.length; i += 1) {
        const name = names[i] as string;
        const locator = page.locator(`[data-a11y-index="${i}"]`);
        // Tab first so the browser is in keyboard modality, then focus the element itself.
        await page.keyboard.press('Tab');
        await locator.focus();
        const ring = await collectFocusRing(locator);
        const bg = effectiveBackground(ring.parentBackgrounds);
        if (ring.style === 'none' || ring.style === 'hidden' || ring.widthPx < 2) {
          failures.push(`"${name}" outline is ${ring.style} ${round(ring.widthPx)} CSS px (needs 2 CSS px)`);
          continue;
        }
        if (bg === null) {
          failures.push(`"${name}" outline has no Effective_Background on its parent`);
          continue;
        }
        const ratio = ratioOver(ring.color, bg);
        if (ratio === null || ratio < 3) {
          failures.push(
            `"${name}" outline colour ${ring.color} has ${ratio === null ? 'an unreadable ratio' : `${round(ratio)}:1`} (needs 3:1)`,
          );
        }
      }
      expect(failures, `${where}: focus outlines that fail:\n${failures.join('\n')}`).toEqual([]);
    });
  }
}
