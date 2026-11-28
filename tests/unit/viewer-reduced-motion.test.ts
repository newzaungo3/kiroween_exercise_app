import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  createViewerController,
  type FrameOutput,
  type SceneInfo,
  type ViewerController,
} from '../../src/viewer/logic/controller';
import { computeFraming, type Framing } from '../../src/viewer/logic/framing';
import type { Vec3 } from '../../src/viewer/logic/geometry-types';
import {
  cameraPosition,
  clampOrbit,
  presetElevationDeg,
  rotateBy,
  tiltBy,
  zoomBy,
  type CameraPreset,
  type Orbit,
} from '../../src/viewer/logic/orbit';

const fovDeg = 40;
const near = 0.05;

const scenes: readonly SceneInfo[] = [
  {
    clipDuration: 2.27,
    standingBounds: { min: { x: -0.3, y: 0, z: -0.2 }, max: { x: 0.3, y: 1.78, z: 0.2 } },
    motionBounds: { min: { x: -0.4, y: 0, z: -0.45 }, max: { x: 0.4, y: 1.78, z: 0.35 } },
  },
  {
    clipDuration: 1,
    standingBounds: { min: { x: -0.25, y: 0, z: -0.15 }, max: { x: 0.25, y: 1.6, z: 0.15 } },
    motionBounds: { min: { x: -0.5, y: 0, z: -0.8 }, max: { x: 0.5, y: 1.6, z: 0.6 } },
  },
  {
    clipDuration: 4.5,
    standingBounds: { min: { x: -0.35, y: 0, z: -0.25 }, max: { x: 0.35, y: 1.9, z: 0.25 } },
    motionBounds: { min: { x: -0.6, y: 0, z: -0.5 }, max: { x: 0.6, y: 1.9, z: 0.5 } },
  },
];

const sceneArb = fc.constantFrom(...scenes);
const aspectArb = fc.double({ min: 0.4, max: 3, noNaN: true });

const dtArb: fc.Arbitrary<number> = fc.oneof(
  { arbitrary: fc.integer({ min: 1, max: 40 }), weight: 4 },
  { arbitrary: fc.integer({ min: 41, max: 700 }), weight: 2 },
  { arbitrary: fc.integer({ min: 701, max: 5_000 }), weight: 1 },
);

type Input =
  | { readonly kind: 'frame'; readonly dtMs: number }
  | { readonly kind: 'visibility'; readonly dtMs: number; readonly pageHidden: boolean; readonly inView: boolean }
  | { readonly kind: 'aspect'; readonly dtMs: number; readonly aspect: number }
  | { readonly kind: 'pointerUp'; readonly dtMs: number; readonly id: number };

const inputArb: fc.Arbitrary<Input> = fc.oneof(
  { arbitrary: fc.record({ kind: fc.constant('frame' as const), dtMs: dtArb }), weight: 6 },
  {
    arbitrary: fc.record({
      kind: fc.constant('visibility' as const),
      dtMs: dtArb,
      pageHidden: fc.boolean(),
      inView: fc.boolean(),
    }),
    weight: 2,
  },
  { arbitrary: fc.record({ kind: fc.constant('aspect' as const), dtMs: dtArb, aspect: aspectArb }), weight: 2 },
  {
    arbitrary: fc.record({ kind: fc.constant('pointerUp' as const), dtMs: dtArb, id: fc.integer({ min: 1, max: 3 }) }),
    weight: 1,
  },
);

function reducedViewer(scene: SceneInfo, aspect: number, sceneAt: number): ViewerController {
  const controller = createViewerController({ reducedMotion: true, fovDeg, near });
  controller.setRequestFrame(() => undefined);
  controller.setScene(scene, aspect, sceneAt);
  return controller;
}

function framingFor(scene: SceneInfo, aspect: number): Framing {
  return computeFraming({
    standingBounds: scene.standingBounds,
    motionBounds: scene.motionBounds,
    aspect,
    fovDeg,
    near,
  });
}

const requiredPresetAzimuthDeg: { readonly [P in CameraPreset]: number } = { front: 0, side: 90, back: 180 };
const zoomInFactor = 0.8;
const positionTolerance = 1e-6;

function presetView(preset: CameraPreset, framing: Framing): Orbit {
  return clampOrbit(
    {
      azimuthDeg: requiredPresetAzimuthDeg[preset],
      elevationDeg: presetElevationDeg,
      distance: framing.presetDistance[preset],
    },
    framing.limits,
  );
}

function orbitShown(output: FrameOutput): Orbit {
  const dx = output.cameraPosition.x - output.target.x;
  const dy = output.cameraPosition.y - output.target.y;
  const dz = output.cameraPosition.z - output.target.z;
  const distance = Math.hypot(dx, dy, dz);
  const toDeg = 180 / Math.PI;
  return {
    azimuthDeg: Math.atan2(dx, dz) * toDeg,
    elevationDeg: Math.asin(dy / distance) * toDeg,
    distance,
  };
}

