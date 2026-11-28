/**
 * Pure judges for the accessibility checks. The browser collects raw numbers
 * and strings (see collect.ts); these functions decide pass or fail.
 * No imports: no Playwright, no src/, no Node built-ins.
 */

export type Rgb = readonly [number, number, number];
export type Rgba = readonly [number, number, number, number];

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ControlSample {
  /** Accessible name. */
  readonly name: string;
  readonly box: Box;
  /** Nearest Set_Panel, Rest_Panel, Paused_Panel or Confirm_Dialog, or null. */
  readonly group: string | null;
  readonly topmostAtCentre: boolean;
}

export interface TextSample {
  readonly text: string;
  readonly fontSizePx: number;
  readonly fontWeight: number;
  /** Computed colour, rgb() or rgba(). */
  readonly color: string;
  /** Computed background colours from the element up to html, nearest first. */
  readonly backgrounds: readonly { readonly color: string; readonly image: string }[];
}

export interface ClipSample {
  readonly text: string;
  readonly textOverflow: string;
  readonly lineClamp: string;
  /** The element and each ancestor whose overflow on an axis is hidden or clip. */
  readonly clippers: readonly {
    readonly scrollW: number;
    readonly clientW: number;
    readonly scrollH: number;
    readonly clientH: number;
    readonly overflowX: string;
    readonly overflowY: string;
  }[];
}

export interface ControlLook {
  /** Visible text, whitespace collapsed. */
  readonly text: string;
  /** A key per visible svg. */
  readonly icons: readonly string[];
  readonly borderWidthPx: number;
  readonly borderStyle: string;
}

const clamp255 = (n: number): number => Math.min(255, Math.max(0, n));

function channel(token: string): number | null {
  const t = token.trim();
  if (t === '') return null;
  const value = t.endsWith('%') ? (Number(t.slice(0, -1)) * 255) / 100 : Number(t);
  return Number.isFinite(value) ? clamp255(value) : null;
}

function alphaOf(token: string): number | null {
  const t = token.trim();
  if (t === '') return null;
  const value = t.endsWith('%') ? Number(t.slice(0, -1)) / 100 : Number(t);
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : null;
}

/** Parses rgb(), rgba(), #rrggbb (and #rgb) and "transparent". Null when unknown. */
export function parseCssColor(text: string): Rgba | null {
  const s = text.trim().toLowerCase();
  if (s === 'transparent') return [0, 0, 0, 0];

  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
  if (hex) {
    const h = hex[1] as string;
    const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
      1,
    ];
  }

  const fn = /^rgba?\(([^)]*)\)$/.exec(s);
  if (!fn) return null;
  const body = (fn[1] as string).trim();
  let parts: string[];
  let alphaToken: string | undefined;
  if (body.includes(',')) {
    const items = body.split(',');
    parts = items.slice(0, 3);
    alphaToken = items[3];
    if (items.length !== 3 && items.length !== 4) return null;
  } else {
    const [colors, alpha] = body.split('/');
    parts = (colors as string).trim().split(/\s+/);
    alphaToken = alpha;
    if (parts.length !== 3) return null;
  }
  const rgb = parts.map(channel);
  if (rgb.some((v) => v === null)) return null;
  const a = alphaToken === undefined ? 1 : alphaOf(alphaToken);
  if (a === null) return null;
  return [rgb[0] as number, rgb[1] as number, rgb[2] as number, a];
}

/** Alpha compositing of `fg` over the opaque `bg`, per channel. */
export function blendOver(fg: Rgba, bg: Rgb): Rgb {
  const a = fg[3];
  return [
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a),
  ];
}

function luminance(c: Rgb): number {
  const lin = (v: number): number => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
}

/** WCAG 2.1 contrast ratio, unrounded. Symmetric. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** 3 for large text (24 px, or 18.66 px at weight 700 or more), else 4.5. */
export function requiredTextRatio(fontSizePx: number, fontWeight: number): 4.5 | 3 {
  return fontSizePx >= 24 || (fontSizePx >= 18.66 && fontWeight >= 700) ? 3 : 4.5;
}

/** First fully opaque background colour, nearest first; null if a gradient or image comes first, or none exists. */
export function effectiveBackground(backgrounds: TextSample['backgrounds']): Rgb | null {
  for (const layer of backgrounds) {
    const image = layer.image.trim().toLowerCase();
    if (image !== '' && image !== 'none') return null;
    const color = parseCssColor(layer.color);
    if (color !== null && color[3] === 1) return [color[0], color[1], color[2]];
  }
  return null;
}

