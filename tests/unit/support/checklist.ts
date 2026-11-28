/**
 * Checks the Accessibility_Checklist (`docs/accessibility-check.md`) for its
 * required parts. It reads text only and never looks at the recorded rows, so
 * a checklist with no recorded runs passes.
 */

const byEyeChecks: readonly { name: string; pattern: RegExp }[] = [
  { name: 'by-eye check: the Coach starts paused', pattern: /Coach starts paused/i },
  {
    name: 'by-eye check: the camera does not move without a gesture or a Camera_Control',
    pattern: /camera does not move without a gesture or a Camera_Control/i,
  },
  { name: 'by-eye check: the Candy burst shows "+1"', pattern: /burst shows\s+["“]?\+1/i },
  {
    name: 'by-eye check: every screen reflows without horizontal scrolling',
    pattern: /reflows without horizontal scrolling/i,
  },
];

const mainFlowSteps = [1, 2, 3, 4, 5] as const;

/** Names each part the Accessibility_Checklist lacks; an empty list means it is complete. */
export function missingChecklistParts(markdown: string): string[] {
  const missing: string[] = [];

  for (const step of mainFlowSteps) {
    if (!new RegExp(`^\\s*${step}\\.\\s+\\S`, 'm').test(markdown)) {
      missing.push(`Main_Flow step ${step}`);
    }
  }

  for (const check of byEyeChecks) {
    if (!check.pattern.test(markdown)) {
      missing.push(check.name);
    }
  }

  if (!/^#{1,6}\s+Results\s*$/m.test(markdown)) {
    missing.push('results section');
  }

  return missing;
}
