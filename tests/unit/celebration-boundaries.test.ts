/**
 * Boundary scan for the Candy_Burst, the Bonus_Moment and the Sound_Player
 * (Requirements 1.5, 2.8, 3.5, 5.1, 6.1, 6.2, 6.7, 10.1, 13.5).
 *
 * - `src/ui/sound/` and `src/ui/motion/` import nothing from the engine, the
 *   Progress_Store or the Viewer.
 * - The Burst_Rule and the Bonus_Rule take from the engine only types and one
 *   Candy constant each.
 * - The celebration files read no `performance`, dispatch nothing and name no
 *   engine command, so a celebration cannot change the Workout.
 * - The served Sound_Clip paths appear only in `src/ui/sound/clips.ts`.
 * - `runReducer` keeps its ten actions.
 * - Keyframes animate only `transform` and `opacity`, and a reduced-motion
 *   block exists.
 *
 * Source text is parsed with the TypeScript compiler API, so comments are
 * ignored. Inline fixtures show what each rule must flag and what it must
 * pass, so no rule can pass vacuously.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import type { RunAction } from '@/ui/workout/run';

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

const soundDir = 'src/ui/sound';
const motionDir = 'src/ui/motion';
const workoutUiDir = 'src/ui/workout';
const clipsFile = 'src/ui/sound/clips.ts';
const runFile = 'src/ui/workout/run.ts';
const cssFile = 'src/ui/workout/Celebration.module.css';

const codeExtensions = ['.ts', '.tsx'] as const;

interface SourceFile {
  readonly file: string;
  readonly text: string;
}

function listFiles(directory: string, extensions: readonly string[]): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      found.push(...listFiles(full, extensions));
    } else if (extensions.some((extension) => entry.name.endsWith(extension))) {
      found.push(full);
    }
  }
  return found;
}

function readSources(directory: string): SourceFile[] {
  return listFiles(path.join(repoRoot, directory), codeExtensions)
    .map((full) => ({
      file: path.relative(repoRoot, full).split(path.sep).join('/'),
      text: readFileSync(full, 'utf8'),
    }))
    .sort((a, b) => a.file.localeCompare(b.file));
}

function readSource(file: string): SourceFile {
  return { file, text: readFileSync(path.join(repoRoot, file), 'utf8') };
}

// ---------------------------------------------------------------------------
// Findings
// ---------------------------------------------------------------------------

interface Finding {
  readonly file: string;
  readonly line: number;
  readonly snippet: string;
}

function describeFindings(findings: readonly Finding[]): string[] {
  return findings.map(({ file, line, snippet }) => `${file}:${line} ${snippet}`);
}

function parseTypeScript(file: string, text: string): ts.SourceFile {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
}

function lineOf(source: ts.SourceFile, node: ts.Node): number {
  return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
}

// ---------------------------------------------------------------------------
// Module references
// ---------------------------------------------------------------------------

interface ImportedName {
  readonly name: string;
  readonly typeOnly: boolean;
}

interface ModuleReference {
  readonly file: string;
  readonly line: number;
  readonly specifier: string | null;
  /** Names a static import or re-export takes; null when the form has no names (side-effect, namespace, dynamic). */
  readonly names: readonly ImportedName[] | null;
  readonly typeOnly: boolean;
}

function literalText(node: ts.Node | undefined): string | null {
  return node !== undefined && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    ? node.text
    : null;
}

function importedNames(clause: ts.ImportClause | undefined): readonly ImportedName[] | null {
  if (clause === undefined) return null;
  const bindings = clause.namedBindings;
  if (clause.name !== undefined || bindings === undefined || !ts.isNamedImports(bindings)) return null;
  const wholeClauseIsType = clause.phaseModifier === ts.SyntaxKind.TypeKeyword;
  return bindings.elements.map((element) => ({
    name: (element.propertyName ?? element.name).text,
    typeOnly: wholeClauseIsType || element.isTypeOnly,
  }));
}

