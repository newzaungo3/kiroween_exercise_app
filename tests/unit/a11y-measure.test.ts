import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  blendOver,
  contrastFailures,
  contrastRatio,
  effectiveBackground,
  parseCssColor,
  type Rgb,
  type TextSample,
} from '../e2e/support/measure';

import { contrastRatio as referenceRatio } from './support/color';

const runs = { numRuns: 200 };

const channelArb = fc.integer({ min: 0, max: 255 });
const rgbArb: fc.Arbitrary<Rgb> = fc.tuple(channelArb, channelArb, channelArb);
const alphaArb = fc.double({ min: 0, max: 1, noNaN: true });

const hex2 = (n: number): string => n.toString(16).padStart(2, '0');
const toHex = (c: Rgb, upper: boolean): string => {
  const text = `#${hex2(c[0])}${hex2(c[1])}${hex2(c[2])}`;
  return upper ? text.toUpperCase() : text;
};

/** An opaque colour as text in one of the accepted forms, with its channels. */
const colourTextArb = fc
  .tuple(rgbArb, fc.constantFrom('hex', 'HEX', 'rgb', 'rgb-space', 'rgba'))
  .map(([c, form]): { c: Rgb; text: string } => {
    switch (form) {
      case 'hex':
        return { c, text: toHex(c, false) };
      case 'HEX':
        return { c, text: toHex(c, true) };
      case 'rgb':
        return { c, text: `rgb(${c[0]}, ${c[1]}, ${c[2]})` };
      case 'rgb-space':
        return { c, text: `rgb(${c[0]} ${c[1]} ${c[2]})` };
      default:
        return { c, text: `rgba(${c[0]}, ${c[1]}, ${c[2]}, 1)` };
    }
  });

const parseOpaque = (text: string): Rgb => {
  const parsed = parseCssColor(text);
  if (parsed === null) throw new Error(`Unparsed colour ${text}`);
  return [parsed[0], parsed[1], parsed[2]];
};

describe('contrast is judged by the WCAG formula', () => {
  // Feature: accessibility-pass, Property 3: Contrast is judged by the WCAG formula
  // **Validates: Requirements 6.1, 6.2**
  it('parsed colour text gives the same channels and the WCAG ratio', () => {
    fc.assert(
      fc.property(colourTextArb, colourTextArb, (a, b) => {
        const pa = parseOpaque(a.text);
        const pb = parseOpaque(b.text);
        expect(pa).toEqual(a.c);
        expect(pb).toEqual(b.c);
        const expected = referenceRatio(toHex(a.c, false), toHex(b.c, false));
        expect(contrastRatio(pa, pb)).toBeCloseTo(expected, 9);
      }),
      runs,
    );
  });

  // Feature: accessibility-pass, Property 3: Contrast is judged by the WCAG formula
  // **Validates: Requirements 6.1, 6.2**
  it('the ratio is symmetric and lies in [1, 21]', () => {
    fc.assert(
      fc.property(rgbArb, rgbArb, (a, b) => {
        const ratio = contrastRatio(a, b);
        expect(ratio).toBe(contrastRatio(b, a));
        expect(ratio).toBeGreaterThanOrEqual(1);
        expect(ratio).toBeLessThanOrEqual(21 + 1e-9);
      }),
      runs,
    );
  });

  // Feature: accessibility-pass, Property 3: Contrast is judged by the WCAG formula
  // **Validates: Requirements 6.1, 6.2**
  it('equal colours have a ratio of exactly 1', () => {
    fc.assert(
      fc.property(rgbArb, (c) => {
        expect(contrastRatio(c, [c[0], c[1], c[2]])).toBe(1);
      }),
      runs,
    );
  });

  // Feature: accessibility-pass, Property 3: Contrast is judged by the WCAG formula
  // **Validates: Requirements 6.1, 6.2**
  it('different colours have a ratio above 1', () => {
    fc.assert(
      fc.property(rgbArb, rgbArb, (a, b) => {
        fc.pre(a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2]);
        expect(contrastRatio(a, b)).toBeGreaterThan(1);
      }),
      runs,
    );
  });

  // Feature: accessibility-pass, Property 3: Contrast is judged by the WCAG formula
  // **Validates: Requirements 6.1, 6.2**
  it('blendOver mixes each channel as a times foreground plus (1 - a) times background', () => {
    fc.assert(
      fc.property(rgbArb, alphaArb, rgbArb, (fg, a, bg) => {
        const out = blendOver([fg[0], fg[1], fg[2], a], bg);
        for (const i of [0, 1, 2] as const) {
          expect(out[i]).toBeCloseTo(a * fg[i] + (1 - a) * bg[i], 9);
        }
      }),
      runs,
    );
  });

  // Feature: accessibility-pass, Property 3: Contrast is judged by the WCAG formula
  // **Validates: Requirements 6.1, 6.2**
  it('blendOver returns the foreground at alpha 1 and the background at alpha 0', () => {
    fc.assert(
      fc.property(rgbArb, rgbArb, (fg, bg) => {
        expect(blendOver([fg[0], fg[1], fg[2], 1], bg)).toEqual(fg);
        expect(blendOver([fg[0], fg[1], fg[2], 0], bg)).toEqual(bg);
      }),
      runs,
    );
  });

  it('4.49:1 fails a 4.5:1 requirement', () => {
    // Grey on white: #767676 gives 4.54:1, #777777 gives 4.48:1 (just under 4.5).
    const white = '#ffffff';
    const failing = contrastFailures([
      {
        text: 'almost',
        fontSizePx: 16,
        fontWeight: 400,
        color: 'rgb(119, 119, 119)',
        backgrounds: [{ color: white, image: 'none' }],
      },
    ]);
    expect(failing).toHaveLength(1);
    expect(failing[0]?.required).toBe(4.5);
    expect(failing[0]?.ratio).toBeGreaterThan(4.4);
    expect(failing[0]?.ratio).toBeLessThan(4.5);

    const passing = contrastFailures([
      {
        text: 'enough',
        fontSizePx: 16,
        fontWeight: 400,
        color: 'rgb(118, 118, 118)',
        backgrounds: [{ color: white, image: 'none' }],
      },
    ]);
    expect(passing).toEqual([]);
  });
});

