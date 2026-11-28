/**
 * Locators for the links a visitor uses to go from one screen to another: the
 * Home_Navigation, the Routine_List_Screen, the Routine_Detail_Screen's start
 * link and the "back to the home screen" link. Names come from the English
 * Locale and the Catalog, never literals.
 */
import type { Locator, Page } from '@playwright/test';

import type { RoutineEntry } from '@/catalog';
import { routineName } from '@/ui/routines/labels';
import { sectionName, type SectionId } from '@/ui/sections';
import { t } from '@/ui/strings';

/** Escapes text for use inside a regular expression. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The Navigation_Entry of a Section inside the Home_Screen's `home.nav.label` navigation. */
export function homeNavLink(page: Page, id: SectionId): Locator {
  return page
    .getByRole('navigation', { name: t('home.nav.label'), exact: true })
    .getByRole('link', { name: sectionName(id), exact: true });
}

/**
 * The Routine_List_Screen link of a Routine. Its accessible name starts with
 * the Routine name and goes on with the length and the counts.
 */
export function routineListLink(page: Page, routine: RoutineEntry): Locator {
  return page.getByRole('link', { name: new RegExp(`^${escapeRegExp(routineName(routine))}`) });
}

/** The Routine_Detail_Screen's `routine.detail.start` link to the Workout_Screen. */
export function routineStartLink(page: Page): Locator {
  return page.getByRole('link', { name: t('routine.detail.start'), exact: true });
}

/** The `common.backHome` link inside `scope` (a page or a panel). */
export function backHomeLink(scope: Page | Locator): Locator {
  return scope.getByRole('link', { name: t('common.backHome'), exact: true });
}