function moduleReferences(file: string, text: string): ModuleReference[] {
  const source = parseTypeScript(file, text);
  const references: ModuleReference[] = [];
  const add = (node: ts.Node, specifier: string | null, names: readonly ImportedName[] | null, typeOnly: boolean) => {
    references.push({ file, line: lineOf(source, node), specifier, names, typeOnly });
  };
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      add(node, literalText(node.moduleSpecifier), importedNames(clause), clause?.phaseModifier === ts.SyntaxKind.TypeKeyword);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier !== undefined) {
      const names =
        node.exportClause !== undefined && ts.isNamedExports(node.exportClause)
          ? node.exportClause.elements.map((element) => ({
              name: (element.propertyName ?? element.name).text,
              typeOnly: node.isTypeOnly || element.isTypeOnly,
            }))
          : null;
      add(node, literalText(node.moduleSpecifier), names, node.isTypeOnly);
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      add(node, literalText(node.moduleReference.expression), null, node.isTypeOnly);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      add(node, literalText(node.arguments[0]), null, false);
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'require') {
      add(node, literalText(node.arguments[0]), null, false);
    } else if (ts.isImportTypeNode(node)) {
      add(node, ts.isLiteralTypeNode(node.argument) ? literalText(node.argument.literal) : null, null, true);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return references;
}

/** Resolves a relative or `@/` specifier to a Repository path without extension; null for a package. */
function resolve(file: string, specifier: string): string | null {
  let target: string;
  if (specifier === '.' || specifier === '..' || specifier.startsWith('./') || specifier.startsWith('../')) {
    target = path.posix.join(path.posix.dirname(file), specifier);
  } else if (specifier.startsWith('@/')) {
    target = path.posix.join('src', specifier.slice(2));
  } else {
    return null;
  }
  return path.posix.normalize(target).replace(/\.[cm]?[jt]sx?$/, '');
}

function isUnder(resolved: string, directory: string): boolean {
  return resolved === directory || resolved.startsWith(`${directory}/`);
}

const forbiddenFolders = ['src/workout-engine', 'src/progress-store', 'src/viewer'] as const;

/** Any reference to the engine, the Progress_Store or the Viewer (and a computed one, which cannot be checked). */
function findForbiddenFolderImports(file: string, text: string): Finding[] {
  return moduleReferences(file, text)
    .filter((reference) => {
      if (reference.specifier === null) return true;
      const resolved = resolve(file, reference.specifier);
      return resolved !== null && forbiddenFolders.some((folder) => isUnder(resolved, folder));
    })
    .map((reference) => ({ file, line: reference.line, snippet: `import ${reference.specifier ?? '<computed>'}` }));
}

/**
 * Engine references that are not types or the one allowed value. Only
 * `@/workout-engine` itself is allowed, and only with named imports.
 */