type Layer = TextSample['backgrounds'][number];

/** One ancestor background, with the colour it paints when it is fully opaque. */
type LayerCase =
  | { kind: 'transparent'; layer: Layer }
  | { kind: 'semi'; layer: Layer }
  | { kind: 'opaque'; layer: Layer; c: Rgb }
  | { kind: 'image'; layer: Layer };

const noImageArb = fc.constantFrom('none', '');
const imageArb = fc.constantFrom(
  'linear-gradient(rgb(0, 0, 0), rgb(255, 255, 255))',
  'radial-gradient(circle, #123456, #abcdef)',
  'url("https://example.test/moon.png")',
);

const layerCaseArb: fc.Arbitrary<LayerCase> = fc.oneof(
  noImageArb.map((image): LayerCase => ({ kind: 'transparent', layer: { color: 'rgba(0, 0, 0, 0)', image } })),
  fc
    .tuple(rgbArb, fc.integer({ min: 0, max: 99 }), noImageArb)
    .map(
      ([c, a, image]): LayerCase => ({
        kind: 'semi',
        layer: { color: `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a / 100})`, image },
      }),
    ),
  fc
    .tuple(colourTextArb, noImageArb)
    .map(([t, image]): LayerCase => ({ kind: 'opaque', layer: { color: t.text, image }, c: t.c })),
  fc
    .tuple(fc.oneof(colourTextArb.map((t) => t.text), fc.constant('rgba(0, 0, 0, 0)')), imageArb)
    .map(([color, image]): LayerCase => ({ kind: 'image', layer: { color, image } })),
);

const layersArb = fc.array(layerCaseArb, { minLength: 0, maxLength: 8 });

/** The first opaque colour before any image, computed from the generator's own tags. */
const expectedBackground = (cases: readonly LayerCase[]): Rgb | null => {
  for (const item of cases) {
    if (item.kind === 'image') return null;
    if (item.kind === 'opaque') return item.c;
  }
  return null;
};

const sampleOf = (cases: readonly LayerCase[], color: string): TextSample => ({
  text: 'sample',
  fontSizePx: 16,
  fontWeight: 400,
  color,
  backgrounds: cases.map((item) => item.layer),
});

describe('the Effective_Background is the nearest opaque colour', () => {
  // Feature: accessibility-pass, Property 4: The Effective_Background is the nearest opaque colour
  // **Validates: Requirements 6.1, 6.4**
  it('effectiveBackground is the first opaque colour before any gradient or image, else null', () => {
    fc.assert(
      fc.property(layersArb, (cases) => {
        expect(effectiveBackground(cases.map((item) => item.layer))).toEqual(expectedBackground(cases));
      }),
      runs,
    );
  });

  // Feature: accessibility-pass, Property 4: The Effective_Background is the nearest opaque colour
  // **Validates: Requirements 6.1, 6.4**
  it('contrastFailures reports a null background as missing, not as a ratio', () => {
    fc.assert(
      fc.property(layersArb, colourTextArb, (cases, fg) => {
        fc.pre(expectedBackground(cases) === null);
        const failures = contrastFailures([sampleOf(cases, fg.text)]);
        expect(failures).toHaveLength(1);
        expect(failures[0]?.ratio).toBeNull();
        expect(failures[0]?.text).toBe('sample');
      }),
      runs,
    );
  });

  // Feature: accessibility-pass, Property 4: The Effective_Background is the nearest opaque colour
  // **Validates: Requirements 6.1, 6.4**
  it('contrastFailures measures against the nearest opaque colour when one exists', () => {
    fc.assert(
      fc.property(layersArb, colourTextArb, (cases, fg) => {
        const bg = expectedBackground(cases);
        fc.pre(bg !== null);
        const failures = contrastFailures([sampleOf(cases, fg.text)]);
        for (const failure of failures) {
          expect(failure.ratio).not.toBeNull();
          expect(failure.ratio).toBeCloseTo(contrastRatio(fg.c, bg as Rgb), 9);
        }
      }),
      runs,
    );
  });
});

