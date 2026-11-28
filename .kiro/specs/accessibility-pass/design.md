# Design Document: Accessibility Pass

## Overview

This design covers ticket `13-accessibility-pass`. Most accessibility rules already hold screen by screen. This ticket closes the remaining gaps in app code, then adds Site-wide checks so a later change cannot quietly break a rule.

App code changes:

1. **Reduced motion, Site-wide.** One `prefers-reduced-motion: reduce` rule in `src/app/globals.css` switches off every CSS animation, CSS transition and smooth scroll. The Viewer reads the preference straight from `matchMedia` when it creates its controller, so the server-rendered `false` can never start the Demo_Clip (Requirement 1.4).
2. **The Set_Finished_Region.** A second polite live region on the Workout_Screen. It announces once that a seconds Set reached its target, decided by a pure Set_Finished_Rule over consecutive Workout_Views (Requirements 3.7, 3.8).
3. **State without colour.** The Crypt shows one state word per option and a check mark on pressed equip and preview buttons. Every disabled button gets a dashed border. The rep field ties its invalid text to the field (Requirement 7).
4. **Names and focus.** The rep field is labelled by its visible legend. The Side Camera_Preset button names the Coach's left side. Text fields get the shared focus indicator (Requirements 2, 6.7).
5. **Left and right.** Gravestone Lean gets five Instruction_Steps that match the `stretch_side_reach` clip. The side Still_Image alt text names the Coach's left side. A Side_Note appears on every Exercise_Detail_Screen whose text uses a Side_Word (Requirement 8).

Test and repository changes:

6. **Audit_States module** `tests/e2e/support/audit-states.ts`. It builds every Audit_State from the shared screen list and the Catalog and reaches each Workout state through the Workout_Screen's own controls and Playwright's clock.
7. **Site-wide E2E checks** over every Audit_State: the Accessibility_Scan with `@axe-core/playwright` 4.14.1, reduced motion, names and landmarks, reflow at the Large_Text_Setting, Touch_Targets, rendered contrast, focus indicators, pressed and disabled looks, and the Workout announcements.
8. **Pure measurement helpers** in `tests/e2e/support/measure.ts`. They hold no Playwright code, so the Unit_Suite tests them with properties. The browser only collects raw numbers and strings. Node judges them.
9. **The Accessibility_Checklist** `docs/accessibility-check.md`, its Unit_Suite check, the `readme.md` link and the structure steering update.

**ADR check.** No conflict with ADR 0001: every check runs at the Phone_Viewport and the Laptop_Viewport, and reflow also runs at the Narrow_Viewport. No conflict with ADR 0002: nothing new is stored and nothing is sent; `@axe-core/playwright` runs only in the E2E_Suite and a test proves the Build holds none of it. No conflict with ADR 0003: no GLB changes; the Gravestone Lean text changes to match the clip. No conflict with ADR 0004: the real-phone check is a Builder step recorded in the checklist.

**Requirements change to hand back.** Requirement 7.5 asks every History_Entry to show the number of skipped Sets. The stored `WorkoutRecord` (`src/progress-store/types.ts`) holds only `id`, `routineId`, `finishedAt`, `outcome` and `candyEarned`, and this ticket stores nothing new. The user chose: **the History_Entry keeps showing the Workout outcome as a word (completed, partial or abandoned), and the skipped-Sets count stays on the Summary_Panel only.** Requirement 7.5 needs its History_Entry clause reduced to the outcome word. This design follows that decision. The requirements document was not edited here.

**Earlier rules this ticket changes, stated openly:**

- Gravestone Lean Instruction_Steps (ticket 05) and the side Still_Image alt text (ticket 03). Requirement 11.9 allows both.
- The Crypt option row (ticket 11) shows one state word. An equipped Unlocked option used to show both "Unlocked" and "Equipped" and now shows only "Equipped". No earlier test asserts the old pair; `tests/e2e/the-crypt.spec.ts` checks only the Price and the hidden-by note.
- Disabled buttons in the Workout panels and Viewer controls change from a colour-only look to a dashed border.
- The Viewer controller reads the Reduced_Motion_Preference from `matchMedia` at creation, not from the hook value of that render. The behaviour is the same in every case the earlier specs tested.

### Design decisions at a glance

| Decision | Choice | Main reason |
|---|---|---|
| Site-wide reduced motion | `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; } }` in `globals.css` | One rule that later components cannot forget (Requirement 1.1, 1.2). `animation: none` leaves no animation object at all, so `getAnimations()` is empty rather than "finished" |
| Requirement 1.4 (server says `false`) | `createViewerController({ reducedMotion: readReducedMotion(), … })`, where `readReducedMotion()` calls `matchMedia` at that moment | The controller exists only after the WebGL2 probe effect, so it is always created on the client after hydration. Reading `matchMedia` there does not depend on when React switches the hook from server to client value |
| Live region for a finished seconds Set | A second region, the Set_Finished_Region (`role="status"`, visually hidden), next to the Workout_Live_Region | The Workout_Live_Region keeps its rule "changes exactly once per panel change" (Requirement 3.2). The finished note is a separate event inside one panel |
| When the finished note fires | Pure `setFinishedOf(previous, next)`: both views `exercising` at the same position with a seconds timer, `previous.remainingMs > 0` and `next.remainingMs <= 0` | A resume after a pause has a `paused` previous view, so it never fires again (Requirement 3.8) |
| Pressed look on Crypt buttons | A check mark SVG (`aria-hidden`) shown only while `aria-pressed="true"`, as on the Playback_Speed buttons | Icon difference is one of the three allowed non-colour differences (Requirement 7.1) |
| Disabled look | `border-style: dashed` on every `:disabled` button rule (Panels, Viewer controls; the Crypt already has it) | One measurable non-colour difference for every disabled control (Requirement 7.6) |
| Crypt state words | Pure `optionStateWord(state)` gives exactly one of `locked`, `unlocked`, `equipped`, `previewed` | Requirement 7.2; testable without a DOM |
| Side_Note decision | Pure `mentionsSide(texts)` in `src/ui/exercises/sides.ts`, used by the Server Component | The note is prerendered HTML in every Viewer state (Requirement 8.6) |
| Side_Rule check | Test-only `sideRuleBreaks(text)` in `tests/unit/support/side-words.ts` | The rule under test is written once, independently of the screen code |
| Accessibility rule engine | `@axe-core/playwright` **4.14.1** (latest on npm at design time; depends on `axe-core ~4.14.1`), dev dependency, pinned | Requirement 9.1; it catches missing names and broken ARIA that hand-written checks miss |
| Scan exclusion | Only `[data-viewer-stage]`, the Viewer_Area's drag surface, a new data attribute on the existing stage `div` | Requirement 9.9; a stable selector that names the canvas holder only |
| Measurement split | Browser code collects raw facts. Pure Node functions in `tests/e2e/support/measure.ts` judge them | The judging logic gets property tests in the Unit_Suite (no DOM there: `vitest.config.mts` runs `environment: 'node'`) |
| Pressed-state check | Click the control to flip its state, collect a Control_Look before and after, compare with `pressedLookDiffers` | Text and icons are React-rendered, so only a real state change shows the real difference |
| Disabled-state check | In one synchronous `evaluate`, read the Control_Look, remove `disabled`, read again, put `disabled` back | No React render runs between the reads, so the page is left unchanged; border style is a CSS-only difference |
| Workout states | Playwright clock installed before `goto`, then the Workout_Screen's own buttons and `clock.fastForward` | Requirement 9.4; the same method as `tests/e2e/support/workout.ts` |
| Narrow_Viewport | `page.setViewportSize({ width: 320, height: 640 })` inside the `phone` project | No third project, so the other specs keep their run time |
| Large_Text_Setting | `page.addStyleTag({ content: 'html { font-size: 200% !important; }' })` after load, then `document.fonts.ready` | The method `tests/e2e/layout.spec.ts` already uses |
| History skipped count | Not shown; see "Requirements change to hand back" | User decision; no schema change |