function findEngineImportViolations(file: string, text: string, allowedValue: string): Finding[] {
  const findings: Finding[] = [];
  for (const reference of moduleReferences(file, text)) {
    const resolved = reference.specifier === null ? null : resolve(file, reference.specifier);
    const touchesEngine = reference.specifier === null || (resolved !== null && isUnder(resolved, 'src/workout-engine'));
    if (!touchesEngine) continue;
    const snippetOf = (extra: string) => `import ${reference.specifier ?? '<computed>'}${extra}`;
    if (reference.specifier !== '@/workout-engine' || reference.names === null) {
      findings.push({ file, line: reference.line, snippet: snippetOf('') });
      continue;
    }
    for (const imported of reference.names) {
      if (!imported.typeOnly && imported.name !== allowedValue) {
        findings.push({ file, line: reference.line, snippet: snippetOf(` { ${imported.name} }`) });
      }
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// Forbidden names
// ---------------------------------------------------------------------------

function isReferencePosition(identifier: ts.Identifier): boolean {
  const parent = identifier.parent;
  if (ts.isPropertyAccessExpression(parent)) return parent.name !== identifier;
  if (ts.isQualifiedName(parent)) return parent.right !== identifier;
  if (
    ts.isPropertyAssignment(parent) ||
    ts.isPropertyDeclaration(parent) ||
    ts.isPropertySignature(parent) ||
    ts.isMethodDeclaration(parent) ||
    ts.isMethodSignature(parent) ||
    ts.isEnumMember(parent)
  ) {
    return parent.name !== identifier;
  }
  if (ts.isBindingElement(parent)) return parent.propertyName !== identifier;
  if (ts.isJsxAttribute(parent)) return parent.name !== identifier;
  return true;
}

/** References to the given names, plus `x.dispatch`-style member access, since a dispatch can hide behind a member. */
function findNames(file: string, text: string, names: ReadonlySet<string>): Finding[] {
  const source = parseTypeScript(file, text);
  const findings: Finding[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node) && names.has(node.text)) {
      const member =
        node.text === 'dispatch' && ts.isPropertyAccessExpression(node.parent) && node.parent.name === node;
      if (isReferencePosition(node) || member) {
        findings.push({ file, line: lineOf(source, node), snippet: node.text });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

/** The engine commands and `runReducer` as the UI names them, plus `performance` and `dispatch`. */
const workoutTouchingNames: ReadonlySet<string> = new Set([
  'performance',
  'dispatch',
  'runReducer',
  'startWorkout',
  'confirmSet',
  'skipSet',
  'skipRest',
  'pauseWorkout',
  'resumeWorkout',
  'quitWorkout',
  'autoPause',
  'advance',
  'restoreWorkout',
  'checkpointOf',
]);

// ---------------------------------------------------------------------------
// Served Sound_Clip paths
// ---------------------------------------------------------------------------

const soundPathPattern = /assets\/sounds\/|set_confirmed\.mp3|candy_pop\.mp3/;

/** String and template literals that name a served Sound_Clip path. */
function findSoundPaths(file: string, text: string): Finding[] {
  const source = parseTypeScript(file, text);
  const findings: Finding[] = [];
  const visit = (node: ts.Node): void => {
    const literal =
      ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)
        ? node.text
        : ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)
          ? node.text
          : null;
    if (literal !== null && soundPathPattern.test(literal)) {
      findings.push({ file, line: lineOf(source, node), snippet: literal });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

// ---------------------------------------------------------------------------
// RunAction
// ---------------------------------------------------------------------------

/** The `type` literals of the members of `export type RunAction = …` in a file. */
function runActionTypes(file: string, text: string): string[] {
  const source = parseTypeScript(file, text);
  const found: string[] = [];
  const collect = (node: ts.TypeNode): void => {
    if (ts.isUnionTypeNode(node)) {
      node.types.forEach(collect);
    } else if (ts.isParenthesizedTypeNode(node)) {
      collect(node.type);
    } else if (ts.isTypeLiteralNode(node)) {
      for (const member of node.members) {
        if (
          ts.isPropertySignature(member) &&
          ts.isIdentifier(member.name) &&
          member.name.text === 'type' &&
          member.type !== undefined &&
          ts.isLiteralTypeNode(member.type) &&
          ts.isStringLiteral(member.type.literal)
        ) {
          found.push(member.type.literal.text);
        }
      }
    }
  };
  source.forEachChild((node) => {
    if (ts.isTypeAliasDeclaration(node) && node.name.text === 'RunAction') collect(node.type);
  });
  return found;
}

/** The ten actions `runReducer` had before this ticket. */
const expectedRunActions = [
  'start',
  'restore',
  'tick',
  'confirm',
  'skipSet',
  'skipRest',
  'pause',
  'autoPause',
  'resume',
  'quit',
] as const;

// Compile-time list: fails `tsc` if `RunAction` gains or loses a type.
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type ExpectTrue<T extends true> = T;
export type RunActionTypesAreTheTen = ExpectTrue<
  Equal<RunAction['type'], (typeof expectedRunActions)[number]>
>;

// ---------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------

/** The body of the block whose opening brace is at `open`. */
function blockBody(css: string, open: number): string {
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  return css.slice(open + 1);
}

function withoutComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Property names declared inside every `@keyframes` block, as `name: property` strings. */
function keyframeProperties(rawCss: string): string[] {
  const css = withoutComments(rawCss);
  const found: string[] = [];
  const pattern = /@keyframes\s+([\w-]+)\s*\{/g;
  for (let match = pattern.exec(css); match !== null; match = pattern.exec(css)) {
    const body = blockBody(css, match.index + match[0].length - 1);
    for (const declaration of body.replace(/[^{};]*\{/g, ';').replace(/\}/g, ';').split(';')) {
      const colon = declaration.indexOf(':');
      if (colon > 0) found.push(`${match[1]}: ${declaration.slice(0, colon).trim()}`);
    }
  }
  return found;
}

function keyframeCount(rawCss: string): number {
  return (withoutComments(rawCss).match(/@keyframes\s+[\w-]+\s*\{/g) ?? []).length;
}

function hasReducedMotionBlock(rawCss: string): boolean {
  return /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)\s*\{/.test(withoutComments(rawCss));
}

const allowedKeyframeProperties = new Set(['transform', 'opacity']);

function disallowedKeyframeProperties(rawCss: string): string[] {
  return keyframeProperties(rawCss).filter((entry) => !allowedKeyframeProperties.has(entry.split(': ')[1] ?? ''));
}

// ---------------------------------------------------------------------------
// The rules, checked on the real files
// ---------------------------------------------------------------------------

const celebrationFiles = [
  'src/ui/workout/celebration.ts',
  'src/ui/workout/useCelebration.ts',
  'src/ui/workout/useBonusMoment.ts',
  'src/ui/workout/CandyBurst.tsx',
  'src/ui/workout/BonusMoment.tsx',
  'src/ui/workout/SoundToggle.tsx',
];

describe('Celebration and sound boundaries', () => {
  it.each([soundDir, motionDir])('%s imports nothing from the engine, the Progress_Store or the Viewer', (directory) => {
    const sources = readSources(directory);
    expect(sources.length).toBeGreaterThan(0);
    expect(describeFindings(sources.flatMap(({ file, text }) => findForbiddenFolderImports(file, text)))).toEqual([]);
  });

  it('the Burst_Rule takes from the engine only types and candyPerSet', () => {
    const { file, text } = readSource('src/ui/workout/burst-rule.ts');
    expect(describeFindings(findEngineImportViolations(file, text, 'candyPerSet'))).toEqual([]);
    expect(moduleReferences(file, text).some((reference) => reference.specifier === '@/workout-engine')).toBe(true);
  });

  it('the Bonus_Rule takes from the engine only types and completionBonus', () => {
    const { file, text } = readSource('src/ui/workout/bonus-rule.ts');
    expect(describeFindings(findEngineImportViolations(file, text, 'completionBonus'))).toEqual([]);
    expect(moduleReferences(file, text).some((reference) => reference.specifier === '@/workout-engine')).toBe(true);
  });

  it('the celebration files and the sound folder read no performance, dispatch nothing and name no engine command', () => {
    const sources = [...celebrationFiles.map(readSource), ...readSources(soundDir)];
    expect(sources.length).toBeGreaterThan(celebrationFiles.length);
    expect(describeFindings(sources.flatMap(({ file, text }) => findNames(file, text, workoutTouchingNames)))).toEqual([]);
  });

  it('the served Sound_Clip paths appear only in src/ui/sound/clips.ts', () => {
    const sources = readSources('src');
    expect(sources.some(({ file }) => file === clipsFile)).toBe(true);
    const outside = sources.filter(({ file }) => file !== clipsFile);
    expect(describeFindings(outside.flatMap(({ file, text }) => findSoundPaths(file, text)))).toEqual([]);
    const clips = readSource(clipsFile);
    expect(findSoundPaths(clips.file, clips.text).length).toBe(2);
  });

  it('runReducer keeps exactly its ten action types', () => {
    const { file, text } = readSource(runFile);
    expect([...runActionTypes(file, text)].sort()).toEqual([...expectedRunActions].sort());
  });

  it('the Celebration keyframes animate only transform and opacity, and a reduced-motion block exists', () => {
    const css = readFileSync(path.join(repoRoot, cssFile), 'utf8');
    expect(keyframeCount(css)).toBeGreaterThan(0);
    expect(keyframeProperties(css).length).toBeGreaterThan(0);
    expect(disallowedKeyframeProperties(css)).toEqual([]);
    expect(hasReducedMotionBlock(css)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// The scanners, checked on inline fixtures
// ---------------------------------------------------------------------------

const lines = (...rows: string[]) => rows.join('\n');
const snippets = (findings: readonly Finding[]) => findings.map(({ snippet }) => snippet);

describe('Celebration boundary scanners', () => {
  it('flags every route into the engine, the Progress_Store and the Viewer', () => {
    const fixture = lines(
      "import { advance } from '@/workout-engine';",
      "import type { WorkoutView } from '../../workout-engine/types';",
      "import { load } from '@/progress-store';",
      "import { ViewerIsland } from '@/viewer/ViewerIsland';",
      "const lazy = await import('@/viewer/logic/playback');",
      'const computed = await import(name);',
      "import { useState } from 'react';",
      "import { clips } from './clips';",
    );
    expect(snippets(findForbiddenFolderImports('src/ui/sound/fixture.ts', fixture))).toEqual([
      'import @/workout-engine',
      'import ../../workout-engine/types',
      'import @/progress-store',
      'import @/viewer/ViewerIsland',
      'import @/viewer/logic/playback',
      'import <computed>',
    ]);
  });

  it('passes imports of React, siblings and the strings module', () => {
    const fixture = lines(
      "import { useSyncExternalStore } from 'react';",
      "import { t } from '@/ui/strings';",
      "import type { SoundClipId } from './clips';",
    );
    expect(findForbiddenFolderImports('src/ui/motion/fixture.ts', fixture)).toEqual([]);
  });

  it('flags engine values other than the allowed one, namespace and side-effect imports and deep paths', () => {
    const fixture = lines(
      "import { candyPerSet, confirmSet } from '@/workout-engine';",
      "import * as engine from '@/workout-engine';",
      "import { advance } from '../../workout-engine/engine';",
      "import { type WorkoutView, candyFor } from '@/workout-engine';",
      "import { candyPerSet as perSet } from '@/workout-engine';",
      "import type { SummaryView, WorkoutView } from '@/workout-engine';",
      "import { type SummaryView } from '@/workout-engine';",
      "import { format } from '@/ui/strings';",
    );
    expect(snippets(findEngineImportViolations('src/ui/workout/burst-rule.ts', fixture, 'candyPerSet'))).toEqual([
      'import @/workout-engine { confirmSet }',
      'import @/workout-engine',
      'import ../../workout-engine/engine',
      'import @/workout-engine { candyFor }',
    ]);
  });

  it('flags performance, dispatch and engine commands, and passes comments, strings and members', () => {
    const flagged = lines(
      'export const a = performance.now();',
      'export const b = () => dispatch({ type: "tick" });',
      'export const c = (run: { dispatch: () => void }) => run.dispatch();',
      'export const d = () => confirmSet(w, 1);',
      'export const e = () => runReducer(s, x);',
    );
    expect(snippets(findNames('src/ui/workout/fixture.ts', flagged, workoutTouchingNames))).toEqual([
      'performance',
      'dispatch',
      'dispatch',
      'confirmSet',
      'runReducer',
    ]);
    const passed = lines(
      '// never reads performance and dispatches nothing; advance and confirmSet stay in the engine',
      "const note = 'dispatch performance confirmSet';",
      'const clock = { performance: 1, advance: 2 };',
      'export const at = clock.performance + clock.advance;',
    );
    expect(findNames('src/ui/workout/fixture.ts', passed, workoutTouchingNames)).toEqual([]);
  });

  it('flags a served Sound_Clip path in strings and templates and passes other text', () => {
    const flagged = lines(
      "export const a = '/assets/sounds/set_confirmed.mp3';",
      'export const b = `/assets/sounds/${name}.mp3`;',
      'export const c = "candy_pop.mp3";',
    );
    expect(findSoundPaths('src/ui/workout/fixture.ts', flagged)).toHaveLength(3);
    const passed = lines(
      '// /assets/sounds/set_confirmed.mp3 is named in clips.ts',
      "export const a = '/assets/coach/coach_grave_rise.glb';",
      "export const b = 'sound effects';",
    );
    expect(findSoundPaths('src/ui/workout/fixture.ts', passed)).toEqual([]);
  });

  it('reads the types of a RunAction union and sees an added one', () => {
    const fixture = lines(
      'export type RunAction =',
      "  | { readonly type: 'start'; readonly now: number }",
      "  | { readonly type: 'tick'; readonly now: number }",
      "  | { readonly type: 'burst'; readonly id: number };",
    );
    expect(runActionTypes('src/ui/workout/run.ts', fixture)).toEqual(['start', 'tick', 'burst']);
  });

  it('flags a keyframe that animates anything but transform and opacity', () => {
    const flagged = lines(
      '@keyframes grow {',
      '  0% { transform: scale(0); opacity: 0; }',
      '  100% { width: 10rem; inset-inline-end: 0; }',
      '}',
    );
    expect(disallowedKeyframeProperties(flagged)).toEqual(['grow: width', 'grow: inset-inline-end']);
    const passed = lines(
      '/* @keyframes ignored { 0% { width: 1px; } } */',
      '.a { width: 1rem; }',
      '@keyframes pop {',
      '  0% {',
      '    transform: translate(0, 0);',
      '    opacity: 0;',
      '  }',
      '  100% {',
      '    transform: translate(var(--dx), var(--dy));',
      '    opacity: 1;',
      '  }',
      '}',
    );
    expect(disallowedKeyframeProperties(passed)).toEqual([]);
    expect(keyframeProperties(passed)).toHaveLength(4);
  });

  it('finds a reduced-motion block and misses its absence', () => {
    expect(hasReducedMotionBlock('@media (prefers-reduced-motion: reduce) { .a { animation: none; } }')).toBe(true);
    expect(hasReducedMotionBlock('/* @media (prefers-reduced-motion: reduce) { } */ .a { animation: none; }')).toBe(false);
    expect(hasReducedMotionBlock('@media (min-width: 40rem) { .a { animation: none; } }')).toBe(false);
  });
});