import {
  boxDistance,
  overlapsBeyond,
  spacingFailures,
  targetFailures,
  type Box,
  type ControlSample,
} from '../e2e/support/measure';

const boxArb: fc.Arbitrary<Box> = fc.record({
  x: fc.integer({ min: -50, max: 150 }),
  y: fc.integer({ min: -50, max: 150 }),
  width: fc.integer({ min: 1, max: 100 }),
  height: fc.integer({ min: 1, max: 100 }),
});

/** Overlap in both axes by more than `by`, worked out from the box edges. */
const intersectsBy = (a: Box, b: Box, by: number): boolean => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > by && h > by;
};

const groupArb = fc.constantFrom<string | null>(null, 'set', 'rest');

const controlsArb: fc.Arbitrary<ControlSample[]> = fc
  .array(fc.tuple(boxArb, groupArb), { minLength: 0, maxLength: 8 })
  .map((items) =>
    items.map(([box, group], i): ControlSample => ({
      name: `control ${i}`,
      box,
      group,
      topmostAtCentre: true,
    })),
  );

describe('Touch_Target size and spacing judges are correct', () => {
  // Feature: accessibility-pass, Property 5: Touch_Target size and spacing judges are correct
  // **Validates: Requirements 4.3, 5.1, 5.3**
  it('targetFailures lists exactly the controls under the minimum in width or height', () => {
    fc.assert(
      fc.property(controlsArb, fc.integer({ min: 1, max: 100 }), (controls, min) => {
        const expected = controls
          .filter((c) => c.box.width < min || c.box.height < min)
          .map((c) => c.name);
        expect(targetFailures(controls, min).map((f) => f.name)).toEqual(expected);
      }),
      { numRuns: 200 },
    );
  });

  // Feature: accessibility-pass, Property 5: Touch_Target size and spacing judges are correct
  // **Validates: Requirements 4.3, 5.1, 5.3**
  it('boxDistance is negative exactly when the boxes overlap, and symmetric', () => {
    fc.assert(
      fc.property(boxArb, boxArb, (a, b) => {
        const distance = boxDistance(a, b);
        expect(distance < 0).toBe(intersectsBy(a, b, 0));
        expect(boxDistance(b, a)).toBe(distance);
      }),
      { numRuns: 300 },
    );
  });

  // Feature: accessibility-pass, Property 5: Touch_Target size and spacing judges are correct
  // **Validates: Requirements 4.3, 5.1, 5.3**
  it('spacingFailures lists exactly the pairs in one non-null group closer than the minimum', () => {
    fc.assert(
      fc.property(controlsArb, fc.integer({ min: 1, max: 20 }), (controls, min) => {
        const expected: string[] = [];
        controls.forEach((first, i) => {
          controls.slice(i + 1).forEach((second) => {
            if (first.group !== null && first.group === second.group && boxDistance(first.box, second.box) < min) {
              expected.push(`${first.name}|${second.name}`);
            }
          });
        });
        const actual = spacingFailures(controls, min).map((f) => `${f.a}|${f.b}`);
        expect(actual).toEqual(expected);
      }),
      { numRuns: 200 },
    );
  });

  // Feature: accessibility-pass, Property 5: Touch_Target size and spacing judges are correct
  // **Validates: Requirements 4.3, 5.1, 5.3**
  it('overlapsBeyond is true exactly when the boxes intersect by more than the tolerance in both axes', () => {
    fc.assert(
      fc.property(boxArb, boxArb, fc.integer({ min: 0, max: 5 }), (a, b, tolerance) => {
        expect(overlapsBeyond(a, b, tolerance)).toBe(intersectsBy(a, b, tolerance));
        expect(overlapsBeyond(b, a, tolerance)).toBe(overlapsBeyond(a, b, tolerance));
      }),
      { numRuns: 200 },
    );
  });

  it('a 44 × 44 CSS px Touch_Target passes', () => {
    const control: ControlSample = {
      name: 'Confirm Set',
      box: { x: 0, y: 0, width: 44, height: 44 },
      group: 'set',
      topmostAtCentre: true,
    };
    expect(targetFailures([control])).toEqual([]);
  });

  it('two buttons 7 CSS px apart in one Set_Panel fail', () => {
    const first: ControlSample = {
      name: 'Confirm Set',
      box: { x: 0, y: 0, width: 100, height: 48 },
      group: 'Set_Panel',
      topmostAtCentre: true,
    };
    const second: ControlSample = {
      name: 'Skip Set',
      box: { x: 107, y: 0, width: 100, height: 48 },
      group: 'Set_Panel',
      topmostAtCentre: true,
    };
    const failures = spacingFailures([first, second]);
    expect(failures).toHaveLength(1);
    expect(failures[0]?.distance).toBe(7);
  });
});