### Research findings

- **`@axe-core/playwright` version.** `npm view @axe-core/playwright` gave version 4.14.1, a dependency on `axe-core ~4.14.1` and a peer dependency on `playwright-core >= 1.0.0`, which `@playwright/test` 1.65.0 already brings in. The package is pinned as `"@axe-core/playwright": "4.14.1"`. `axe-core` arrives through the lockfile only.
- **AxeBuilder API.** `new AxeBuilder({ page }).withTags([...]).exclude(selector).analyze()` returns `{ violations }`, and each violation lists `id`, `impact` and `nodes[].target` ([axe-core Playwright README](https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright)). The WCAG 2.1 A and AA tags are `wcag2a`, `wcag2aa`, `wcag21a` and `wcag21aa` ([axe-core rule tags](https://github.com/dequelabs/axe-core/blob/develop/doc/API.md#axe-core-tags)). Content was rephrased for compliance with licensing restrictions.
- **`document.getAnimations()`** returns every CSS animation and CSS transition object of the document that is running or not yet finished ([MDN: Document.getAnimations()](https://developer.mozilla.org/en-US/docs/Web/API/Document/getAnimations)). With `animation: none` and `transition: none` no object exists, so the list is empty. Content was rephrased for compliance with licensing restrictions.
- **`role="timer"`** has an implicit `aria-live` of `off`, so assistive technology does not read the countdown by itself ([WAI-ARIA 1.2: timer](https://www.w3.org/TR/wai-aria-1.2/#timer)). `role="status"` has an implicit `aria-live` of `polite`. The live-region checks therefore treat `[aria-live]`, `[role=status]`, `[role=alert]` and `[role=log]` as live regions. Content was rephrased for compliance with licensing restrictions.
- **Contrast.** WCAG 2.1 defines relative luminance and the 4.5:1 and 3:1 thresholds, with "large text" at 18 pt (24 CSS px) or 14 pt bold (18.66 CSS px) ([WCAG 2.1, 1.4.3 and 1.4.11](https://www.w3.org/TR/WCAG21/#contrast-minimum)). `tests/unit/support/color.ts` already implements the luminance formula for `#rrggbb`. The new `measure.ts` adds `rgb()`/`rgba()` parsing and alpha blending for computed styles. Content was rephrased for compliance with licensing restrictions.
- **Playwright reduced motion.** `page.emulateMedia({ reducedMotion: 'reduce' })` sets the media feature for the page and can be changed while the page is open, which fires the `change` event on the `MediaQueryList` ([Playwright: page.emulateMedia](https://playwright.dev/docs/api/class-page#page-emulate-media)). Content was rephrased for compliance with licensing restrictions.
- **Playwright clock.** `page.clock.install()` before `goto`, then `fastForward`, controls `setInterval` and `performance.now()` in the page. The existing helpers in `tests/e2e/support/workout.ts` use exactly this, so Workout states are reached without real waiting. CSS animations run on the document timeline, so the "1 second later" animation check waits real time with `page.waitForTimeout(1000)`.
- **Repository facts.** `useViewerEnvironment` returns `reducedMotion: false` on the server and during hydration. `ViewerIsland` creates the controller in a `useMemo` keyed on `attempt`, which is `null` until the WebGL2 probe effect has run. `tests/unit/source-rules.test.ts` already has a CSS declaration parser (`cssDeclarations`) and a root font-size scanner; the new font-size rule reuses the parser. `tests/unit/support/celebration.ts` has a Screen_Driver over `runReducer` that the Set_Finished_Rule property reuses. Every `:disabled` rule outside the Crypt changes only colours today. The Crypt equip and preview buttons show pressed state by fill only. Gravestone Lean has four Instruction_Steps today.

Not verified here: how VoiceOver and TalkBack read the Set_Finished_Region and the timer on a real phone, and how the reflow looks at the phone's largest system text size. Both are in the Accessibility_Checklist.

## Architecture

### Module view

```mermaid
flowchart TB
  subgraph App["src/ (shipped)"]
    globals["app/globals.css<br/>Site-wide reduced-motion rule<br/>shared focus indicator"]
    strings["ui/strings.ts<br/>new and changed strings"]
    sides["ui/exercises/sides.ts<br/>mentionsSide (pure)"]
    detail["ui/exercises/ExerciseDetailScreen.tsx<br/>Side_Note"]
    finishedRule["ui/workout/finished-rule.ts<br/>setFinishedOf (pure)"]
    finishedHook["ui/workout/useSetFinishedNote.ts"]
    workout["ui/workout/WorkoutScreen.tsx<br/>Set_Finished_Region"]
    setPanel["ui/workout/SetPanel.tsx<br/>rep field label and description"]
    cryptState["ui/crypt/option-state.ts<br/>optionStateWord (pure)"]
    optionRow["ui/crypt/OptionRow.tsx<br/>state word, PressedMark"]
    rm["viewer/browser/reduced-motion.ts<br/>readReducedMotion"]
    island["viewer/ViewerIsland.tsx<br/>data-viewer-stage"]
    camera["viewer/controls/CameraControls.tsx<br/>Side preset name"]
    catalog["catalog/exercises.ts<br/>Gravestone Lean step5"]
  end
  subgraph Tests["tests/ (not shipped)"]
    measure["e2e/support/measure.ts<br/>pure judging helpers"]
    audit["e2e/support/audit-states.ts<br/>Audit_States"]
    collect["e2e/support/collect.ts<br/>in-page collectors"]
    specs["e2e/a11y-*.spec.ts"]
    sideWords["unit/support/side-words.ts<br/>sideRuleBreaks"]
    checklistCheck["unit/support/checklist.ts<br/>missingChecklistParts"]
    unit["unit/*.test.ts"]
  end
  detail --> sides
  detail --> strings
  workout --> finishedHook --> finishedRule
  optionRow --> cryptState
  island --> rm
  specs --> audit --> collect
  specs --> measure
  unit --> measure
  unit --> sideWords
  unit --> checklistCheck
  audit -. reads .-> catalog
```

Rules that hold unchanged: the Workout_Engine imports no React, Three.js, storage or UI and gains nothing; `runReducer` keeps its actions and outputs; the Progress_Store and its Schema_Version 4 are unchanged; `src/ui/workout/` imports no Progress code; the UI reaches the Viewer only through `@/viewer/ViewerIsland`; only `tokens.ts` holds colour literals; all user-facing text comes from `src/ui/strings.ts`. New: no file under `src/` imports `@axe-core/playwright` or `axe-core`; `tests/e2e/support/measure.ts` imports nothing from Playwright or `src/`.

### Files after this ticket

```
src/
├── app/globals.css                         # changed: reduced-motion rule, focus indicator for fields
├── catalog/exercises.ts                    # changed: Gravestone Lean step5
├── ui/
│   ├── strings.ts                          # changed: see "Strings_Module additions and changes"
│   ├── crypt/
│   │   ├── option-state.ts                 # new: optionStateWord
│   │   ├── PressedMark.tsx                 # new: check mark SVG, aria-hidden
│   │   ├── OptionRow.tsx                   # changed
│   │   └── CryptScreen.module.css          # changed: .pressedMark, .stateWord
│   ├── exercises/
│   │   ├── sides.ts                        # new: mentionsSide
│   │   ├── ExerciseDetailScreen.tsx        # changed: Side_Note
│   │   └── ExerciseDetailScreen.module.css # changed: .sideNote
│   └── workout/
│       ├── finished-rule.ts                # new: setFinishedOf, finishedNoteReducer
│       ├── useSetFinishedNote.ts           # new
│       ├── WorkoutScreen.tsx               # changed: Set_Finished_Region
│       ├── SetPanel.tsx                    # changed: rep field label and description
│       └── Panels.module.css               # changed: dashed disabled border
└── viewer/
    ├── browser/reduced-motion.ts           # new: readReducedMotion
    ├── ViewerIsland.tsx                    # changed: controller reads readReducedMotion; data-viewer-stage
    ├── controls/CameraControls.tsx         # changed: Side preset aria-label
    └── controls/controls.module.css        # changed: dashed disabled border
tests/
├── e2e/
│   ├── support/
│   │   ├── audit-states.ts                 # new: Audit_States
│   │   ├── collect.ts                      # new: in-page collectors (page.evaluate bodies)
│   │   └── measure.ts                      # new: pure judging helpers
│   ├── a11y-scan.spec.ts                   # new: Requirement 9
│   ├── a11y-motion.spec.ts                 # new: Requirement 1
│   ├── a11y-names.spec.ts                  # new: Requirement 2
│   ├── a11y-workout-announce.spec.ts       # new: Requirement 3
│   ├── a11y-reflow.spec.ts                 # new: Requirement 4
│   ├── a11y-targets.spec.ts                # new: Requirement 5
│   ├── a11y-contrast.spec.ts               # new: Requirement 6
│   ├── a11y-state.spec.ts                  # new: Requirement 7
│   ├── a11y-sides.spec.ts                  # new: Requirement 8.4–8.7
│   └── build-output.spec.ts                # new: Requirement 9.10
└── unit/
    ├── support/side-words.ts               # new
    ├── support/checklist.ts                # new
    ├── a11y-measure.test.ts                # new: properties over measure.ts
    ├── side-rule.test.ts                   # new: Requirement 8.1–8.3, 8.8, 8.9
    ├── set-finished-rule.test.ts           # new: Requirement 3.7, 3.8
    ├── crypt-state-word.test.ts            # new: Requirement 7.2
    ├── accessibility-checklist.test.ts     # new: Requirement 10.5–10.7, 10.11
    ├── viewer-reduced-motion.test.ts       # new: Requirement 1.3, 1.5
    ├── theme.test.ts                       # changed: added token pairs
    ├── source-rules.test.ts                # changed: relative font sizes, no axe in src
    └── repository-rules.test.ts            # changed: axe dev dependency pinned
docs/accessibility-check.md                 # new: Accessibility_Checklist
readme.md                                   # changed: link to the checklist
.kiro/steering/structure.md                 # changed: Current state
package.json, package-lock.json             # changed: @axe-core/playwright 4.14.1
```

### A seconds Set reaches its target

```mermaid
sequenceDiagram
  participant Tick as useWorkoutRun tick (250 ms)
  participant Screen as WorkoutScreen
  participant Rule as setFinishedOf
  participant Live as Workout_Live_Region
  participant Done as Set_Finished_Region
  Tick->>Screen: view (exercising, position 9, remainingMs 240)
  Screen->>Rule: (previous, view)
  Rule-->>Screen: null
  Tick->>Screen: view (exercising, position 9, remainingMs 0)
  Screen->>Rule: (previous, view)
  Rule-->>Screen: position 9
  Screen->>Done: "Time is up for Gravestone Lean, Set 1 of 1. …"
  Note over Live: unchanged (same panel key set-9)
  Screen->>Screen: user pauses → panel key "paused"
  Screen->>Done: "" (note belongs to set-9)
  Screen->>Live: "Workout paused."
  Screen->>Screen: user resumes → panel key set-9
  Screen->>Rule: (paused view, exercising view at 0)
  Rule-->>Screen: null (previous not exercising)
  Screen->>Live: "Workout resumed. Set 1 of 1: Gravestone Lean"
```

### How a Site-wide check runs

```mermaid
flowchart LR
  A["auditStates()<br/>from screens.ts + Catalog"] --> B["for each Audit_State × viewport<br/>one named test"]
  B --> C["state.open(page)<br/>seed → clock → goto → controls"]
  C --> D["waitForAuditState<br/>expected element visible ≤ 10 s<br/>no Loading_State<br/>fonts ready"]
  D --> E["collect*(page)<br/>raw numbers and strings"]
  E --> F["measure.ts<br/>pure judges"]
  F --> G["expect(failures).toEqual([])<br/>message names state, viewport, element"]
```

## Components and Interfaces

### Site-wide reduced motion (`src/app/globals.css`)

Added at the end of the file:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
```

The earlier per-component rules stay (Requirement 11.9). With the preference on, nothing on the Site depends on an animation event: the Candy_Burst ends on its 1,200 ms UI timer, the Bonus_Moment starts in its `still` stage (`firstBonusStage(true)`), and the Loading art and Decorations have no end handlers. Base styles already show every element in its final state (the lantern has no base opacity; the Candy pieces are `display: none` under the preference). The Site has no script-started scrolling today; the `scroll-behavior` rule covers later code and anchor jumps (Requirement 1.2).

The rule is a CSS media query, so the browser applies a changed preference at once with no reload (Requirement 1.9).

With the preference off nothing changes: Decorations, the Loading art, the Candy_Burst and the Bonus_Moment keep their keyframes (Requirement 1.10).

### Reduced motion in the Viewer (`src/viewer/browser/reduced-motion.ts`, `ViewerIsland.tsx`)

```ts
/** The Reduced_Motion_Preference right now. False when matchMedia is missing. Client only. */
export function readReducedMotion(): boolean {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
```

`ViewerIsland` changes the controller memo to:

```ts
const controller = useMemo<ViewerController | null>(
  () =>
    attempt === null || attempt === 0
      ? null
      : createViewerController({ reducedMotion: readReducedMotion(), fovDeg: cameraFovDeg, near: cameraNearM }),
  [attempt],
);
```

Why this resolves Requirement 1.4:

- `attempt` is `null` in the `checking` phase, which is the server render and the hydration render. It leaves `null` only through `dispatch({ type: 'webgl', … })` in a `useEffect`, so the memo body first runs on the client after hydration.
- At that moment `readReducedMotion()` asks the browser directly. It does not depend on whether React has already switched `useSyncExternalStore` from the server snapshot.
- Scene3D mounts only when a controller exists, and `createPlayback(duration, true)` starts with `playing: false` and `clipTime: 0`. No frame of the Demo_Clip can play before the preference is known.
- Each new attempt, and each new `ViewerIsland` (a new Exercise, the Workout_Screen's keyed `CoachViewer`, the Crypt_Screen), creates a new controller and reads the preference again, so a changed preference applies to every Viewer that starts after the change (Requirement 1.9). A Viewer already showing keeps the value it was created with, as the earlier specs define.

The controller itself is unchanged: under the preference the camera moves only on a gesture or a Camera_Control, with no inertia and no auto-rotate, and every Camera_Control lands in one frame (Requirement 1.5). With `playing: false`, no tween and no gesture, `keepDrawing` is false after the first frame, so the Render_Loop draws nothing more (Requirement 1.6).

`useViewerEnvironment` keeps returning `reducedMotion`; the island no longer passes it to the controller. Its earlier tests are unchanged.

The stage `div` gains `data-viewer-stage` so the Accessibility_Scan can exclude the drag surface by a stable selector. Nothing else in the island changes.

### Set_Finished_Rule (`src/ui/workout/finished-rule.ts`, pure)

```ts
import type { WorkoutView } from '@/workout-engine';

/**
 * The 1-based position of the seconds Set whose countdown just reached its
 * target, or null. Fires only when both views are `exercising` at the same
 * position, the timer is a seconds timer, the previous view had time left and
 * the next view has none. A view that follows a `paused` view never fires.
 */
export function setFinishedOf(previous: WorkoutView | null, next: WorkoutView | null): number | null;

/** The note the Set_Finished_Region shows while its panel is shown. */
export interface FinishedNote {
  readonly panelKey: string;
  readonly position: number;
}

export interface FinishedState {
  readonly lastView: WorkoutView | null;
  readonly note: FinishedNote | null;
}

export const initialFinished: FinishedState;

/** Records `view`; sets the note when setFinishedOf fires, keeps it while `panelKey` is the same, drops it otherwise. */
export function finishedReducer(
  state: FinishedState,
  action: { readonly view: WorkoutView | null; readonly panelKey: string },
): FinishedState;
```

Algorithm of `setFinishedOf`: return null unless `previous?.phase === 'exercising'`, `next?.phase === 'exercising'`, `previous.position === next.position`, both timers have `kind === 'seconds'`, `previous.timer.remainingMs > 0` and `next.timer.remainingMs <= 0`. Otherwise return `next.position`.

The rule reads only views, so it needs no special case for a restore: a restored Workout always starts `paused`.

### `useSetFinishedNote` and the Set_Finished_Region

`useSetFinishedNote(view, panelKey): FinishedNote | null` keeps a `useState(initialFinished)` and applies `finishedReducer` during render when `view !== state.lastView`, the same "store information from previous renders" pattern as `useCelebration`. It reads no clock and dispatches no run action.

`WorkoutScreen` adds, right after the Workout_Live_Region:

```tsx
<div role="status" className={styles.visuallyHidden} data-set-finished-region>
  {finishedText}
</div>
```

`finishedText` is `''` unless `note !== null && note.panelKey === key && view?.phase === 'exercising'`. Then it is `format('workout.announce.setFinished', { exercise, number, count })` for the shown Set.

Behaviour against the requirements:

- The text changes once, in the render of the tick that shows `0:00`. The tick runs every 250 ms, so the change comes within 1 second (Requirement 3.7).
- It stays the same on later ticks: the panel key and the note do not change. A confirm or skip changes the key, which clears the text together with the panel change (Requirement 3.7, "no further live-region change").
- A pause changes the key to `paused` and clears the text. The resume brings back key `set-N`, but the note was dropped and `setFinishedOf(paused, exercising)` is null, so nothing is announced again (Requirement 3.8). The Workout_Live_Region announces the resume as before.
- The Workout_Live_Region is untouched, so it still changes exactly once per panel change and never on a tick (Requirements 3.2, 3.5). Opening or closing a Confirm_Dialog changes neither region (Requirement 3.3).
- The visible `workout.set.finished` paragraph in the Set_Panel stays as it is, outside every live region.

### Set_Panel changes (`src/ui/workout/SetPanel.tsx`)

- The `<legend>` gets `id={repsLegendId}` (from `useId`). The input replaces `aria-label` with `aria-labelledby={repsLegendId}`, so the visible label is the field's name (Requirement 2.9).
- The invalid paragraph gets `id={repsInvalidId}`. While invalid, the input carries `aria-invalid="true"` and `aria-describedby={repsInvalidId}`. While valid, `aria-invalid` is `false` (React renders `aria-invalid="false"`) and `aria-describedby` is absent. The invalid text stays inside the existing `role="status"` wrapper (Requirement 7.4).
- The fewer and more rep buttons keep their `aria-label`; the `−` and `+` text becomes `<span aria-hidden="true">−</span>` so only the name is read (Requirement 2.3).
- The timer stays `<p role="timer" aria-label=…>` with `formatCountdown` text, outside every live region (Requirements 3.4, 3.6).

### Crypt option state (`src/ui/crypt/option-state.ts`, `OptionRow.tsx`, `PressedMark.tsx`)

```ts
import type { OptionState } from './offers';

export type OptionStateWord = 'locked' | 'unlocked' | 'equipped' | 'previewed';

/**
 * Exactly one state word: equipped (Owned and equipped), previewed (Locked
 * and previewed), unlocked (Owned, free or Unlocked, not equipped), locked
 * (Locked, not previewed).
 */
export function optionStateWord(state: OptionState): OptionStateWord;
```

`OptionRow` renders, in `rowInfo`: the swatch (unchanged), the name, then one `<span className={styles.stateWord}>` with `t(\`crypt.option.${word}\`)`. Next to it, when `ownership === 'locked'`, the Price text `format('crypt.option.price', …)`; when `ownership === 'free'`, the existing `t('crypt.option.free')`. The separate "Equipped" span and the "Unlocked" ownership text are replaced by the single state word. The Shortfall text stays next to the disabled Unlock button (Requirement 7.3); its value is `unlock.shortBy`, which `offers.ts` already computes as Price minus Candy_Balance.

`PressedMark.tsx` is an inline check mark `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">` drawn with `stroke="currentColor"`. The equip and preview buttons render `{pressed ? <PressedMark className={styles.pressedMark} /> : null}` before their text, so pressed and not pressed differ by a shown icon (Requirement 7.1). The accessible name is still the button text.

### Disabled look and focus indicator (CSS)

- `src/ui/workout/Panels.module.css`: `.button:disabled` adds `border-style: dashed`. `.primary:disabled` keeps its surface fill and inherits the dashed border.
- `src/viewer/controls/controls.module.css`: `.button:disabled` and `.button[aria-pressed='true']:disabled` add `border-style: dashed`.
- `src/ui/crypt/CryptScreen.module.css`: `:disabled` already has `border-style: dashed`; `.pressedMark` sizes the icon (`1.125rem`) and `.stateWord` uses `var(--color-text)` with `font-weight: 700`.
- `src/app/globals.css`: the shared focus rule grows to `a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, summary:focus-visible, [tabindex]:focus-visible`, still `0.1875rem` (3 CSS px) solid `var(--color-focus)`. Module rules that already set the same outline stay.

These changes add only non-colour differences; no colour changes.

### Viewer names (`CameraControls.tsx`, `StillFallback.tsx` through strings)

- The Side Camera_Preset button gets `aria-label={t('viewer.view.side.name')}` ("Side: the Coach's left side"). Its visible text stays `t('viewer.view.side')` ("Side"), and the name starts with it (Requirements 2.2, 8.7). The `presets` table gains an optional `nameId` so only the Side button carries an `aria-label`.
- `viewer.still.side.alt` changes to "The Coach demonstrating {exercise}, seen from the Coach's left side". `StillFallback` is unchanged; it already reads this id.

### Side_Note (`src/ui/exercises/sides.ts`, `ExerciseDetailScreen.tsx`)

```ts
/** True when any text contains "left" or "right" as a whole word, in any letter case. */
export function mentionsSide(texts: readonly string[]): boolean;

/** The texts of an entry that the Side_Rule covers: Instruction_Steps, Cues and Safety_Notes. */
export function sideRuleTexts(entry: ExerciseEntry): readonly string[];
```

Whole word means the characters directly before and after the word are not letters (`(?<!\p{L})(left|right)(?!\p{L})` with the `iu` flags), the same boundary rule as `findAvoidWords`.

`ExerciseDetailScreen` renders, between the "Instruction steps" `h2` and the `<ol>`:

```tsx
{mentionsSide(sideRuleTexts(exercise)) ? (
  <p className={styles.sideNote}>{t('exercise.sideNote')}</p>
) : null}
```

The screen is a Server Component, so the note is in the prerendered HTML and outside the Viewer island, and every Viewer state leaves it alone (Requirements 8.4–8.6). Stretches use the same screen. Today only Gravestone Lean has Side_Words, so only its page shows the note.

### Gravestone Lean content (`src/ui/strings.ts`, `src/catalog/exercises.ts`)

`stepIds` becomes `['…step1', '…step2', '…step3', '…step4', '…step5']`; `target: { seconds: 30 }` and `kind: 'stretch'` are unchanged (Requirement 8.3). The texts are in "Strings_Module additions and changes".

### Audit_States module (`tests/e2e/support/audit-states.ts`)

```ts
import type { Locator, Page } from '@playwright/test';

export type AuditGroup = 'screen' | 'resume' | 'workout' | 'crypt' | 'history' | 'still';

export interface AuditState {
  /** Stable id used in test names, e.g. "screen /exercises/grave-rise" or "workout seconds-set-finished". */
  readonly id: string;
  readonly group: AuditGroup;
  /** True when the state shows a Viewer (waits for ready or fallback). */
  readonly hasViewer: boolean;
  /** True when the state shows a timer. */
  readonly hasTimer: boolean;
  /** Seeds, installs the clock if needed, navigates and drives the controls. Never touches the Workout_Engine. */
  open(page: Page): Promise<void>;
  /** The element that proves the state is showing. */
  expected(page: Page): Locator;
}

/** Every Audit_State, built from `screens` and the Catalog. */
export function auditStates(): readonly AuditState[];

/** Waits up to 10 s for `expected`, then for no Loading_State and loaded fonts. Fails naming the state. */
export async function waitForAuditState(page: Page, state: AuditState): Promise<void>;

/** Opens and waits; the one entry point every Site-wide spec uses. */
export async function showAuditState(page: Page, state: AuditState): Promise<void>;
```

What `auditStates()` returns, in this order (Requirement 11.6):

1. One `screen` state per path in `screens` from `tests/e2e/support/screens.ts`. The expected element is the `h1`. Detail screens have `hasViewer: true`.
2. `resume home`: seeds `graveyardShiftCheckpoint(1)` with `seedCheckpoint`, opens `/`, expects the Resume_Prompt region.
3. Workout states on the Routine `graveyard-shift` (the must-have Routine, always shipped), each starting with `page.clock.install()` and `openPreparing`:
   - `workout preparing`: the Preparing_Panel.
   - `workout rep-set`: start; the first Set_Panel (a rep Set).
   - `workout seconds-set-counting`: start, then skip every Set before the first seconds Set slot (found with `buildSetSlots`; a skipped Set has no Rest), then `fastForward(2_000)`. The timer shows time left.
   - `workout seconds-set-finished`: the same, then `fastForward(target × 1000 + 1000)`; expects the enabled Confirm button.
   - `workout rest`: start, confirm the first Set; the Rest_Panel.
   - `workout paused`: start, `pauseWorkout`; the Paused_Panel.
   - `workout skip-dialog`: start, press "Skip this Set"; the open Confirm_Dialog.
   - `workout quit-dialog`: start, press "Quit"; the open Confirm_Dialog.
   - `workout summary-completed`: `completeWorkout`; the Summary_Panel with the Bonus_Moment (`[data-bonus-moment]`).
   - `workout summary-partial`: `completeWorkout(page, routine, [0])`; the Summary_Panel.
4. `crypt locked-and-equipped`: seeds Candy below the cheapest Locked Price and one Unlock that is equipped (built from `cryptContent`, never literals), opens `/crypt`, expects a disabled Unlock button.
5. `history entries`: seeds two `WorkoutRecord`s (one completed, one partial), opens `/history`, expects the history list.
6. `still exercise-detail`: `disableWebGL` before `goto` on the first Exercise_Detail_Screen; expects `[data-viewer-phase="fallback"]`.

Because the list is built from `screens` and the Catalog, a new Section, Exercise_Entry or Routine joins every Site-wide check without a spec edit.

`waitForAuditState` checks, in order: `expected(page)` visible within 10,000 ms (failure message `Audit_State "<id>" did not show within 10 s`); when `hasViewer`, `[data-viewer-phase]` reaches `ready` or `fallback` (the Viewer's own Loading_State is gone); `document.fonts.ready`. Only then do the specs collect or scan (Requirements 9.5, 9.6).

### In-page collectors (`tests/e2e/support/collect.ts`)

Each collector is one `page.evaluate` that returns plain data. None judges anything.

```ts
export interface Box { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

export interface ControlSample {
  readonly name: string;          // accessible name, from Playwright's ariaSnapshot or the computed label
  readonly box: Box;
  /** Nearest Set_Panel, Rest_Panel, Paused_Panel or Confirm_Dialog, or null. */
  readonly group: string | null;
  readonly topmostAtCentre: boolean;
}

export interface TextSample {
  readonly text: string;
  readonly fontSizePx: number;
  readonly fontWeight: number;
  readonly color: string;                     // computed, rgb()/rgba()
  /** Computed background colours from the element up to html, nearest first. */
  readonly backgrounds: readonly { readonly color: string; readonly image: string }[];
}

export interface ClipSample {
  readonly text: string;
  readonly textOverflow: string;
  readonly lineClamp: string;
  /** The element and each ancestor whose overflow on an axis is hidden or clip. */
  readonly clippers: readonly { readonly scrollW: number; readonly clientW: number; readonly scrollH: number; readonly clientH: number; readonly overflowX: string; readonly overflowY: string }[];
}

export interface ControlLook {
  readonly text: string;                     // visible text, whitespace collapsed
  readonly icons: readonly string[];         // a key per visible svg (its outerHTML hash)
  readonly borderWidthPx: number;
  readonly borderStyle: string;
}

export function collectControls(page: Page): Promise<ControlSample[]>;
export function collectTexts(page: Page): Promise<TextSample[]>;
export function collectClips(page: Page): Promise<ClipSample[]>;
export function collectLiveTexts(page: Page): Promise<string[]>;
export function collectRunningAnimations(page: Page): Promise<string[]>;     // getAnimations() filtered by playState
export function collectControlLook(locator: Locator): Promise<ControlLook>;
export function collectDisabledLooks(page: Page): Promise<{ name: string; enabled: ControlLook; disabled: ControlLook }[]>;
export function collectFocusRing(locator: Locator): Promise<{ widthPx: number; style: string; color: string; parentBackgrounds: TextSample['backgrounds'] }>;
```

Shared selection rules:

- An Interactive_Element is `a[href], button, input, select, textarea, summary, [role=button], [role=link], [tabindex]:not([tabindex="-1"])`. Panel headings carry `tabindex="-1"` and are not Interactive_Elements.
- Visible means: rendered, not inside `[aria-hidden="true"]`, not `inert`, and a box wider and taller than 1 CSS px. The visually hidden live regions (1 × 1 px) are therefore skipped by the layout and contrast collectors, and Decorations are skipped everywhere.
- While a modal `dialog[open]` exists, collectors look only inside it, since the rest of the page is inert.

### Pure judges (`tests/e2e/support/measure.ts`)

```ts
export type Rgb = readonly [number, number, number];
export type Rgba = readonly [number, number, number, number];

export function parseCssColor(text: string): Rgba | null;                 // rgb(), rgba(), #rrggbb, "transparent"
export function blendOver(fg: Rgba, bg: Rgb): Rgb;                       // alpha compositing per channel
export function contrastRatio(a: Rgb, b: Rgb): number;                   // WCAG 2.1, unrounded
export function requiredTextRatio(fontSizePx: number, fontWeight: number): 4.5 | 3;
/** First fully opaque background colour, nearest first; null if a gradient or image comes first, or none exists. */
export function effectiveBackground(backgrounds: TextSample['backgrounds']): Rgb | null;
export function contrastFailures(samples: readonly TextSample[]): { text: string; ratio: number | null; required: number }[];

export function targetFailures(controls: readonly ControlSample[], min?: number): { name: string; width: number; height: number }[];
/** Shortest horizontal or vertical distance between two boxes; negative when they overlap. */
export function boxDistance(a: Box, b: Box): number;
export function spacingFailures(controls: readonly ControlSample[], min?: number): { a: string; b: string; distance: number }[];
/** True when the two boxes intersect by more than `tolerance` in both width and height. */
export function overlapsBeyond(a: Box, b: Box, tolerance?: number): boolean;

export function clipFailures(samples: readonly ClipSample[]): string[];
export function fontScaleFailures(base: readonly { key: string; px: number }[], large: readonly { key: string; px: number }[], tolerancePx?: number): string[];

export function pressedLookDiffers(a: ControlLook, b: ControlLook): boolean;   // text, icon set, or border width ≥ 1 px
export function disabledLookDiffers(enabled: ControlLook, disabled: ControlLook): boolean; // border style, icon set, or text

export function isMmSs(text: string): boolean;                          // /^\d+:[0-5]\d$/
```

Defaults: `min = 44` for targets, `min = 8` for spacing, `tolerance = 1` for overlaps and fonts. `spacingFailures` compares only pairs with the same non-null `group`. Every failure object carries the data the requirement asks the message to name; the spec adds the Audit_State id, the viewport and whether the Large_Text_Setting was on.

### The E2E specs

All specs loop over `auditStates()` and create one named test per state, for example ``test(`${state.id}: every Touch_Target is at least 44 × 44 CSS px`, …)``. Playwright runs each file in the `phone` and `laptop` projects. Tests that also need the Narrow_Viewport run it inside the `phone` project with `setViewportSize`.

| Spec | What it checks | Requirements |
|---|---|---|
| `a11y-scan.spec.ts` | `new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).exclude('[data-viewer-stage]').analyze()`; expects zero violations; the message lists rule id, state, project and each `nodes[].target`. No rule is disabled. A future exclusion must carry a comment naming the rule and the requirement that checks it more precisely | 2.7, 9.3, 9.5–9.9 |
| `a11y-motion.spec.ts` | With `emulateMedia({ reducedMotion: 'reduce' })` before `goto`: no running or pending animation right after the state shows and 1 s later. On Viewer states: Play/Pause offers "Play", the draw-call count (`countDrawCalls`) does not grow over 2 s. A rep Set confirm shows `[data-burst-form="still"]` with text `+1`, no animation; the completed summary shows the Bonus_Moment with no animation. Preference flipped while open: animations stop at once, and a Viewer opened afterwards by a client-side link starts paused. Preference off: Decorations, the Loading art (Coach_Asset delayed with `page.route`), the Candy_Burst and the Bonus_Moment each show a running animation | 1.1–1.3, 1.6–1.10 |
| `a11y-names.spec.ts` | Every Interactive_Element has a non-empty name, the name contains the visible text (normalised), names differ between controls with different actions, icon-only buttons hide their icon, Decorations, bursts and the lantern are `aria-hidden` and not focusable, `aria-pressed` is `"true"`/`"false"`, one `h1`, one `main`, a non-empty title; text fields are labelled by visible text | 2.1–2.6, 2.8, 2.9 |
| `a11y-workout-announce.spec.ts` | Set_Panel exposes name, "Set n of m" and target; on each panel change focus lands on the heading within 1 s and the Workout_Live_Region changes once; a Confirm_Dialog changes no live region; every timer has role `timer`, a name and `m:ss` text, sits in no live region; over a 5 s countdown (ended before the target) no live text changes; reaching the target changes the Set_Finished_Region once within 1 s and nothing more until confirm; after pause and resume the finished text is not announced again; the Rest_Panel names the next Exercise, Set and target | 3.1–3.9 |
| `a11y-reflow.spec.ts` | At the Large_Text_Setting in the Narrow_Viewport, the Phone_Viewport and the Laptop_Viewport: `scrollWidth ≤ clientWidth`, `clipFailures` empty, no overlap beyond 1 px between controls or between a control and outside text, every control reachable and topmost at its centre after scrolling (inside the open dialog for dialog states), the Viewer_Area or Still_Fallback at least 200 px high and inside the viewport, each sampled font at least 2× its default size | 4.1–4.6, 4.8 |
| `a11y-targets.spec.ts` | `targetFailures` and `spacingFailures` empty at the three viewports, at the default text size and at the Large_Text_Setting | 5.1–5.5 |
| `a11y-contrast.spec.ts` | `contrastFailures` empty; every button and text field has a border or fill with 3:1 against its parent's Effective_Background; every Interactive_Element, focused by Tab then `focus()`, shows an outline of at least 2 px whose colour has 3:1 against the parent's Effective_Background | 6.1–6.4, 6.6–6.8 |
| `a11y-state.spec.ts` | Every `aria-pressed` button: click to flip, `pressedLookDiffers` true, click back. Every disabled control: `disabledLookDiffers` true. Crypt rows: exactly one state word, Price on locked rows, Shortfall equals Price minus balance. The rep field: −1, 201 and 3.5 show the invalid text, `aria-invalid="true"` and the description; 10 clears them. Summary_Panel and History_Entry show the outcome word; the Summary_Panel shows the skipped count, including 0 | 7.1–7.9 (7.5 as decided above) |
| `a11y-sides.spec.ts` | The Side_Note is in the prerendered HTML (`request.get`) of every detail screen with a Side_Word and absent elsewhere, placed right before the first step, visible while loading, ready and in the Still_Fallback; the side Still_Image alt and the Side button name mention the Coach's left side | 8.4–8.7 |
| `build-output.spec.ts` | After the `webServer` build, no file under `.next/static/` contains the axe-core marker strings (`axe-core`, `axe.run`) | 9.10 |

The pressed-state check leaves the Progress_Store as the test found it: each click is undone by a second click before the test ends. Each test runs in its own browser context, so stored changes never leak.

### Unit tests and helpers

- `tests/unit/support/side-words.ts`: `sideRuleBreaks(text): string[]` returns each Side_Word occurrence that is not directly after "your " (any letter case), with the same whole-word boundary.
- `tests/unit/side-rule.test.ts`: every Instruction_Step, Cue and Safety_Note of every Exercise_Entry passes the Side_Rule; failures name the entry, the string id and the text. Gravestone Lean has exactly the five required steps and its target is unchanged. Example cases: "leftover" and "bright" do not match; "Rotate left" is not checked because it is not entry text.
- `tests/unit/set-finished-rule.test.ts`: properties over the Screen_Driver; example cases for pause and resume after the target.
- `tests/unit/crypt-state-word.test.ts`: `optionStateWord` over every combination of ownership, equipped and previewed.
- `tests/unit/viewer-reduced-motion.test.ts`: a controller created with `reducedMotion: true` never advances `clipTime` and never moves the camera without a command.
- `tests/unit/a11y-measure.test.ts`: properties over `measure.ts`.
- `tests/unit/support/checklist.ts`: `missingChecklistParts(markdown): string[]` returns the names of missing parts: each of the five Main_Flow steps, each by-eye check, the results section. `tests/unit/accessibility-checklist.test.ts` reads `docs/accessibility-check.md` and expects `[]`, and checks that `readme.md` links to it.
- `tests/unit/theme.test.ts`: a new test lists every text pair the CSS uses, including `surface` on `orange`, `textMuted` on `surface` (disabled Playback_Speed, not pressed), `onAccent` on `textMuted` (disabled Playback_Speed, pressed), `focus` on `bg` (rep invalid text), `purple` on `surface`, `textMuted` on `sceneSky` and `text` on `sceneSky`; and every non-text pair (borders and focus) against 3:1.
- `tests/unit/source-rules.test.ts`: every `font-size` and `font` declaration in `src/**/*.css` uses only `rem`, `em` or `%` lengths (keywords such as `inherit` pass); no CSS rule for `html` or `:root` declares a font size at all; no file under `src/` imports `axe-core` or `@axe-core/playwright`.
- `tests/unit/repository-rules.test.ts`: `@axe-core/playwright` is in `devDependencies` with an exact version, neither package is in `dependencies`, and `package-lock.json` is the only lockfile.

### Strings_Module additions and changes

English first draft; wording may change while the string tests pass. Every new value was checked against the Avoid words; none contains one.

| Id | Text | Change |
|---|---|---|
| `workout.announce.setFinished` | `Time is up for {exercise}, Set {number} of {count}. Confirm it when you are ready.` | new |
| `exercise.sideNote` | `Left and right mean the Coach's own left and right. In the Front view, the Coach's left is on the right of your screen.` | new |
| `exercise.gravestoneLean.step1` | `Stand with your feet hip-width apart and your arms by your sides.` | unchanged |
| `exercise.gravestoneLean.step2` | `Raise both arms overhead.` | changed |
| `exercise.gravestoneLean.step3` | `Lean gently to your left until you feel a mild pull along your right side, and hold.` | changed |
| `exercise.gravestoneLean.step4` | `Come back to the middle, then lean gently to your right until you feel a mild pull along your left side, and hold.` | changed |
| `exercise.gravestoneLean.step5` | `Come back to standing and lower your arms.` | new |
| `viewer.still.side.alt` | `The Coach demonstrating {exercise}, seen from the Coach's left side` | changed |
| `viewer.view.side.name` | `Side: the Coach's left side` | new |
| `crypt.option.locked` | `Locked` | new |
| `crypt.option.previewed` | `Previewed` | new |

`crypt.option.unlocked` and `crypt.option.equipped` keep their texts and become state words. `tests/unit/strings-format.test.ts` gains rows for the new templates (`workout.announce.setFinished`: `exercise`, `number`, `count`). `tests/unit/strings.test.ts` keeps its Avoid-word test, which covers every new value (Requirement 11.4).

Glossary gap to flag: CONTEXT.md has no term for "state word" or "check mark". This design uses the requirements' wording and coins no synonym for a glossary term.

### Accessibility_Checklist (`docs/accessibility-check.md`)

```markdown
# Accessibility check on a real phone

## Main_Flow
1. Find an Exercise from the Home_Screen. Expect: …
2. Watch the Coach on its Exercise_Detail_Screen. Expect: …
3. Start a Workout. Expect: …
4. Finish one Set. Expect: the current Exercise, "Set 1 of N", and the timer or rep target …
5. Reach the Summary_Panel. Expect: …

## By-eye checks
- Reduced motion: the Coach starts paused.
- Reduced motion: the camera does not move without a gesture or a Camera_Control.
- Reduced motion: the Candy burst shows "+1".
- Largest system text size: every screen in the Audit_States reflows without horizontal scrolling.

## Results
| Date | Phone | OS version | Browser and version | Screen reader | Step 1 | Step 2 | Step 3 | Step 4 | Step 5 | Coach paused | Camera still | +1 shown | Reflow | Issues |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
```

The table starts empty, so the Unit_Suite passes before the manual check (Requirement 10.7). The Builder adds a row per run (YYYY-MM-DD, "pass" or "fail" per column, issues or "none"). The ticket closes only with a row that is all "pass" (Requirements 10.8–10.10). `missingChecklistParts` finds parts by their headings, numbered step texts and by-eye check texts.

## Data Models

Nothing new is stored. The Progress_Store keeps Schema_Version 4 and the one `localStorage` key.

In-memory UI state added:

| State | Where | Lifetime |
|---|---|---|
| `FinishedState { lastView, note }` | `useSetFinishedNote` in the Workout_Screen | One Workout_Screen mount; the note lives until the panel key changes |

Content changes:

| Content | Before | After |
|---|---|---|
| Gravestone Lean `stepIds` | 4 ids | 5 ids, `step5` new |
| Gravestone Lean `target` | `{ seconds: 30 }` | unchanged |

Test-only data shapes (in `collect.ts` and `measure.ts`): `Box`, `ControlSample`, `TextSample`, `ClipSample`, `ControlLook`, `Rgb`, `Rgba`, and `AuditState` in `audit-states.ts`. All are plain JSON-safe objects so they cross the `page.evaluate` boundary.

Inputs and their sources:

| Input | Source |
|---|---|
| Reduced_Motion_Preference (CSS) | `@media (prefers-reduced-motion: reduce)` |
| Reduced_Motion_Preference (Viewer controller) | `readReducedMotion()` at controller creation |
| Reduced_Motion_Preference (Candy_Burst form) | `useReducedMotion()`, unchanged |
| Seconds Set countdown | `WorkoutView.timer.remainingMs`, through `useWorkoutRun` ticks |
| Crypt option state | `OptionState` from `offers.ts`, unchanged |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Most of this ticket is rendered-behaviour checks over a fixed list of Audit_States, verified in the E2E_Suite (see the Testing Strategy). A few pieces are pure logic whose behaviour varies meaningfully with input, and those carry property-based tests. After the prework analysis, redundant candidates were merged: the three reduced-motion Viewer criteria (1.3, 1.5, 1.6) become one controller property; the finished-note criteria (3.7, 3.8) become one rule property; the colour, size and spacing judges of `measure.ts` become one property each.

### Property 1: A reduced-motion Viewer never moves on its own

*For any* `SceneInfo` and *for any* sequence of controller inputs drawn from frame ticks (monotonic `now`), visibility changes, aspect changes and pointer-up events, with no `togglePlay`, no gesture drag and no Camera_Control, a controller created with `reducedMotion: true` keeps `clipTime` at 0, keeps `playing` false, keeps the camera position equal to its position after `setScene`, and returns `keepDrawing: false` on every frame after the first. *For any* single Camera_Control (preset, rotate, tilt or zoom) issued at `now`, the very next `frame(now)` already shows the camera at the command's target orbit (no intermediate tween frame).

**Validates: Requirements 1.3, 1.5, 1.6**

### Property 2: The seconds-Set finished note fires once per completion

*For any* Routine in the Catalog and *for any* Screen_Script of up to 200 steps, feeding each consecutive pair of Workout_Views to `setFinishedOf` returns a position exactly for each step where both views are `exercising` at the same position with a seconds timer, the previous view had `remainingMs > 0` and the next has `remainingMs <= 0`; it returns null for every step whose previous view is not `exercising` (including a resume after a pause or Auto_Pause); and across the whole script `finishedReducer` holds a note for a given panel key for at most one maximal run of that key, dropping it when the key changes.

**Validates: Requirements 3.7, 3.8**

### Property 3: Contrast is judged by the WCAG formula

*For any* two opaque `#rrggbb` or `rgb()` colours, `parseCssColor` then `contrastRatio` equals the WCAG 2.1 ratio `(L1 + 0.05) / (L2 + 0.05)` computed from relative luminance, is symmetric in its arguments, lies in [1, 21], and is 1 exactly when the colours are equal. *For any* foreground colour with alpha `a` over an opaque background, `blendOver` returns each channel as `a·fg + (1 − a)·bg`, so alpha 1 returns the foreground and alpha 0 returns the background.

**Validates: Requirements 6.1, 6.2**

### Property 4: The Effective_Background is the nearest opaque colour

*For any* list of ancestor backgrounds ordered nearest-first, `effectiveBackground` returns the first fully opaque colour when one exists before any gradient or image, and returns null when a gradient or image comes first or no opaque colour exists. *For any* `TextSample` whose Effective_Background is null, `contrastFailures` reports it as a missing background rather than a ratio.

**Validates: Requirements 6.1, 6.4**

### Property 5: Touch_Target size and spacing judges are correct

*For any* set of `ControlSample` boxes, `targetFailures` returns exactly those whose width or height is below the minimum, and `boxDistance` equals the shortest horizontal or vertical gap between two boxes and is negative exactly when they overlap, so `spacingFailures` returns exactly the same-group pairs closer than the minimum or overlapping. *For any* two boxes, `overlapsBeyond(a, b, t)` is true exactly when they intersect by more than `t` in both width and height.

**Validates: Requirements 5.1, 5.3, 4.3**

### Property 6: The Side_Rule matcher accepts only "your left"/"your right"

*For any* text, `sideRuleBreaks` returns a Side_Word occurrence exactly when the whole word "left" or "right" (any letter case) appears and is not immediately preceded by "your " (any letter case); words that merely contain a Side_Word, such as "leftover" or "bright", never match. *For any* string with no Side_Word, it returns an empty list.

**Validates: Requirements 8.1, 8.8, 8.9**

### Property 7: The required text ratio follows the size threshold

*For any* font size and weight, `requiredTextRatio` returns 3 when the size is at least 24 CSS px, or at least 18.66 CSS px with weight 700 or more, and returns 4.5 otherwise; and `isMmSs` accepts a string exactly when it matches `m:ss` with two-digit seconds under 60 and minutes without a leading zero.

**Validates: Requirements 6.1, 6.2, 3.4**

## Error Handling

- **A Viewer created before the preference is known.** Cannot happen: the controller memo runs only after `attempt` leaves `null`, which is after the client-only WebGL2 probe. If `matchMedia` is missing, `readReducedMotion()` returns false, matching the server render, and the Candy_Burst path keeps using `useReducedMotion` which is also false there.
- **An Audit_State that will not show.** `waitForAuditState` fails within 10 s naming the state and never runs the Accessibility_Scan for it (Requirement 9.6), so a broken state is a clear failure, not a false pass.
- **A seed the Crypt or History state needs.** Seeds are written with the existing `tests/e2e/support/progress.ts` helpers at Schema_Version 4; an invalid seed would fail the state's `expected` check before any scan.
- **`@axe-core/playwright` missing or wrong version.** `tests/unit/repository-rules.test.ts` fails if it is absent, ranged, or listed under runtime dependencies, and `build-output.spec.ts` fails if any axe code reaches the Build.
- **A collector that finds nothing.** Each Site-wide spec asserts at least one Interactive_Element or text element on states that must have them, so an empty collection (a broken selector) fails rather than passing vacuously.
- **A damaged Accessibility_Checklist.** `missingChecklistParts` names every missing part; the Unit_Suite passes with an empty results table so the automated suites never depend on the manual run (Requirement 10.7).
- **Pressed-state and disabled-state probes.** The pressed probe undoes its click; the disabled probe restores the `disabled` attribute inside one synchronous `evaluate` with no React render between reads, so neither leaves the page or the Progress_Store changed.

## Testing Strategy

**Dual approach.** The pure logic (the Viewer controller under reduced motion, the Set_Finished_Rule, and the `measure.ts` judges) carries property-based tests in the Unit_Suite. Everything that depends on rendered browser layout, computed style, ARIA or the rule engine is verified example-by-example in the E2E_Suite over the Audit_States, because that behaviour does not vary meaningfully with random input and the cost of many iterations in a real browser is not justified.

**Property-based tests.** Library: `fast-check` 4.10.2 (already a dependency), minimum 100 iterations per property (`{ numRuns: 100 }` or more). Each test is tagged with a comment `Feature: accessibility-pass, Property N: <text>`.

- Property 1 → `tests/unit/viewer-reduced-motion.test.ts`, generating input sequences for `createViewerController` as the existing viewer-controller tests do.
- Property 2 → `tests/unit/set-finished-rule.test.ts`, reusing `screenScriptArbitrary` and the Screen_Driver in `tests/unit/support/celebration.ts`.
- Properties 3–7 → `tests/unit/a11y-measure.test.ts`, generating colours, alphas, boxes and strings, importing only `tests/e2e/support/measure.ts` (which imports nothing from Playwright or `src/`).

**Example and integration tests (E2E_Suite).** One named test per Audit_State and viewport in the specs listed under "The E2E specs". The Accessibility_Scan (`@axe-core/playwright`) runs exactly once per Audit_State per viewport and asserts zero violations. Reduced-motion, reflow, Touch_Target, contrast, name, state and announcement checks collect raw data in the browser and judge it with `measure.ts`, so a failure names the Audit_State, the viewport and the offending element. `build-output.spec.ts` proves no axe code ships.

**Unit example tests.** `tests/unit/side-rule.test.ts` (whole-Catalog Side_Rule, Gravestone Lean step count and unchanged target, "leftover"/"bright"/"Rotate left" cases), `tests/unit/crypt-state-word.test.ts` (every ownership × equipped × previewed combination), `tests/unit/accessibility-checklist.test.ts` (checklist parts and readme link), and additions to `tests/unit/theme.test.ts`, `source-rules.test.ts` and `repository-rules.test.ts`.

**PBT is not used** for the Accessibility_Scan, ARIA exposure, focus movement, landmark and title checks, rendered contrast on the page, Touch_Target layout, reflow, or the Side_Note placement: these test rendered browser output over a fixed, known set of states, not a function whose behaviour varies with generated input. They use example and integration tests instead, matching the project rule that the Viewer and rendered output are checked through the public interface and, for the 3D look, by eye on real devices.

**Test naming.** Every new test is named after the rule it protects in glossary terms, for example `a skipped Set earns no Candy`-style names such as "a seconds Set that reaches its target is announced once", "left and right always mean the Coach's own sides", "every Touch_Target is at least 44 by 44 CSS px", and "the Crypt shows each option's state in a word, not colour alone".

**Full suites.** When the ticket is finished the Build (`npm run build`), the Type_Check (`npx tsc --noEmit`), the Unit_Suite (`npx vitest --run`) and the E2E_Suite (`npx playwright test`, phone and laptop projects) each exit 0 with no failed test (Requirement 11.8). Earlier tests keep their assertions, except those that assert the old Gravestone Lean steps or the old side Still_Image alt text, which move to the new text (Requirement 11.10).
