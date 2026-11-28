/**
 * Names, roles and structure over every Audit_State (Requirements 2.1 to 2.6,
 * 2.8 and 2.9): every Interactive_Element is named after its visible text,
 * different actions have different names, icons and symbols are hidden,
 * Decorations are out of the accessibility tree and the focus order, state is
 * exposed through ARIA, and each screen has one h1, one main and a title.
 */
import { expect, test, type Page } from '@playwright/test';

import { auditStates, showAuditState, type AuditState } from './support/audit-states';
import { collectNameFacts, type NameFact } from './support/collect';

const normalise = (text: string): string => text.replace(/\s+/g, ' ').trim().toLowerCase();

const describeFact = (fact: NameFact): string =>
  `<${fact.selector}> name "${fact.name}" visible text "${fact.visibleText}"`;

interface StructureFacts {
  readonly h1Count: number;
  readonly h1Text: string;
  readonly mainCount: number;
  readonly title: string;
  /** Hidden-art elements that are exposed or focusable. */
  readonly decorationProblems: string[];
  /** aria-pressed or aria-disabled values that are not valid. */
  readonly stateProblems: string[];
}

async function collectStructure(page: Page): Promise<StructureFacts> {
  return page.evaluate(() => {
    const focusable =
      'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [role=button], [role=link]';
    const decorationProblems: string[] = [];
    const art = document.querySelectorAll<Element>(
      '[data-decoration], [data-burst-layer], [data-candy-burst], [data-bonus-moment] svg',
    );
    art.forEach((el) => {
      const label = `${el.tagName.toLowerCase()}[${
        Array.from(el.attributes)
          .filter((a) => a.name.startsWith('data-'))
          .map((a) => a.name)
          .join(' ')
      }]`;
      if (el.closest('[aria-hidden="true"]') === null) {
        decorationProblems.push(`${label} is not aria-hidden`);
      }
      if (el.matches(focusable) || el.querySelector(focusable) !== null) {
        decorationProblems.push(`${label} is or contains a focusable element`);
      }
      if (el.getAttribute('focusable') === 'true') {
        decorationProblems.push(`${label} has focusable="true"`);
      }
    });

    const stateProblems: string[] = [];
    document.querySelectorAll<HTMLElement>('[aria-pressed]').forEach((el) => {
      const value = el.getAttribute('aria-pressed');
      if (value !== 'true' && value !== 'false') {
        stateProblems.push(`aria-pressed="${value}" on <${el.tagName.toLowerCase()}> "${el.textContent ?? ''}"`);
      }
    });
    document.querySelectorAll<HTMLElement>('[aria-disabled]').forEach((el) => {
      const value = el.getAttribute('aria-disabled');
      if (value !== 'true' && value !== 'false') {
        stateProblems.push(`aria-disabled="${value}" on <${el.tagName.toLowerCase()}> "${el.textContent ?? ''}"`);
      }
    });
    document.querySelectorAll<HTMLElement>('a[href]').forEach((el) => {
      if (el.hasAttribute('disabled')) {
        stateProblems.push(`a[href] "${el.textContent ?? ''}" uses disabled, which links ignore`);
      }
    });

    return {
      h1Count: document.querySelectorAll('h1').length,
      h1Text: (document.querySelector('h1')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      mainCount: document.querySelectorAll('main, [role="main"]').length,
      title: document.title,
      decorationProblems,
      stateProblems,
    };
  });
}

function checkNames(state: AuditState, facts: readonly NameFact[]): string[] {
  const problems: string[] = [];

  for (const fact of facts) {
    const name = normalise(fact.name);
    if (name === '') {
      problems.push(`${describeFact(fact)}: the name is empty`);
      continue;
    }
    const visible = normalise(fact.visibleText);
    if (visible !== '' && !name.includes(visible)) {
      problems.push(`${describeFact(fact)}: the name does not contain the visible text`);
    }
    // Icon-only and symbol-only buttons: the icon is hidden and the name names the action.
    if (visible === '' && fact.exposedIcons > 0) {
      problems.push(`${describeFact(fact)}: an icon is exposed to assistive technology`);
    }
    if (visible !== '' && !/[\p{L}\p{N}]/u.test(visible)) {
      problems.push(`${describeFact(fact)}: the visible symbol is not hidden from assistive technology`);
    }
    if (fact.labelText !== null) {
      const label = normalise(fact.labelText);
      if (label === '' && !fact.hasLabelledBy) {
        problems.push(`${describeFact(fact)}: the field has no visible label`);
      }
      if (label !== '' && !name.includes(label)) {
        problems.push(`${describeFact(fact)}: the field name does not contain its label "${fact.labelText}"`);
      }
    }
    if (fact.disabled && fact.tag === 'a') {
      problems.push(`${describeFact(fact)}: a link cannot be disabled`);
    }
  }

  // Controls with different actions need different names. Links to one address share an action.
  const byName = new Map<string, NameFact[]>();
  for (const fact of facts) {
    const key = normalise(fact.name);
    byName.set(key, [...(byName.get(key) ?? []), fact]);
  }
  for (const [name, group] of byName) {
    if (name === '' || group.length < 2) continue;
    const sameLinks = group.every((fact) => fact.tag === 'a' && fact.href === group[0]?.href);
    if (!sameLinks) {
      problems.push(
        `${group.length} controls with different actions share the name "${name}": ${group
          .map((fact) => `${fact.tag}${fact.href === null ? '' : ` ${fact.href}`}`)
          .join(', ')}`,
      );
    }
  }

  return problems.map((problem) => `${state.id}: ${problem}`);
}

for (const state of auditStates()) {
  test(`every control has a name that contains its visible text in ${state.id}`, async ({ page }, testInfo) => {
    await showAuditState(page, state);
    const facts = await collectNameFacts(page);
    expect(facts.length, `${state.id} shows no Interactive_Element`).toBeGreaterThan(0);
    const problems = checkNames(state, facts);
    expect(problems, `project ${testInfo.project.name}:\n${problems.join('\n')}`).toEqual([]);
  });

  test(`Decorations, bursts and the lantern are hidden and not focusable, and state is exposed in ${state.id}`, async ({
    page,
  }) => {
    await showAuditState(page, state);
    const structure = await collectStructure(page);
    expect(structure.decorationProblems, structure.decorationProblems.join('\n')).toEqual([]);
    expect(structure.stateProblems, structure.stateProblems.join('\n')).toEqual([]);
  });

  test(`there is one h1, one main and a title that names the screen in ${state.id}`, async ({ page }) => {
    await showAuditState(page, state);
    const structure = await collectStructure(page);
    expect(structure.h1Count, `${state.id}: h1 count`).toBe(1);
    expect(structure.mainCount, `${state.id}: main count`).toBe(1);
    expect(structure.title.trim(), `${state.id}: title`).not.toBe('');
    expect(structure.h1Text, `${state.id}: h1 text`).not.toBe('');
  });
}

test('the title names the Exercise or Routine on a detail screen', async ({ page }) => {
  const details = auditStates().filter(
    (state) => state.group === 'screen' && /^screen \/(exercises|stretches|routines)\/[^/]+(\/workout)?$/.test(state.id),
  );
  expect(details.length).toBeGreaterThan(0);
  for (const state of details) {
    await showAuditState(page, state);
    const structure = await collectStructure(page);
    // The h1 of a detail screen holds the Exercise or Routine name, or starts with it.
    const title = normalise(structure.title);
    const heading = normalise(structure.h1Text);
    expect(
      title.includes(heading) || heading.includes(title.split('·')[0]?.replace(/^workout:/, '').trim() ?? ''),
      `${state.id}: title "${structure.title}" does not name "${structure.h1Text}"`,
    ).toBe(true);
  }
});

test('the rep field is named by its visible legend', async ({ page }) => {
  const state = auditStates().find((candidate) => candidate.id === 'workout rep-set');
  if (state === undefined) throw new Error('The Audit_State "workout rep-set" is missing.');
  await showAuditState(page, state);
  const field = page.locator('input[type="number"]');
  await expect(field).toHaveCount(1);
  const legend = normalise((await page.locator('fieldset legend').first().textContent()) ?? '');
  expect(legend).not.toBe('');
  const facts = (await collectNameFacts(page)).find((fact) => fact.type === 'number');
  expect(facts, 'the rep field is not an Interactive_Element').toBeDefined();
  expect(normalise(facts?.name ?? '')).toContain(legend);
});

test('the Coach name field is named by its visible label', async ({ page }) => {
  const state = auditStates().find((candidate) => candidate.id === 'crypt locked-and-equipped');
  if (state === undefined) throw new Error('The Audit_State "crypt locked-and-equipped" is missing.');
  await showAuditState(page, state);
  const field = page.locator('input[type="text"]');
  await expect(field).toHaveCount(1);
  const label = normalise((await page.locator('label[for]').first().textContent()) ?? '');
  expect(label).not.toBe('');
  const facts = (await collectNameFacts(page)).find((fact) => fact.type === 'text');
  expect(facts, 'the Coach name field is not an Interactive_Element').toBeDefined();
  expect(normalise(facts?.name ?? '')).toContain(label);
});
