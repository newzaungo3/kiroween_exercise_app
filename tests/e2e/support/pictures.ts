/**
 * Picture helpers for the Viewer's E2E tests: they compare what the 3D scene
 * draws, byte for byte, without looking at the app's internals.
 */
import type { Page } from '@playwright/test';

/**
 * The Viewer_Area's corner radius in CSS px (`border-radius: 0.5rem` at the
 * default text size). The area clips the canvas with these rounded corners.
 */
const cornerInsetPx = 8;

/**
 * A screenshot of only the pixels the 3D scene draws: the canvas inside the
 * Viewer_Area, cropped inward past the area's rounded corners.
 *
 * The area clips the canvas with anti-aliased rounded corners. The compositor
 * may re-raster those edge pixels by one colour level when a nearby button
 * repaints (seen when a Playback_Speed button's width changed), which made
 * equal scenes look different. Cropping past the corners keeps the comparison
 * byte for byte, but only over the scene.
 */
export async function canvasPicture(page: Page): Promise<Buffer> {
  // The canvas inside the Viewer_Area, which reports its phase in `data-viewer-phase`.
  const canvas = page.locator('[data-viewer-phase]').locator('canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (box === null) throw new Error('the 3D canvas has no box');
  const left = Math.ceil(box.x + cornerInsetPx);
  const top = Math.ceil(box.y + cornerInsetPx);
  const clip = {
    x: left,
    y: top,
    width: Math.floor(box.x + box.width - cornerInsetPx) - left,
    height: Math.floor(box.y + box.height - cornerInsetPx) - top,
  };
  return page.screenshot({ clip });
}

/**
 * Takes canvas pictures until two in a row are equal, and returns that
 * picture: the 3D scene after the camera and the Demo_Clip have stopped.
 */
export async function settledPicture(page: Page): Promise<Buffer> {
  let previous = await canvasPicture(page);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    await page.waitForTimeout(250);
    const next = await canvasPicture(page);
    if (next.equals(previous)) return next;
    previous = next;
  }
  throw new Error('the 3D scene kept changing for 7.5 s although the Coach is paused');
}
