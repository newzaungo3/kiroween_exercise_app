/**
 * In-page collectors for the accessibility checks. Each collector is one
 * page.evaluate (or locator.evaluate) that returns plain data typed with the
 * measure.ts types. Nothing here judges: measure.ts and the specs do.
 *
 * Shared selection rules (see createKit):
 * - An Interactive_Element matches INTERACTIVE_SELECTOR; the Viewer's drag
 *   surface ([data-viewer-stage]) is never one.
 * - Visible: rendered, not inside [aria-hidden="true"], not inside [inert],
 *   visibility not hidden, and a box wider and taller than 1 CSS px.
 * - While a dialog[open] exists, collectors look only inside it. Live regions
 *   and animations are page-wide.
 */
import type { Locator, Page } from '@playwright/test';
import type { ClipSample, ControlLook, ControlSample, TextSample } from './measure';

/**
 * Builds the in-page helpers. It is serialised with toString() and rebuilt in
 * the browser, so it must be self-contained: no imports, no outer variables.
 */
function createKit() {
  const INTERACTIVE_SELECTOR =
    'a[href], button, input, select, textarea, summary, [role=button], [role=link], [tabindex]:not([tabindex="-1"])';

  const collapse = (s: string | null | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim();

  const isVisible = (el: Element): boolean => {
    if (el.closest('[aria-hidden="true"]') !== null || el.closest('[inert]') !== null) return false;
    if (el.getClientRects().length === 0) return false;
    if (getComputedStyle(el).visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };

  /** The open modal dialog, else the document body. */
  const scopeRoot = (): Element => document.querySelector('dialog[open]') ?? document.body;

  const interactive = (): HTMLElement[] =>
    Array.from(scopeRoot().querySelectorAll<HTMLElement>(INTERACTIVE_SELECTOR)).filter(
      (el) => el.closest('[data-viewer-stage]') === null && isVisible(el),
    );

  const textOf = (el: Node): string => {
    if (el.nodeType === Node.TEXT_NODE) return el.textContent ?? '';
    if (!(el instanceof Element)) return '';
    if (el.getAttribute('aria-hidden') === 'true') return '';
    if (el instanceof HTMLImageElement) return el.alt;
    let out = '';
    el.childNodes.forEach((child) => {
      out += ` ${textOf(child)} `;
    });
    return out;
  };

  const nameOf = (el: HTMLElement): string => {
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy !== null) {
      const text = collapse(
        labelledBy
          .split(/\s+/)
          .map((id) => {
            const target = document.getElementById(id);
            return target === null ? '' : textOf(target);
          })
          .join(' '),
      );
      if (text !== '') return text;
    }
    const label = collapse(el.getAttribute('aria-label'));
    if (label !== '') return label;
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
      const fromLabels = collapse(Array.from(el.labels ?? []).map((l) => textOf(l)).join(' '));
      if (fromLabels !== '') return fromLabels;
      if (el instanceof HTMLInputElement && (el.type === 'button' || el.type === 'submit') && el.value !== '') {
        return collapse(el.value);
      }
    }
    const content = collapse(textOf(el));
    if (content !== '') return content;
    return collapse(el.getAttribute('title')) || collapse(el.getAttribute('placeholder'));
  };

  const boxOf = (el: Element): { x: number; y: number; width: number; height: number } => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  };

  /** Computed backgrounds from `start` up to html, nearest first. */
  const backgroundsFrom = (start: Element | null): { color: string; image: string }[] => {
    const layers: { color: string; image: string }[] = [];
    for (let el = start; el !== null; el = el.parentElement) {
      const cs = getComputedStyle(el);
      layers.push({ color: cs.backgroundColor, image: cs.backgroundImage });
    }
    return layers;
  };

  const groupOf = (el: Element): string | null => {
    if (el.closest('dialog') !== null) return 'confirm-dialog';
    const section = el.closest('section[aria-labelledby]');
    if (section === null) return null;
    const id = section.getAttribute('aria-labelledby');
    if (id === 'set-heading') return 'set-panel';
    if (id === 'rest-heading') return 'rest-panel';
    if (id === 'paused-heading') return 'paused-panel';
    return null;
  };

  /** Visible elements of the scope that own at least one non-blank text node. */
  const textElements = (): { el: Element; text: string }[] => {
    const found: { el: Element; text: string }[] = [];
    const walker = document.createTreeWalker(scopeRoot(), NodeFilter.SHOW_ELEMENT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const el = node as Element;
      const tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE') continue;
      let own = '';
      el.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) own += child.textContent ?? '';
      });
      const text = collapse(own);
      if (text === '' || !isVisible(el)) continue;
      found.push({ el, text });
    }
    return found;
  };

  const hash = (s: string): string => {
    let h = 5381;
    for (let i = 0; i < s.length; i += 1) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(16);
  };

  const lookOf = (el: HTMLElement): { text: string; icons: string[]; borderWidthPx: number; borderStyle: string } => {
    const cs = getComputedStyle(el);
    const icons = Array.from(el.querySelectorAll('svg'))
      .filter((svg) => svg.getClientRects().length > 0 && getComputedStyle(svg).display !== 'none')
      .map((svg) => hash(svg.outerHTML));
    return {
      text: collapse(el.innerText),
      icons,
      borderWidthPx: parseFloat(cs.borderTopWidth) || 0,
      borderStyle: cs.borderTopStyle,
    };
  };

  return {
    interactive,
    nameOf,
    boxOf,
    backgroundsFrom,
    groupOf,
    textElements,
    lookOf,
    isVisible,
    collapse,
    textOf,
  };
}