import { isMmSs, requiredTextRatio } from '../e2e/support/measure';

/** Sizes on both sides of the 18.66 and 24 CSS px thresholds, plus arbitrary ones. */
const fontSizeArb = fc.oneof(
  fc.constantFrom(0, 12, 16, 18, 18.65, 18.66, 18.67, 19, 23.99, 24, 24.01, 32, 48),
  fc.double({ min: 0, max: 60, noNaN: true }),
);
const fontWeightArb = fc.oneof(
  fc.constantFrom(100, 400, 600, 699, 700, 701, 800, 900),
  fc.integer({ min: 100, max: 900 }),
);

/** Valid m:ss text, built from a minute count and a seconds count. */
const validMmSsArb = fc
  .tuple(fc.integer({ min: 0, max: 999 }), fc.integer({ min: 0, max: 59 }))
  .map(([m, s]) => `${m}:${String(s).padStart(2, '0')}`);

/** Text near the m:ss form: valid, one-digit or three-digit seconds, padded minutes, or free text. */
const clockTextArb = fc.oneof(
  validMmSsArb,
  fc.tuple(fc.integer({ min: 0, max: 99 }), fc.integer({ min: 0, max: 9 })).map(([m, s]) => `${m}:${s}`),
  fc.tuple(fc.integer({ min: 0, max: 99 }), fc.integer({ min: 60, max: 99 })).map(([m, s]) => `${m}:${s}`),
  fc.tuple(fc.integer({ min: 0, max: 9 }), fc.integer({ min: 0, max: 59 })).map(([m, s]) => `0${m}:${String(s).padStart(2, '0')}`),
  fc.string({ unit: fc.constantFrom('0', '1', '5', '9', ':', ' ', 'a'), maxLength: 8 }),
);

/** The m:ss rule written out by parts: minutes without a leading zero, two-digit seconds under 60. */
const expectedMmSs = (text: string): boolean => {
  const parts = text.split(':');
  if (parts.length !== 2) return false;
  const [minutes, seconds] = parts as [string, string];
  if (!/^[0-9]+$/.test(minutes) || !/^[0-9]{2}$/.test(seconds)) return false;
  if (minutes.length > 1 && minutes.startsWith('0')) return false;
  return Number(seconds) < 60;
};

describe('the required text ratio follows the size threshold', () => {
  // Feature: accessibility-pass, Property 7: The required text ratio follows the size threshold
  // **Validates: Requirements 3.4, 6.1, 6.2**
  it('requiredTextRatio is 3 for 24 px or larger, or 18.66 px at weight 700 or more, else 4.5', () => {
    fc.assert(
      fc.property(fontSizeArb, fontWeightArb, (size, weight) => {
        const large = size >= 24 || (size >= 18.66 && weight >= 700);
        expect(requiredTextRatio(size, weight)).toBe(large ? 3 : 4.5);
      }),
      runs,
    );
  });

  // Feature: accessibility-pass, Property 7: The required text ratio follows the size threshold
  // **Validates: Requirements 3.4, 6.1, 6.2**
  it('isMmSs accepts a string exactly when it is m:ss with seconds under 60', () => {
    fc.assert(
      fc.property(clockTextArb, (text) => {
        expect(isMmSs(text)).toBe(expectedMmSs(text));
      }),
      runs,
    );
  });

  // Feature: accessibility-pass, Property 7: The required text ratio follows the size threshold
  // **Validates: Requirements 3.4, 6.1, 6.2**
  it('isMmSs accepts every generated valid m:ss text', () => {
    fc.assert(
      fc.property(validMmSsArb, (text) => {
        expect(isMmSs(text)).toBe(true);
      }),
      runs,
    );
  });

  it('0:30 and 1:05 are clock text', () => {
    expect(isMmSs('0:30')).toBe(true);
    expect(isMmSs('1:05')).toBe(true);
  });

  it('00:30, 1:5 and 1:60 are not clock text', () => {
    expect(isMmSs('00:30')).toBe(false);
    expect(isMmSs('1:5')).toBe(false);
    expect(isMmSs('1:60')).toBe(false);
  });
});
