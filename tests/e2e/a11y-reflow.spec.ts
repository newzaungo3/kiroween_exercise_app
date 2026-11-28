/**
 * Reflow at the Large_Text_Setting over every Audit_State (Requirements 4.1 to
 * 4.6 and 4.8): no sideways scrolling, no cut-off text, no overlapping
 * controls or text, every control reachable, a Viewer_Area (or Still_Fallback)
 * of at least 200 CSS px, and every font size that doubles with the root size.
 *
 * Viewports: the Narrow_Viewport (320 × 640) and the Phone_Viewport (360 × 640)
 * in the phone project, the Laptop_Viewport (1440 × 900) in the laptop project.
 */
import { expect, test, type Page } from '@playwright/test';

import { auditStates, showAuditState, type AuditState } from './support/audit-states';
import { collectClips, collectControls, collectTexts } from './support/collect';
import { clipFailures, fontScaleFailures, overlapsBeyond, type Box } from './support/measure';

interface Viewport {
  readonly label: string;
  readonly width: number;
  readonly height: number;
}

const narrow: Viewport = { label: 'Narrow_Viewport', width: 320, height: 640 };
const phone: Viewport = { label: 'Phone_Viewport', width: 360, height: 640 };
const laptop: Viewport = { label: 'Laptop_Viewport', width: 1440, height: 900 };

const viewerAreaMinHeightPx = 200;

/** The Audit_States whose Viewer_Area or Still_Fallback must stay at least 200 CSS px high. */
const viewerAreaStates = (state: AuditState): boolean =>
  /^screen \/(exercises|stretches)\/[^/]+$/.test(state.id) ||
  state.id === 'workout rep-set' ||
  state.id === 'workout seconds-set-counting' ||
  state.id === 'workout seconds-set-finished' ||
  state.id === 'still exercise-detail';

/**
 * Key of one text sample for the font-size comparison. A running timer
 * changes its m:ss text between the two samples, so the time is replaced by
 * a fixed mark; the text element is still compared at the same position.
 */
function sampleKey(index: number, text: string): string {
  return `${index}:${text.replace(/\b\d+:\d{2}\b/g, 'm:ss')}`;
}

async function applyLargeText(page: Page): Promise<void> {
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
}

/** Boxes of the visible text outside every control, from the text nodes' own rectangles. */
async function collectTextBoxes(page: Page): Promise<{ text: string; box: Box }[]> {
  return page.evaluate(() => {
    const interactive =
      'a[href], button, input, select, textarea, summary, [role=button], [role=link], [tabindex]:not([tabindex="-1"])';
    const root = document.querySelector('dialog[open]') ?? document.body;
    const found: { text: string; box: Box }[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      const parent = node.parentElement;
      if (text === '' || parent === null) continue;
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(parent.tagName)) continue;
      if (parent.closest('[aria-hidden="true"], [inert], [data-viewer-stage]') !== null) continue;
      if (parent.closest(interactive) !== null) continue;
      if (getComputedStyle(parent).visibility === 'hidden') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      found.push({ text, box: { x: r.x, y: r.y, width: r.width, height: r.height } });
    }
    return found;
  });
}

/** Scrolls each control into view and reports the ones not topmost at their centre. */
async function unreachableControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const selector =
      'a[href], button, input, select, textarea, summary, [role=button], [role=link], [tabindex]:not([tabindex="-1"])';
    const dialog = document.querySelector('dialog[open]');
    const root = dialog ?? document.body;
    const problems: string[] = [];
    const controls = Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((el) => {
      if (el.closest('[aria-hidden="true"], [inert], [data-viewer-stage]') !== null) return false;
      const r = el.getBoundingClientRect();
      return el.getClientRects().length > 0 && r.width > 1 && r.height > 1;
    });
    for (const el of controls) {
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const r = el.getBoundingClientRect();
      const cx = r.x + r.width / 2;
      const cy = r.y + r.height / 2;
      const name = (el.getAttribute('aria-label') ?? el.textContent ?? el.tagName).replace(/\s+/g, ' ').trim();
      if (cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight) {
        problems.push(`"${name}" cannot be scrolled to the viewport (centre ${Math.round(cx)}, ${Math.round(cy)})`);
        continue;
      }
      const top = document.elementFromPoint(cx, cy);
      if (top === null || !(top === el || el.contains(top))) {
        problems.push(`"${name}" is covered at its centre by <${top?.tagName.toLowerCase() ?? 'nothing'}>`);
      }
    }
    return problems;
  });
}

