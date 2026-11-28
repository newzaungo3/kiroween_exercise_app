import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { missingChecklistParts } from './support/checklist';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const checklist = readFileSync(path.join(repoRoot, 'docs', 'accessibility-check.md'), 'utf8');
const readme = readFileSync(path.join(repoRoot, 'readme.md'), 'utf8');

const withoutLine = (text: string, fragment: string): string =>
  text
    .split('\n')
    .filter((line) => !line.includes(fragment))
    .join('\n');

describe('the Accessibility_Checklist', () => {
  it('the Accessibility_Checklist lists the Main_Flow, the by-eye checks and a results section', () => {
    expect(missingChecklistParts(checklist)).toEqual([]);
  });

  it('the Accessibility_Checklist passes with no recorded runs', () => {
    const rows = checklist.split('\n').filter((line) => /^\|\s*\d{4}-\d{2}-\d{2}/.test(line));
    expect(rows).toEqual([]);
    expect(missingChecklistParts(checklist)).toEqual([]);
  });

  it('a checklist missing a Main_Flow step names that step', () => {
    const fixture = withoutLine(checklist, 'Start a Workout.');
    expect(missingChecklistParts(fixture)).toEqual(['Main_Flow step 3']);
  });

  it('a checklist missing a by-eye check names that check', () => {
    const fixture = withoutLine(checklist, 'the Coach starts paused');
    expect(missingChecklistParts(fixture)).toEqual(['by-eye check: the Coach starts paused']);
  });

  it('a checklist missing the results section names it', () => {
    const fixture = checklist.replace(/^## Results\s*$/m, '## Outcomes');
    expect(missingChecklistParts(fixture)).toEqual(['results section']);
  });

  it('the readme links to the Accessibility_Checklist', () => {
    expect(readme).toContain('](docs/accessibility-check.md)');
  });
});