type Kit = ReturnType<typeof createKit>;

const KIT_SOURCE = createKit.toString();

export async function collectControls(page: Page): Promise<ControlSample[]> {
  return page.evaluate((source) => {
    const kit = new Function(`return (${source})()`)() as Kit;
    return kit.interactive().map((el) => {
      const box = kit.boxOf(el);
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return {
        name: kit.nameOf(el),
        box,
        group: kit.groupOf(el),
        topmostAtCentre: top !== null && (top === el || el.contains(top)),
      };
    });
  }, KIT_SOURCE);
}

export interface NameFact {
  readonly tag: string;
  readonly name: string;
  /** Visible text outside aria-hidden content, whitespace collapsed. */
  readonly visibleText: string;
  readonly href: string | null;
  readonly type: string | null;
  /** svg or img descendants that assistive technology can reach. */
  readonly exposedIcons: number;
  readonly ariaPressed: string | null;
  readonly ariaDisabled: string | null;
  readonly disabled: boolean;
  readonly hasLabelledBy: boolean;
  /** Text of the associated <label>, collapsed (text fields only). */
  readonly labelText: string | null;
  readonly selector: string;
}

/** The facts the name checks judge, one per visible Interactive_Element. */
export async function collectNameFacts(page: Page): Promise<NameFact[]> {
  return page.evaluate((source) => {
    const kit = new Function(`return (${source})()`)() as Kit;
    return kit.interactive().map((el) => {
      const isField = el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;
      const labels = isField ? Array.from(el.labels ?? []) : [];
      const exposedIcons = Array.from(el.querySelectorAll('svg, img')).filter(
        (icon) => icon.closest('[aria-hidden="true"]') === null,
      ).length;
      return {
        tag: el.tagName.toLowerCase(),
        name: kit.nameOf(el),
        visibleText: isField ? '' : kit.collapse(kit.textOf(el)),
        href: el.getAttribute('href'),
        type: el.getAttribute('type'),
        exposedIcons,
        ariaPressed: el.getAttribute('aria-pressed'),
        ariaDisabled: el.getAttribute('aria-disabled'),
        disabled: el.hasAttribute('disabled'),
        hasLabelledBy: el.hasAttribute('aria-labelledby'),
        labelText: isField ? kit.collapse(labels.map((l) => kit.textOf(l)).join(' ')) : null,
        selector: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}`,
      };
    });
  }, KIT_SOURCE);
}

export async function collectTexts(page: Page): Promise<TextSample[]> {
  return page.evaluate((source) => {
    const kit = new Function(`return (${source})()`)() as Kit;
    return kit.textElements().map(({ el, text }) => {
      const cs = getComputedStyle(el);
      return {
        text,
        fontSizePx: parseFloat(cs.fontSize),
        fontWeight: Number(cs.fontWeight) || 400,
        color: cs.color,
        backgrounds: kit.backgroundsFrom(el),
      };
    });
  }, KIT_SOURCE);
}

export async function collectClips(page: Page): Promise<ClipSample[]> {
  return page.evaluate((source) => {
    const kit = new Function(`return (${source})()`)() as Kit;
    const cuts = (v: string): boolean => v === 'hidden' || v === 'clip';
    return kit.textElements().map(({ el, text }) => {
      const own = getComputedStyle(el);
      const clippers: ClipSample['clippers'][number][] = [];
      for (let node: Element | null = el; node !== null; node = node.parentElement) {
        const cs = getComputedStyle(node);
        if (!cuts(cs.overflowX) && !cuts(cs.overflowY)) continue;
        clippers.push({
          scrollW: node.scrollWidth,
          clientW: node.clientWidth,
          scrollH: node.scrollHeight,
          clientH: node.clientHeight,
          overflowX: cs.overflowX,
          overflowY: cs.overflowY,
        });
      }
      const clamp =
        // webkitLineClamp is missing from some DOM typings; read it through the style declaration.
        (own as CSSStyleDeclaration & { webkitLineClamp?: string }).webkitLineClamp ??
        own.getPropertyValue('-webkit-line-clamp');
      return { text, textOverflow: own.textOverflow, lineClamp: clamp, clippers };
    });
  }, KIT_SOURCE);
}

/** The text of every live region on the page, in document order, empty ones included. */
export async function collectLiveTexts(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLElement>(
        '[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"]',
      ),
    ).map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()),
  );
}

/** One line per CSS animation or transition that is running or pending. */
export async function collectRunningAnimations(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === 'running' || a.pending)
      .map((a) => {
        const name =
          'animationName' in a
            ? String((a as Animation & { animationName: string }).animationName) // CSSAnimation
            : 'transitionProperty' in a
              ? String((a as Animation & { transitionProperty: string }).transitionProperty) // CSSTransition
              : a.id;
        return `${name}:${a.playState}`;
      }),
  );
}

export async function collectControlLook(locator: Locator): Promise<ControlLook> {
  return locator.evaluate((el, source) => {
    const kit = new Function(`return (${source})()`)() as Kit;
    return kit.lookOf(el as HTMLElement);
  }, KIT_SOURCE);
}

/**
 * For every visible control with a `disabled` attribute: its look while
 * disabled and its look with `disabled` removed. All inside one synchronous
 * evaluate, so no React render runs between the reads; `disabled` is restored.
 */
export async function collectDisabledLooks(
  page: Page,
): Promise<{ name: string; enabled: ControlLook; disabled: ControlLook }[]> {
  return page.evaluate((source) => {
    const kit = new Function(`return (${source})()`)() as Kit;
    const results: { name: string; enabled: ControlLook; disabled: ControlLook }[] = [];
    // A disabled control is not focusable, so the selector must not depend on it; list by attribute.
    const disabledControls = Array.from(
      document.querySelectorAll<HTMLElement>(
        'button[disabled], input[disabled], select[disabled], textarea[disabled]',
      ),
    ).filter((el) => {
      const root = document.querySelector('dialog[open]');
      return (root === null || root.contains(el)) && kit.isVisible(el) && el.closest('[data-viewer-stage]') === null;
    });
    for (const el of disabledControls) {
      const name = kit.nameOf(el);
      const disabled = kit.lookOf(el);
      el.removeAttribute('disabled');
      try {
        const enabled = kit.lookOf(el);
        results.push({ name, enabled, disabled });
      } finally {
        el.setAttribute('disabled', '');
      }
    }
    return results;
  }, KIT_SOURCE);
}

/** The focused look of one element. The caller focuses it first. */
export async function collectFocusRing(
  locator: Locator,
): Promise<{ widthPx: number; style: string; color: string; parentBackgrounds: TextSample['backgrounds'] }> {
  return locator.evaluate((el, source) => {
    const kit = new Function(`return (${source})()`)() as Kit;
    const cs = getComputedStyle(el);
    return {
      widthPx: parseFloat(cs.outlineWidth) || 0,
      style: cs.outlineStyle,
      color: cs.outlineColor,
      parentBackgrounds: kit.backgroundsFrom(el.parentElement),
    };
  }, KIT_SOURCE);
}

/** Placeholder texts of visible text fields, with the colour of their ::placeholder. */
export async function collectPlaceholders(page: Page): Promise<TextSample[]> {
  return page.evaluate((source) => {
    const kit = new Function(`return (${source})()`)() as Kit;
    return kit
      .interactive()
      .filter(
        (el): el is HTMLInputElement | HTMLTextAreaElement =>
          (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.placeholder !== '',
      )
      .map((el) => {
        const cs = getComputedStyle(el, '::placeholder');
        const own = getComputedStyle(el);
        return {
          text: `${el.placeholder} (placeholder)`,
          fontSizePx: parseFloat(own.fontSize),
          fontWeight: Number(own.fontWeight) || 400,
          color: cs.color,
          backgrounds: kit.backgroundsFrom(el),
        };
      });
  }, KIT_SOURCE);
}

export interface SurfaceSample {
  readonly name: string;
  readonly kind: 'button' | 'field';
  readonly borderWidthPx: number;
  readonly borderStyle: string;
  readonly borderColor: string;
  /** The control's own background colour (may be translucent or transparent). */
  readonly fill: string;
  readonly fillImage: string;
  readonly parentBackgrounds: TextSample['backgrounds'];
}

/** Border, fill and the parent's backgrounds of every visible button and text field. */
export async function collectSurfaces(page: Page): Promise<SurfaceSample[]> {
  return page.evaluate((source) => {
    const kit = new Function(`return (${source})()`)() as Kit;
    const textTypes = ['text', 'search', 'email', 'url', 'tel', 'password', 'number', ''];
    const out: SurfaceSample[] = [];
    for (const el of kit.interactive()) {
      let kind: 'button' | 'field' | null = null;
      if (el instanceof HTMLButtonElement) kind = 'button';
      else if (el instanceof HTMLTextAreaElement) kind = 'field';
      else if (el instanceof HTMLInputElement) {
        if (el.type === 'button' || el.type === 'submit') kind = 'button';
        else if (textTypes.includes(el.type)) kind = 'field';
      }
      if (kind === null) continue;
      const cs = getComputedStyle(el);
      out.push({
        name: kit.nameOf(el),
        kind,
        borderWidthPx: parseFloat(cs.borderTopWidth) || 0,
        borderStyle: cs.borderTopStyle,
        borderColor: cs.borderTopColor,
        fill: cs.backgroundColor,
        fillImage: cs.backgroundImage,
        parentBackgrounds: kit.backgroundsFrom(el.parentElement),
      });
    }
    return out;
  }, KIT_SOURCE);
}

/** Marks every visible, enabled Interactive_Element with data-a11y-index and returns their names. */
export async function markFocusable(page: Page): Promise<string[]> {
  return page.evaluate((source) => {
    const kit = new Function(`return (${source})()`)() as Kit;
    document.querySelectorAll('[data-a11y-index]').forEach((e) => e.removeAttribute('data-a11y-index'));
    const names: string[] = [];
    for (const el of kit.interactive()) {
      if (el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true') continue;
      el.setAttribute('data-a11y-index', String(names.length));
      names.push(kit.nameOf(el));
    }
    return names;
  }, KIT_SOURCE);
}
