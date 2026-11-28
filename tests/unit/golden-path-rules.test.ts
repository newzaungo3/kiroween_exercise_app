// Rules of the golden-path Smoke_Test ticket. The page guard examples check
// which requests count as requests to another origin. The static rules read
// the Smoke_Test file and the new E2E helpers as TypeScript syntax trees, so
// comments, strings and code are told apart. Each scanner has a fixture it
// must flag, so a broken scanner cannot pass by finding nothing.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { isForeignRequest } from '../e2e/support/page-guard';
import { findAvoidWords } from './support/strings-checks';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

function readRepoFile(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function parse(text: string): ts.SourceFile {
  return ts.createSourceFile('scanned.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}

function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

/** The words of an identifier: `readCandyBalance` gives "read Candy Balance". */
function splitIdentifier(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_$]+/g, ' ');
}

/** Comments and identifier words under `root`, as text to check for Avoid words. */
function wordsOf(root: ts.Node, source: ts.SourceFile): string[] {
  const text = source.getFullText();
  const comments = new Map<number, string>();
  const collect = (node: ts.Node): void => {
    for (const range of ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []) {
      comments.set(range.pos, text.slice(range.pos, range.end));
    }
    for (const child of node.getChildren(source)) collect(child);
  };
  collect(root);
  const identifiers: string[] = [];
  walk(root, (node) => {
    if (ts.isIdentifier(node)) identifiers.push(splitIdentifier(node.text));
  });
  return [...comments.values(), ...identifiers];
}

/** The Avoid words found in `words`, each listed once. */
function avoidWordsIn(words: readonly string[]): string[] {
  return [...new Set(words.flatMap((word) => findAvoidWords(word)))];
}

// ---------------------------------------------------------------------------
// Smoke_Test facts
// ---------------------------------------------------------------------------

const forbiddenTestMembers = ['describe', 'only', 'skip', 'fixme', 'setTimeout', 'configure'];
const forbiddenIdentifiers = [
  'waitForTimeout',
  'setTimeout',
  'addInitScript',
  'storageState',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'describe',
  'seedProgress',
  'seedCurrent',
  'seedCheckpoint',
  'seedVersion1',
  'seedVersion2',
  'seedVersion3',
  'blockStorageWrites',
  'progressText',
];
const requiredImports = ['welcomeGiftCandy', 'candyPerSet', 'completionBonus', 'buildSetSlots'];
const requiredCalls = [
  'startWorkout',
  'completeWorkout',
  'homeBalance',
  'readProgress',
  'cryptBalance',
  'unlockButton',
  'equipToggle',
  'findOption',
  'unlockOption',
];

interface SmokeFacts {
  readonly testCalls: number;
  readonly stepCalls: number;
  readonly stepTitles: readonly string[];
  readonly testTitles: readonly string[];
  readonly gotoPaths: readonly (string | null)[];
  readonly reloadCalls: number;
  readonly clockInstallBeforeGoto: boolean;
  readonly forbiddenTestMembers: readonly string[];
  readonly forbiddenIdentifiers: readonly string[];
  readonly numericLiterals: readonly string[];
  readonly importedNames: readonly string[];
  readonly calledNames: readonly string[];
  readonly reducedMotionReduce: boolean;
  readonly avoidWords: readonly string[];
}

function firstStringArgument(call: ts.CallExpression): string | null {
  const [first] = call.arguments;
  return first !== undefined && ts.isStringLiteralLike(first) ? first.text : null;
}

function smokeFacts(text: string): SmokeFacts {
  const source = parse(text);
  const calls: ts.CallExpression[] = [];
  const members: string[] = [];
  const identifiers: string[] = [];
  const numbers: string[] = [];
  const imported: string[] = [];
  walk(source, (node) => {
    if (ts.isCallExpression(node)) calls.push(node);
    if (ts.isPropertyAccessExpression(node) && node.expression.getText(source) === 'test') {
      if (forbiddenTestMembers.includes(node.name.text)) members.push(`test.${node.name.text}`);
    }
    if (ts.isIdentifier(node) && forbiddenIdentifiers.includes(node.text)) identifiers.push(node.text);
    if (ts.isNumericLiteral(node)) numbers.push(node.text);
    if (ts.isImportSpecifier(node)) imported.push(node.name.text);
  });

  const callee = (call: ts.CallExpression): string => call.expression.getText(source);
  const gotoCalls = calls.filter((call) => callee(call) === 'page.goto');
  const installCalls = calls.filter((call) => callee(call) === 'page.clock.install');
  const firstInstall = installCalls[0];
  const firstGoto = gotoCalls[0];
  const useCall = calls.find((call) => callee(call) === 'test.use');
  const reducedMotionReduce =
    useCall !== undefined &&
    useCall.arguments.some(
      (argument) =>
        ts.isObjectLiteralExpression(argument) &&
        argument.properties.some(
          (property) =>
            ts.isPropertyAssignment(property) &&
            property.name.getText(source) === 'reducedMotion' &&
            ts.isStringLiteralLike(property.initializer) &&
            property.initializer.text === 'reduce',
        ),
    );
  const stepCalls = calls.filter((call) => callee(call) === 'test.step');
  const testCalls = calls.filter((call) => callee(call) === 'test');
  const titles = [...stepCalls, ...testCalls].map(firstStringArgument).filter((title) => title !== null);

  return {
    testCalls: testCalls.length,
    stepCalls: stepCalls.length,
    stepTitles: stepCalls.map(firstStringArgument).filter((title) => title !== null),
    testTitles: testCalls.map(firstStringArgument).filter((title) => title !== null),
    gotoPaths: gotoCalls.map(firstStringArgument),
    reloadCalls: calls.filter((call) => callee(call) === 'page.reload').length,
    clockInstallBeforeGoto:
      firstInstall !== undefined && firstGoto !== undefined && firstInstall.getStart(source) < firstGoto.getStart(source),
    forbiddenTestMembers: members,
    forbiddenIdentifiers: identifiers,
    numericLiterals: numbers,
    importedNames: imported,
    calledNames: calls.map(callee),
    reducedMotionReduce,
    avoidWords: avoidWordsIn([...wordsOf(source, source), ...titles]),
  };
}

const smokeTestPath = 'tests/e2e/golden-path.spec.ts';

/** A Smoke_Test that breaks every rule at once. */
const brokenSmokeTest = `
// The training score for the page.
import { test } from '@playwright/test';
import { seedCurrent } from './support/progress';
test.use({ reducedMotion: 'no-preference' });
test.describe('two', () => {
  test('first', async ({ page }) => {
    await page.goto('/');
    await page.clock.install();
    await page.goto('/crypt');
    await page.waitForTimeout(500);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.reload();
    await test.step('buy the hat', async () => {});
  });
  test('second', async () => {});
  test.skip('third', async () => {});
});
`;

/** A Smoke_Test that follows every rule. */
const cleanSmokeTest = `
// Walks the Golden_Path as one new visitor.
import { test } from '@playwright/test';
import { welcomeGiftCandy, candyPerSet, completionBonus } from '@/progress-store';
import { buildSetSlots } from '@/workout-engine';
test.use({ reducedMotion: 'reduce' });
test('a new visitor receives the Welcome gift', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await test.step('the home screen gives the Welcome gift', async () => {
    await startWorkout(page);
  });
  await page.reload();
});
`;

describe('the Smoke_Test file scanner', () => {
  const broken = smokeFacts(brokenSmokeTest);
  const clean = smokeFacts(cleanSmokeTest);

  it('flags a second test, a skipped test and a describe block', () => {
    expect(broken.testCalls).toBe(2);
    expect(broken.forbiddenTestMembers).toEqual(expect.arrayContaining(['test.describe', 'test.skip']));
    expect(clean.testCalls).toBe(1);
    expect(clean.forbiddenTestMembers).toEqual([]);
  });

  it('flags a second goto, a second reload and a clock installed after goto', () => {
    expect(broken.gotoPaths).toEqual(['/', '/crypt']);
    expect(broken.reloadCalls).toBe(2);
    expect(broken.clockInstallBeforeGoto).toBe(false);
    expect(clean.gotoPaths).toEqual(['/']);
    expect(clean.clockInstallBeforeGoto).toBe(true);
  });

  it('flags a fixed wait, a storage use and a seed import', () => {
    expect(broken.forbiddenIdentifiers).toEqual(
      expect.arrayContaining(['waitForTimeout', 'localStorage', 'seedCurrent', 'describe']),
    );
    expect(clean.forbiddenIdentifiers).toEqual([]);
  });

  it('flags a numeric literal', () => {
    expect(broken.numericLiterals).toEqual(['500']);
    expect(clean.numericLiterals).toEqual([]);
  });

  it('flags missing required imports and calls', () => {
    expect(broken.importedNames).not.toContain('welcomeGiftCandy');
    expect(clean.importedNames).toEqual(expect.arrayContaining(['welcomeGiftCandy', 'buildSetSlots']));
    expect(clean.calledNames).toContain('startWorkout');
    expect(broken.calledNames).not.toContain('startWorkout');
  });

  it('flags a motion option other than reduce', () => {
    expect(broken.reducedMotionReduce).toBe(false);
    expect(clean.reducedMotionReduce).toBe(true);
  });

  it('flags an Avoid word in a comment and in a step title', () => {
    expect(broken.avoidWords).toEqual(expect.arrayContaining(['training', 'score', 'buy']));
    expect(clean.avoidWords).toEqual([]);
  });

  it('counts the steps', () => {
    expect(broken.stepCalls).toBe(1);
    expect(clean.stepCalls).toBe(1);
  });
});

describe('the Smoke_Test file', () => {
  const facts = (): SmokeFacts => smokeFacts(readRepoFile(smokeTestPath));

  it('holds exactly one test and no describe, only, skip, fixme or timeout override', () => {
    expect(facts().testCalls).toBe(1);
    expect(facts().forbiddenTestMembers).toEqual([]);
  });

  it('groups the Golden_Path into six named steps', () => {
    expect(facts().stepCalls).toBe(6);
  });

  it('opens the Site once and reloads once', () => {
    expect(facts().gotoPaths).toEqual(['/']);
    expect(facts().reloadCalls).toBe(1);
  });

  it('installs the Fast_Clock before the first goto', () => {
    expect(facts().clockInstallBeforeGoto).toBe(true);
  });

  it('uses no fixed wait, no browser storage and no seed helper', () => {
    expect(facts().forbiddenIdentifiers).toEqual([]);
  });

  it('contains no numeric literal', () => {
    expect(facts().numericLiterals).toEqual([]);
  });

  it('takes its amounts from the code it protects and uses the Shared_Helpers', () => {
    const { importedNames, calledNames } = facts();
    expect(importedNames).toEqual(expect.arrayContaining(requiredImports));
    expect(calledNames).toEqual(expect.arrayContaining(requiredCalls));
  });

  it('runs with the Reduced_Motion_Preference on', () => {
    expect(facts().reducedMotionReduce).toBe(true);
  });

  it('uses no Avoid word in comments, identifiers, the test title or the step titles', () => {
    expect(facts().avoidWords).toEqual([]);
  });
});

describe('the new E2E helpers', () => {
  /** Comments and identifier words of the named top-level declarations, or of the whole file. */
  function helperWords(file: string, names?: readonly string[]): string[] {
    const source = parse(readRepoFile(file));
    if (names === undefined) return wordsOf(source, source);
    return names.flatMap((name) => {
      const declaration = source.statements.find(
        (statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === name,
      );
      if (declaration === undefined) throw new Error(`${file} has no function "${name}".`);
      return wordsOf(declaration, source);
    });
  }

  it('the helper scanner finds an Avoid word in a declaration and ignores other declarations', () => {
    const source = parse(
      '/** Reads the score. */\nexport function readScore() {}\n/** Fine. */\nexport function readCandy() {}',
    );
    const pick = (name: string): ts.Node => {
      const found = source.statements.find((s) => ts.isFunctionDeclaration(s) && s.name?.text === name);
      if (found === undefined) throw new Error(name);
      return found;
    };
    expect(avoidWordsIn(wordsOf(pick('readScore'), source))).toEqual(['score']);
    expect(avoidWordsIn(wordsOf(pick('readCandy'), source))).toEqual([]);
  });

  it('navigation.ts uses no Avoid word', () => {
    expect(avoidWordsIn(helperWords('tests/e2e/support/navigation.ts'))).toEqual([]);
  });

  it('page-guard.ts uses no Avoid word', () => {
    expect(avoidWordsIn(helperWords('tests/e2e/support/page-guard.ts'))).toEqual([]);
  });

  it('readCandyBalance in progress.ts uses no Avoid word', () => {
    expect(avoidWordsIn(helperWords('tests/e2e/support/progress.ts', ['readCandyBalance']))).toEqual([]);
  });

  it('summaryPanel in workout.ts uses no Avoid word', () => {
    expect(avoidWordsIn(helperWords('tests/e2e/support/workout.ts', ['summaryPanel']))).toEqual([]);
  });
});

const siteOrigin = 'http://localhost:3100';

describe('the page guard', () => {
  it("a request to the Site's own origin is not a request to another origin", () => {
    expect(isForeignRequest('http://localhost:3100/_next/static/chunk.js', siteOrigin)).toBe(false);
  });

  it('a data URL is not a request to another origin', () => {
    expect(isForeignRequest('data:image/png;base64,AAAA', siteOrigin)).toBe(false);
  });

  it('a blob URL is not a request to another origin', () => {
    expect(isForeignRequest('blob:http://localhost:3100/abc', siteOrigin)).toBe(false);
  });

  it('a request to a different host is a request to another origin', () => {
    expect(isForeignRequest('https://example.com/x', siteOrigin)).toBe(true);
  });

  it('a request to the same host on another port is a request to another origin', () => {
    expect(isForeignRequest('http://localhost:3000/', siteOrigin)).toBe(true);
  });

  it('a request to the same host over another scheme is a request to another origin', () => {
    expect(isForeignRequest('https://localhost:3100/', siteOrigin)).toBe(true);
  });

  it('a URL that does not parse counts as a request to another origin', () => {
    expect(isForeignRequest('not a url', siteOrigin)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Smoke_Script, CI_Workflow, ADR 0005 and docs
// ---------------------------------------------------------------------------

const workflowPath = '.github/workflows/ci.yml';
const adrPath = 'docs/adr/0005-ci-on-github-actions.md';
const allowedExpressions = ['github.workflow', 'github.ref', 'failure()', 'steps.smoke.outcome'];

interface WorkflowStep {
  readonly name: string | null;
  readonly fields: ReadonlyMap<string, string>;
}

interface WorkflowFacts {
  readonly pushOnEveryBranch: boolean;
  readonly runsOn: readonly string[];
  readonly timeouts: readonly string[];
  readonly concurrency: readonly string[] | null;
  readonly permissions: readonly string[] | null;
  readonly envKeys: number;
  readonly secretExpressions: number;
  readonly expressions: readonly string[];
  readonly nodeVersions: readonly string[];
  readonly caches: readonly string[];
  readonly steps: readonly WorkflowStep[];
  readonly usesValues: readonly string[];
  readonly avoidWords: readonly string[];
}

/** The indented lines under a top-level `key:` line, trimmed, without blanks and comments. */
function topLevelBlock(lines: readonly string[], key: string): string[] | null {
  const start = lines.findIndex((line) => line.trimEnd() === `${key}:`);
  if (start === -1) return null;
  const block: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() === '' || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) break;
    block.push(line.trim());
  }
  return block;
}

function workflowFacts(text: string): WorkflowFacts {
  const lines = text.split(/\r?\n/);
  const codeLines = lines.filter((line) => !line.trim().startsWith('#'));
  const code = codeLines.join('\n');

  const valuesOf = (key: string): string[] =>
    codeLines.flatMap((line) => {
      const match = new RegExp(`^\\s*(?:- )?${key}:\\s*(.+?)\\s*$`).exec(line);
      return match === null ? [] : [match[1] ?? ''];
    });

  const steps: { name: string | null; fields: Map<string, string> }[] = [];
  for (const line of codeLines) {
    const field = /^\s*(- )?([\w-]+):\s*(.*?)\s*$/.exec(line);
    if (field === null) continue;
    const dash = field[1];
    const key = field[2] ?? '';
    const value = field[3] ?? '';
    const last = steps[steps.length - 1];
    if (dash !== undefined && key === 'name') steps.push({ name: value, fields: new Map() });
    else if (dash !== undefined && key === 'uses') steps.push({ name: null, fields: new Map([[key, value]]) });
    else if (last !== undefined && key !== 'name') last.fields.set(key, value);
  }

  const names = codeLines.flatMap((line) => {
    const match = /^\s*(?:- )?name:\s*(.+?)\s*$/.exec(line);
    return match === null ? [] : [match[1] ?? ''];
  });
  const comments = lines.flatMap((line) => {
    const match = /(?:^|\s)#\s?(.*)$/.exec(line);
    return match === null ? [] : [match[1] ?? ''];
  });

  return {
    pushOnEveryBranch: /^on:\s*\n\s+push:\s*\n\s+branches:\s*\n\s+- '\*\*'\s*$/m.test(code),
    runsOn: valuesOf('runs-on'),
    timeouts: valuesOf('timeout-minutes'),
    concurrency: topLevelBlock(lines, 'concurrency'),
    permissions: topLevelBlock(lines, 'permissions'),
    envKeys: codeLines.filter((line) => /^\s*env:/.test(line)).length,
    secretExpressions: (code.match(/secrets\./g) ?? []).length,
    expressions: [...code.matchAll(/\$\{\{\s*(.*?)\s*\}\}/g)].map((match) => match[1] ?? ''),
    nodeVersions: valuesOf('node-version'),
    caches: valuesOf('cache'),
    steps,
    usesValues: valuesOf('uses'),
    avoidWords: avoidWordsIn([...names, ...comments]),
  };
}

function stepIndex(facts: WorkflowFacts, command: string): number {
  return facts.steps.findIndex((step) => step.fields.get('run') === command);
}

function enginesNodeMajor(): number {
  const manifest = JSON.parse(readRepoFile('package.json')) as { engines?: { node?: string } };
  return Number.parseInt(manifest.engines?.node ?? '', 10);
}

const cleanWorkflow = `# CI_Workflow. No secret and no environment variable is used.
name: CI

on:
  push:
    branches:
      - '**'

permissions:
  contents: read

# A newer push to the same branch cancels the older CI_Run of that branch.
concurrency:
  group: \${{ github.workflow }}-\${{ github.ref }}
  cancel-in-progress: true

jobs:
  check:
    name: Type_Check, Unit_Suite and Smoke_Test
    runs-on: ubuntu-24.04
    timeout-minutes: 30
    steps:
      - name: Check out the Repository
        uses: actions/checkout@v7

      - name: Set up Node.js 24 with the npm cache
        uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm

      - name: Install dependencies from package-lock.json
        run: npm ci

      - name: Turn off Next.js build telemetry
        run: npx next telemetry disable

      - name: Install Chromium and its system libraries for Playwright
        run: npx playwright install --with-deps chromium

      - name: Type_Check
        run: npm run typecheck

      - name: Unit_Suite
        run: npm test

      - name: Smoke_Test in the phone and laptop projects
        id: smoke
        run: npm run test:smoke

      - name: Keep the Playwright traces of a failed Smoke_Test
        if: failure() && steps.smoke.outcome == 'failure'
        uses: actions/upload-artifact@v7
        with:
          name: smoke-test-traces
          path: test-results/
          retention-days: 7
`;

/** A workflow that breaks the rules the scanner must flag. */
const brokenWorkflow = `# Buy the training score.
name: CI
on:
  push:
    branches:
      - main
env:
  TOKEN: \${{ secrets.TOKEN }}
jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 90
    steps:
      - name: Install
        run: npm ci
      - name: Check out
        uses: actions/checkout@main
`;

describe('the CI_Workflow scanner', () => {
  const clean = workflowFacts(cleanWorkflow);
  const broken = workflowFacts(brokenWorkflow);

  it('flags a push trigger that is not every branch and a moving runner label', () => {
    expect(clean.pushOnEveryBranch).toBe(true);
    expect(broken.pushOnEveryBranch).toBe(false);
    expect(clean.runsOn).toEqual(['ubuntu-24.04']);
    expect(broken.runsOn).toEqual(['ubuntu-latest']);
  });

  it('flags a missing concurrency block and a missing telemetry step', () => {
    expect(clean.concurrency).toEqual([
      'group: ${{ github.workflow }}-${{ github.ref }}',
      'cancel-in-progress: true',
    ]);
    expect(broken.concurrency).toBeNull();
    expect(stepIndex(clean, 'npx next telemetry disable')).toBeGreaterThan(stepIndex(clean, 'npm ci'));
    expect(stepIndex(broken, 'npx next telemetry disable')).toBe(-1);
  });

  it('flags an env key, a secrets expression and an unlisted expression', () => {
    expect(clean.envKeys).toBe(0);
    expect(clean.secretExpressions).toBe(0);
    expect(broken.envKeys).toBe(1);
    expect(broken.secretExpressions).toBe(1);
    expect(broken.expressions.filter((expression) => !allowedExpressions.includes(expression))).toEqual([
      'secrets.TOKEN',
    ]);
  });

  it('flags an unpinned action and a long timeout', () => {
    const pinned = /^[\w.-]+\/[\w.-]+@v\d+$/;
    expect(clean.usesValues.every((value) => pinned.test(value))).toBe(true);
    expect(broken.usesValues.every((value) => pinned.test(value))).toBe(false);
    expect(broken.timeouts).toEqual(['90']);
  });

  it('flags an Avoid word in a comment', () => {
    expect(clean.avoidWords).toEqual([]);
    expect(broken.avoidWords).toEqual(expect.arrayContaining(['buy', 'training', 'score']));
  });
});

describe('the Smoke_Script', () => {
  it('test:smoke runs only the Smoke_Test file, in every Playwright project', () => {
    const manifest = JSON.parse(readRepoFile('package.json')) as { scripts?: Record<string, string> };
    expect(manifest.scripts?.['test:smoke']).toBe('playwright test tests/e2e/golden-path.spec.ts');
  });
});

describe('the CI_Workflow file', () => {
  const facts = (): WorkflowFacts => workflowFacts(readRepoFile(workflowPath));

  it('runs on every push to every branch', () => {
    expect(facts().pushOnEveryBranch).toBe(true);
  });

  it('runs one job on the fixed Ubuntu 24.04 image with a timeout of at most 30 minutes', () => {
    const { runsOn, timeouts } = facts();
    expect(runsOn).toEqual(['ubuntu-24.04']);
    expect(timeouts).toHaveLength(1);
    expect(timeouts[0]).toMatch(/^\d+$/);
    expect(Number(timeouts[0])).toBeLessThanOrEqual(30);
  });

  it('cancels an older CI_Run of the same branch when a newer push arrives', () => {
    expect(facts().concurrency).toEqual([
      'group: ${{ github.workflow }}-${{ github.ref }}',
      'cancel-in-progress: true',
    ]);
  });

  it('asks only for read access to the Repository and uses no env entry or secret', () => {
    const { permissions, envKeys, secretExpressions } = facts();
    expect(permissions).toEqual(['contents: read']);
    expect(envKeys).toBe(0);
    expect(secretExpressions).toBe(0);
  });

  it('uses only the listed expressions', () => {
    const unlisted = facts().expressions.filter((expression) => !allowedExpressions.includes(expression));
    expect(unlisted).toEqual([]);
  });

  it('sets up the Node.js major of engines.node with the npm cache', () => {
    const { nodeVersions, caches } = facts();
    expect(nodeVersions).toEqual([String(enginesNodeMajor())]);
    expect(caches).toEqual(['npm']);
  });

  it('installs from the lockfile, turns off telemetry, then installs Chromium', () => {
    const current = facts();
    const install = stepIndex(current, 'npm ci');
    const telemetry = stepIndex(current, 'npx next telemetry disable');
    const typecheck = stepIndex(current, 'npm run typecheck');
    expect(install).toBeGreaterThanOrEqual(0);
    expect(telemetry).toBeGreaterThan(install);
    expect(typecheck).toBeGreaterThan(telemetry);
    expect(stepIndex(current, 'npx playwright install --with-deps chromium')).toBeGreaterThanOrEqual(0);
  });

  it('runs the Type_Check, the Unit_Suite and the Smoke_Script in that order, each in a named step', () => {
    const current = facts();
    const order = ['npm run typecheck', 'npm test', 'npm run test:smoke'].map((command) =>
      stepIndex(current, command),
    );
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    for (const index of order) expect(current.steps[index]?.name).toBeTruthy();
  });

  it('keeps the Playwright traces for 7 days only when the Smoke_Script step failed', () => {
    const current = facts();
    const smoke = current.steps.find((step) => step.fields.get('run') === 'npm run test:smoke');
    const upload = current.steps.find((step) => step.fields.get('uses')?.startsWith('actions/upload-artifact@'));
    expect(smoke?.fields.get('id')).toBe('smoke');
    expect(upload?.fields.get('if')).toContain('failure()');
    expect(upload?.fields.get('if')).toContain('steps.smoke.outcome');
    expect(upload?.fields.get('path')).toBe('test-results/');
    expect(upload?.fields.get('retention-days')).toBe('7');
  });

  it('pins every action to a major version tag', () => {
    const { usesValues } = facts();
    expect(usesValues.length).toBeGreaterThan(0);
    for (const value of usesValues) expect(value).toMatch(/^[\w.-]+\/[\w.-]+@v\d+$/);
  });

  it('uses no Avoid word in names or comments', () => {
    expect(facts().avoidWords).toEqual([]);
  });
});

/** The title lines and the non-empty paragraphs of an ADR text. */
function adrFacts(text: string): { titles: number; paragraphs: string[] } {
  const lines = text.split(/\r?\n/);
  const body = lines.filter((line) => !line.startsWith('# ')).join('\n');
  return {
    titles: lines.filter((line) => line.startsWith('# ')).length,
    paragraphs: body
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter((paragraph) => paragraph !== ''),
  };
}

describe('ADR 0005', () => {
  it('the ADR scanner counts titles and paragraphs', () => {
    expect(adrFacts('# One\n\nA.\n\nB.\n')).toEqual({ titles: 1, paragraphs: ['A.', 'B.'] });
    expect(adrFacts('# One\n\nA.\n').paragraphs).toHaveLength(1);
  });

  it('holds one title and one paragraph that names the choice and the Builder step', () => {
    const text = readRepoFile(adrPath);
    const { titles, paragraphs } = adrFacts(text);
    expect(titles).toBe(1);
    expect(text.startsWith('# ')).toBe(true);
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0]).toContain('GitHub Actions');
    expect(paragraphs[0]).toContain('every push');
    expect(paragraphs[0]).toContain('smoke test');
    expect(paragraphs[0]).toContain('Builder step');
  });

  it('uses no Avoid word', () => {
    expect(avoidWordsIn([readRepoFile(adrPath)])).toEqual([]);
  });
});

describe('the docs of the golden-path ticket', () => {
  it('the readme links the CI_Workflow and names the Smoke_Script', () => {
    const readme = readRepoFile('readme.md');
    expect(readme).toContain('](.github/workflows/ci.yml)');
    expect(readme).toContain('npm run test:smoke');
  });

  it('the tech steering names the Smoke_Script', () => {
    expect(readRepoFile('.kiro/steering/tech.md')).toContain('npm run test:smoke');
  });

  it('the structure steering lists the CI_Workflow, the Smoke_Test and ADRs 0001–0005 and names the ticket', () => {
    const structure = readRepoFile('.kiro/steering/structure.md');
    expect(structure).toMatch(/[├└]── \.github\//);
    expect(structure).toMatch(/[├└]── workflows\//);
    expect(structure).toMatch(/[├└]── ci\.yml\b/);
    expect(structure).toMatch(/[├└]── golden-path\.spec\.ts\b/);
    expect(structure).toMatch(/[├└]── adr\/\s+#[^\n]*0001–0005/);
    expect(structure).toContain('14-golden-path-smoke-test');
  });
});