/** Texts below their required ratio. `ratio` is null when there is no Effective_Background or the colour is unreadable. */
export function contrastFailures(
  samples: readonly TextSample[],
): { text: string; ratio: number | null; required: number }[] {
  const failures: { text: string; ratio: number | null; required: number }[] = [];
  for (const sample of samples) {
    const required = requiredTextRatio(sample.fontSizePx, sample.fontWeight);
    const bg = effectiveBackground(sample.backgrounds);
    const fg = parseCssColor(sample.color);
    if (bg === null || fg === null) {
      failures.push({ text: sample.text, ratio: null, required });
      continue;
    }
    const ratio = contrastRatio(blendOver(fg, bg), bg);
    if (ratio < required) failures.push({ text: sample.text, ratio, required });
  }
  return failures;
}

/** Controls whose box is narrower or lower than `min` CSS px. */
export function targetFailures(
  controls: readonly ControlSample[],
  min = 44,
): { name: string; width: number; height: number }[] {
  return controls
    .filter((c) => c.box.width < min || c.box.height < min)
    .map((c) => ({ name: c.name, width: c.box.width, height: c.box.height }));
}

/** Shortest horizontal or vertical distance between two boxes; negative when they overlap. */
export function boxDistance(a: Box, b: Box): number {
  const dx = Math.max(a.x - (b.x + b.width), b.x - (a.x + a.width));
  const dy = Math.max(a.y - (b.y + b.height), b.y - (a.y + a.height));
  if (dx < 0 && dy < 0) return Math.max(dx, dy);
  if (dx >= 0 && dy >= 0) return Math.min(dx, dy);
  return dx >= 0 ? dx : dy;
}

/** Pairs in the same non-null group that are closer than `min` CSS px or overlap. */
export function spacingFailures(
  controls: readonly ControlSample[],
  min = 8,
): { a: string; b: string; distance: number }[] {
  const failures: { a: string; b: string; distance: number }[] = [];
  for (let i = 0; i < controls.length; i += 1) {
    const first = controls[i] as ControlSample;
    if (first.group === null) continue;
    for (let j = i + 1; j < controls.length; j += 1) {
      const second = controls[j] as ControlSample;
      if (second.group !== first.group) continue;
      const distance = boxDistance(first.box, second.box);
      if (distance < min) failures.push({ a: first.name, b: second.name, distance });
    }
  }
  return failures;
}

/** True when the two boxes intersect by more than `tolerance` in both width and height. */
export function overlapsBeyond(a: Box, b: Box, tolerance = 1): boolean {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > tolerance && h > tolerance;
}

const noClamp = (value: string): boolean => {
  const v = value.trim().toLowerCase();
  return v === '' || v === 'none' || v === 'normal';
};

const clips = (overflow: string): boolean => overflow === 'hidden' || overflow === 'clip';

/** Texts that are cut off: ellipsis, a line clamp, or a clipping box smaller than its content. */
export function clipFailures(samples: readonly ClipSample[]): string[] {
  return samples
    .filter(
      (s) =>
        s.textOverflow.trim().toLowerCase() === 'ellipsis' ||
        !noClamp(s.lineClamp) ||
        s.clippers.some(
          (c) =>
            (clips(c.overflowX) && c.scrollW > c.clientW) ||
            (clips(c.overflowY) && c.scrollH > c.clientH),
        ),
    )
    .map((s) => s.text);
}

/** Keys whose large-text size is under twice the base size, less `tolerancePx`, or that are missing from `large`. */
export function fontScaleFailures(
  base: readonly { key: string; px: number }[],
  large: readonly { key: string; px: number }[],
  tolerancePx = 1,
): string[] {
  const largeByKey = new Map(large.map((e) => [e.key, e.px] as const));
  return base
    .filter((e) => {
      const px = largeByKey.get(e.key);
      return px === undefined || px < 2 * e.px - tolerancePx;
    })
    .map((e) => e.key);
}

function sameIcons(a: readonly string[], b: readonly string[]): boolean {
  const sa = [...new Set(a)].sort();
  const sb = [...new Set(b)].sort();
  return sa.length === sb.length && sa.every((v, i) => v === sb[i]);
}

/** True when text, shown icons, or border width (by 1 CSS px or more) differ. */
export function pressedLookDiffers(a: ControlLook, b: ControlLook): boolean {
  return (
    a.text !== b.text ||
    !sameIcons(a.icons, b.icons) ||
    Math.abs(a.borderWidthPx - b.borderWidthPx) >= 1
  );
}

/** True when border style, shown icons or text differ between the enabled and disabled look. */
export function disabledLookDiffers(enabled: ControlLook, disabled: ControlLook): boolean {
  return (
    enabled.borderStyle !== disabled.borderStyle ||
    !sameIcons(enabled.icons, disabled.icons) ||
    enabled.text !== disabled.text
  );
}

/** True for a clock text such as "0:05" or "12:30". */
export function isMmSs(text: string): boolean {
  return /^(?:0|[1-9]\d*):[0-5]\d$/.test(text);
}