async function viewerAreaBox(page: Page): Promise<(Box & { viewportWidth: number }) | null> {
  return page.evaluate(() => {
    const area = document.querySelector<HTMLElement>('[data-viewer-phase]');
    if (area === null) return null;
    area.scrollIntoView({ block: 'center' });
    const r = area.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height, viewportWidth: document.documentElement.clientWidth };
  });
}

function viewportsFor(projectName: string): Viewport[] {
  return projectName === 'phone' ? [narrow, phone] : [laptop];
}

for (const state of auditStates()) {
  for (const viewport of [narrow, phone, laptop]) {
    test(`${state.id} reflows at the Large_Text_Setting in the ${viewport.label}`, async ({ page }, testInfo) => {
      test.skip(!viewportsFor(testInfo.project.name).includes(viewport), 'This viewport belongs to the other project.');
      test.setTimeout(240_000);
      const where = `${state.id}, ${viewport.label} ${viewport.width}×${viewport.height}, Large_Text_Setting`;

      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await showAuditState(page, state);
      const baseSizes = (await collectTexts(page)).map((sample, index) => ({
        key: sampleKey(index, sample.text),
        px: sample.fontSizePx,
      }));

      await applyLargeText(page);

      // Requirement 4.1: no sideways scrolling.
      const widths = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(widths.scrollWidth, `${where}: the page scrolls sideways`).toBeLessThanOrEqual(widths.clientWidth);

      // Requirement 4.2: no cut-off text.
      const clipped = clipFailures(await collectClips(page));
      expect(clipped, `${where}: cut-off text: ${clipped.join(' | ')}`).toEqual([]);

      // Requirement 4.3: no overlapping controls or text.
      const controls = await collectControls(page);
      const overlaps: string[] = [];
      for (let i = 0; i < controls.length; i += 1) {
        const first = controls[i];
        if (first === undefined) continue;
        for (let j = i + 1; j < controls.length; j += 1) {
          const second = controls[j];
          if (second !== undefined && overlapsBeyond(first.box, second.box)) {
            overlaps.push(`control "${first.name}" overlaps control "${second.name}"`);
          }
        }
      }
      const textBoxes = await collectTextBoxes(page);
      for (const control of controls) {
        for (const text of textBoxes) {
          if (overlapsBeyond(control.box, text.box)) {
            overlaps.push(`control "${control.name}" overlaps text "${text.text}"`);
          }
        }
      }
      expect(overlaps, `${where}:\n${overlaps.join('\n')}`).toEqual([]);

      // Requirement 4.4: every control can be reached by scrolling.
      const unreachable = await unreachableControls(page);
      expect(unreachable, `${where}:\n${unreachable.join('\n')}`).toEqual([]);

      // Requirement 4.5: the Viewer_Area or Still_Fallback keeps at least 200 CSS px.
      if (viewerAreaStates(state)) {
        const area = await viewerAreaBox(page);
        expect(area, `${where}: no Viewer_Area on the page`).not.toBeNull();
        if (area !== null) {
          expect(area.height, `${where}: the Viewer_Area is ${area.height} CSS px high`).toBeGreaterThanOrEqual(
            viewerAreaMinHeightPx,
          );
          expect(area.x, `${where}: the Viewer_Area starts left of the viewport`).toBeGreaterThanOrEqual(-0.5);
          expect(
            area.x + area.width,
            `${where}: the Viewer_Area ends right of the viewport`,
          ).toBeLessThanOrEqual(area.viewportWidth + 0.5);
        }
      }

      // Requirement 4.8: every font size doubles with the root size.
      const largeSizes = (await collectTexts(page)).map((sample, index) => ({
        key: sampleKey(index, sample.text),
        px: sample.fontSizePx,
      }));
      const unscaled = fontScaleFailures(
        baseSizes.map((entry) => ({ key: entry.key, px: entry.px })),
        largeSizes,
      );
      expect(unscaled, `${where}: font sizes that do not double: ${unscaled.join(' | ')}`).toEqual([]);
    });
  }
}
