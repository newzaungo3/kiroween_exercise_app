import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Requirement 9.10 (ADR 0002): the Accessibility_Scan engine runs only in the
// E2E_Suite, so no file of the Build may carry its marker strings. The
// `webServer` in playwright.config.ts builds the Site before any spec runs.
const staticDir = join(process.cwd(), '.next', 'static');
const markers = ['axe-core', 'axe.run'];

function filesUnder(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...filesUnder(path));
    else found.push(path);
  }
  return found;
}

test('the Build holds no Accessibility_Scan engine code', () => {
  const files = filesUnder(staticDir);
  // Proves the scan looked at real output, so an empty folder cannot pass.
  expect(files.length, `no files found under ${staticDir}`).toBeGreaterThan(0);

  const hits: string[] = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const marker of markers) {
      if (text.includes(marker)) hits.push(`${file} contains "${marker}"`);
    }
  }
  expect(hits, hits.join('\n')).toEqual([]);
});
