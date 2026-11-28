/**
 * Touch_Target size and spacing over every Audit_State (Requirements 5.1 to
 * 5.5): every control is at least 44 by 44 CSS px, and controls in the same
 * Set_Panel, Rest_Panel, Paused_Panel or Confirm_Dialog are at least 8 CSS px
 * apart. Checked at the default text size and at the Large_Text_Setting.
 *
 * Viewports: the Narrow_Viewport (320 × 640) and the Phone_Viewport (360 × 640)
 * in the phone project, the Laptop_Viewport (1440 × 900) in the laptop project.
 */
import { expect, test, type Page } from '@playwright/test';

import { auditStates, showAuditState } from './support/audit-states';
import { collectControls } from './support/collect';
import { spacingFailures, targetFailures } from './support/measure';

interface Viewport {
  readonly label: string;
  readonly width: number;
  readonly height: number;
}

const narrow: Viewport = { label: 'Narrow_Viewport', width: 320, height: 640 };
const phone: Viewport = { label: 'Phone_Viewport', width: 360, height: 640 };
const laptop: Viewport = { label: 'Laptop_Viewport', width: 1440, height: 900 };

async function applyLargeText(page: Page): Promise<void> {
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

function viewportsFor(projectName: string): Viewport[] {
  return projectName === 'phone' ? [narrow, phone] : [laptop];
}

const round = (n: number): number => Math.round(n * 10) / 10;

for (const state of auditStates()) {
  for (const viewport of [narrow, phone, laptop]) {
    for (const largeText of [false, true]) {
      const textSize = largeText ? 'at the Large_Text_Setting' : 'at the default text size';
      test(`${state.id}: every Touch_Target is at least 44 by 44 CSS px and Touch_Targets in one panel are 8 CSS px apart ${textSize} in the ${viewport.label}`, async ({ page }, testInfo) => {
        test.skip(!viewportsFor(testInfo.project.name).includes(viewport), 'This viewport belongs to the other project.');
        test.setTimeout(240_000);
        const where = `${state.id}, ${viewport.label} ${viewport.width}×${viewport.height}, Large_Text_Setting ${largeText ? 'on' : 'off'}`;

        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await showAuditState(page, state);
        if (largeText) await applyLargeText(page);

        const controls = await collectControls(page);

        const small = targetFailures(controls).map(
          (f) => `"${f.name}" is ${round(f.width)} by ${round(f.height)} CSS px`,
        );
        expect(small, `${where}: controls under 44 by 44 CSS px:\n${small.join('\n')}`).toEqual([]);

        const close = spacingFailures(controls).map(
          (f) => `"${f.a}" and "${f.b}" are ${round(f.distance)} CSS px apart`,
        );
        expect(close, `${where}: controls under 8 CSS px apart:\n${close.join('\n')}`).toEqual([]);
      });
    }
  }
}