function expectSamePosition(actual: Vec3, expected: Vec3): void {
  expect(Math.abs(actual.x - expected.x)).toBeLessThanOrEqual(positionTolerance);
  expect(Math.abs(actual.y - expected.y)).toBeLessThanOrEqual(positionTolerance);
  expect(Math.abs(actual.z - expected.z)).toBeLessThanOrEqual(positionTolerance);
}

type CameraButton =
  | { readonly kind: 'preset'; readonly preset: CameraPreset }
  | { readonly kind: 'rotate'; readonly deltaDeg: 45 | -45 }
  | { readonly kind: 'tilt'; readonly deltaDeg: 15 | -15 }
  | { readonly kind: 'zoom'; readonly direction: 'in' | 'out' };

const cameraButtonArb: fc.Arbitrary<CameraButton> = fc.oneof(
  fc.record({ kind: fc.constant('preset' as const), preset: fc.constantFrom<CameraPreset>('front', 'side', 'back') }),
  fc.record({ kind: fc.constant('rotate' as const), deltaDeg: fc.constantFrom<45 | -45>(45, -45) }),
  fc.record({ kind: fc.constant('tilt' as const), deltaDeg: fc.constantFrom<15 | -15>(15, -15) }),
  fc.record({ kind: fc.constant('zoom' as const), direction: fc.constantFrom<'in' | 'out'>('in', 'out') }),
);

function pressButton(c: ViewerController, button: CameraButton, now: number): void {
  switch (button.kind) {
    case 'preset':
      c.goToPreset(button.preset, now);
      return;
    case 'rotate':
      c.rotate(button.deltaDeg, now);
      return;
    case 'tilt':
      c.tilt(button.deltaDeg, now);
      return;
    case 'zoom':
      c.zoom(button.direction, now);
      return;
  }
}

function buttonTarget(button: CameraButton, from: Orbit, framing: Framing): Orbit {
  switch (button.kind) {
    case 'preset':
      return presetView(button.preset, framing);
    case 'rotate':
      return rotateBy(from, button.deltaDeg, framing.limits);
    case 'tilt':
      return tiltBy(from, button.deltaDeg, framing.limits);
    case 'zoom':
      return zoomBy(from, button.direction === 'in' ? zoomInFactor : 1 / zoomInFactor, framing.limits);
  }
}

describe('Viewer under the Reduced_Motion_Preference', () => {
  // Feature: accessibility-pass, Property 1: A reduced-motion Viewer never moves on its own
  // **Validates: Requirements 1.3, 1.5, 1.6**
  it('a Coach under reduced motion never moves by itself', () => {
    fc.assert(
      fc.property(
        sceneArb,
        aspectArb,
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.array(inputArb, { maxLength: 80 }),
        (scene, startAspect, sceneAt, inputs) => {
          const controller = reducedViewer(scene, startAspect, sceneAt);
          expect(controller.getSnapshot().playing).toBe(false);

          let aspect = startAspect;
          const first = controller.frame(sceneAt);
          expect(first.clipTime).toBe(0);
          expect(first.keepDrawing).toBe(false);
          const framing0 = framingFor(scene, aspect);
          expectSamePosition(first.cameraPosition, cameraPosition(presetView('front', framing0), framing0.target));

          let now = sceneAt;
          for (const input of inputs) {
            now += input.dtMs;
            switch (input.kind) {
              case 'frame': {
                const out = controller.frame(now);
                expect(out.clipTime).toBe(0);
                expect(out.keepDrawing).toBe(false);
                const framing = framingFor(scene, aspect);
                expectSamePosition(out.cameraPosition, cameraPosition(presetView('front', framing), framing.target));
                break;
              }
              case 'visibility':
                controller.setVisibility({ pageHidden: input.pageHidden, inView: input.inView });
                break;
              case 'aspect':
                aspect = input.aspect;
                controller.setAspect(input.aspect);
                break;
              case 'pointerUp':
                controller.pointerUp(input.id);
                break;
            }
            expect(controller.getSnapshot().playing).toBe(false);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: accessibility-pass, Property 1: A reduced-motion Viewer never moves on its own
  // **Validates: Requirements 1.3, 1.5, 1.6**
  it('a Camera_Control under reduced motion lands on the very next frame', () => {
    fc.assert(
      fc.property(
        sceneArb,
        aspectArb,
        fc.integer({ min: 0, max: 1_000_000 }),
        cameraButtonArb,
        dtArb,
        (scene, aspect, sceneAt, button, pressDelayMs) => {
          const controller = reducedViewer(scene, aspect, sceneAt);
          const rest = controller.frame(sceneAt);
          const framing = framingFor(scene, aspect);
          const expectedView = buttonTarget(button, orbitShown(rest), framing);
          const expectedPosition = cameraPosition(expectedView, framing.target);

          const pressAt = sceneAt + pressDelayMs;
          pressButton(controller, button, pressAt);
          const next = controller.frame(pressAt);
          expectSamePosition(next.cameraPosition, expectedPosition);
          expectSamePosition(next.target, framing.target);
          expect(next.clipTime).toBe(0);
          expect(next.keepDrawing).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
  });
});
