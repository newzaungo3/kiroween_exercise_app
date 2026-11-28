/**
 * Accessibility_Scan: one axe-core run per Audit_State and project, over the
 * WCAG 2.0 and 2.1 level A and AA rules. Zero violations of any impact.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { auditStates, showAuditState } from './support/audit-states';

for (const state of auditStates()) {
  test(`the Accessibility_Scan finds no violations in ${state.id}`, async ({ page }, testInfo) => {
    await showAuditState(page, state);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      // Requirement 9.9: the Viewer's WebGL canvas is a drawing surface that axe
      // cannot judge. Everything inside `[data-viewer-stage]` is excluded, and the
      // Viewer's controls (outside the stage) are scanned and covered by the
      // Viewer-control requirements (names, Touch_Targets, contrast, focus) in
      // the other Site-wide specs.
      .exclude('[data-viewer-stage]')
      .analyze();

    const report = results.violations
      .map((violation) => {
        const targets = violation.nodes.map((node) => `    ${JSON.stringify(node.target)}`);
        return [
          `  rule ${violation.id} (${violation.impact ?? 'no impact'})`,
          `  Audit_State: ${state.id}`,
          `  project: ${testInfo.project.name}`,
          '  targets:',
          ...targets,
        ].join('\n');
      })
      .join('\n\n');

    expect(results.violations, `Accessibility_Scan violations:\n${report}`).toEqual([]);
  });
}
