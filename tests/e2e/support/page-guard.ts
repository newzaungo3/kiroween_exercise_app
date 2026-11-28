/**
 * Records, from the moment it is created, every uncaught page error and every
 * network request to an origin other than the Site's own. Create it before the
 * first `page.goto`. It imports only Playwright types, so the Unit_Suite can
 * test `isForeignRequest` without a browser.
 */
import type { Page } from '@playwright/test';

/**
 * Whether `url` is a network request to an origin other than `siteOrigin`.
 * `data:` and `blob:` URLs are resolved inside the browser and send nothing,
 * so they are never foreign. A URL that does not parse counts as foreign.
 */
export function isForeignRequest(url: string, siteOrigin: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return true;
  }
  if (parsed.protocol === 'data:' || parsed.protocol === 'blob:') return false;
  return parsed.origin !== siteOrigin;
}

export interface PageGuard {
  /**
   * One line per problem since the guard started, oldest first:
   * `uncaught page error: <message>` or `request to another origin: <METHOD> <url>`.
   */
  problems(): readonly string[];
}

/** Starts recording on `page`. Throws when `baseURL` is undefined. */
export function guardPage(page: Page, baseURL: string | undefined): PageGuard {
  if (baseURL === undefined) {
    throw new Error('guardPage: baseURL is undefined; set `use.baseURL` in playwright.config.ts.');
  }
  const siteOrigin = new URL(baseURL).origin;
  const recorded: string[] = [];

  page.on('pageerror', (error) => {
    recorded.push(`uncaught page error: ${error.message}`);
  });
  page.on('request', (request) => {
    if (isForeignRequest(request.url(), siteOrigin)) {
      recorded.push(`request to another origin: ${request.method()} ${request.url()}`);
    }
  });

  return { problems: () => [...recorded] };
}
