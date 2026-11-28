# Implementation Plan: Accessibility Pass

## Overview

This plan builds ticket `13-accessibility-pass` as described in `design.md`, in TypeScript strict mode. Work goes bottom-up. First the pinned `@axe-core/playwright` dependency, the new and changed strings with the Gravestone Lean content, and the pure judges in `tests/e2e/support/measure.ts`. Then the app changes: the Site-wide reduced-motion rule, the Viewer reading the Reduced_Motion_Preference at controller creation, the Set_Finished_Region, state without colour (Crypt state words, check marks, dashed disabled borders, the rep field), the Side Camera_Preset name and the Side_Note. Each block carries its property or example tests. After a unit checkpoint come the E2E support modules (collectors and Audit_States), one E2E spec per requirement area, the Accessibility_Checklist with its Unit_Suite check and the Builder's real-phone run, the structure steering update, a final checkpoint and a commit that waits for the user.

Ground rules for every task:

- The shell is PowerShell on Windows. The agent may run `npx tsc --noEmit`, `npx vitest --run`, `npm run build` and `npx playwright test`. The agent never runs `npm run dev` or `npm run start`. Use the terminal only for npm, npx, node, uvx and git. Read and write files with the file tools; delete files with the delete tool.
- Every user-facing string, `aria-label` and alt text comes from `src/ui/strings.ts`. Every colour comes from `src/ui/theme/tokens.ts` (CSS variables in modules). Every new font size uses `rem`, `em` or `%`. Use glossary terms in identifiers, test names and comments (Coach, Exercise, Stretch, Routine, Cool-down, Workout, Set, Workout outcome, Candy, Unlock, Accessory, Coach color, Crypt); never the Avoid words. New instruction text says "come back", not "move".
- The Workout_Engine gains nothing. `runReducer` keeps its actions and outputs. The Progress_Store keeps Schema_Version 4 and the one `localStorage` key; nothing new is stored. `src/ui/workout/` imports no Progress code; the UI reaches the Viewer only through `@/viewer/ViewerIsland`.
- ADR 0002: `@axe-core/playwright` is a development dependency pinned to exactly `4.14.1`; nothing under `src/` imports it or `axe-core`, and no axe code reaches the Build. ADR 0003 and 0004: no task creates or edits a GLB or Still_Image; Gravestone Lean text changes to match the existing `stretch_side_reach` clip.
- History_Entries show only the Workout outcome word (Requirement 7.5 as updated). The skipped-Sets count is checked on the Summary_Panel only.
- Earlier tests keep their assertions (Requirement 11.10). The only allowed edits are tests that assert the old Gravestone Lean Instruction_Steps or the old side Still_Image alt text, which move to the new text. When a Site-wide check finds a real gap, fix the app code (tokens, `rem` sizes, strings, ARIA); never loosen, skip or exclude the check. Any Accessibility_Scan rule exclusion needs the comment Requirement 9.8 asks for; the only element exclusion is `[data-viewer-stage]` with its comment (Requirement 9.9).
- Property tests use `fast-check` with `numRuns: 100` or more, one `fc.assert` per property, and the tag comment `// Feature: accessibility-pass, Property N: <property name>` followed by `// **Validates: Requirements …**`. The Unit_Suite runs in `environment: 'node'`; `tests/e2e/support/measure.ts` imports nothing from Playwright or `src/`, so the Unit_Suite can import it.
- Light Playwright: the E2E specs use the production build and software WebGL. While developing, run one spec file and one project at a time with `--workers=1`, for example `npx playwright test tests/e2e/a11y-targets.spec.ts --project=phone --workers=1`. Run the whole suite only at the final checkpoint (task 13), with a long timeout (up to 1,800,000 ms): it builds the Site first.
- Ask the user before every commit. Stage files by name, never with `git add -A` or `git add .`. Never push.

## Tasks

- [x] 1. Foundations
  - [x] 1.1 Add `@axe-core/playwright` and its repository rules
    - Run `npm install --save-dev --save-exact @axe-core/playwright@4.14.1`; confirm `package.json` lists `"@axe-core/playwright": "4.14.1"` under `devDependencies` only, `axe-core` only in `package-lock.json`, and no other lockfile appears
    - `tests/unit/repository-rules.test.ts`: add "the Accessibility_Scan engine is a pinned development dependency" (`@axe-core/playwright` in `devDependencies` with an exact version, no `^`, `~`, `>`, `<`, `*` or `x`) and "no accessibility rule engine is a runtime dependency" (neither `@axe-core/playwright` nor `axe-core` in `dependencies`); the existing only-lockfile rule stays
    - _Requirements: 9.1, 9.2, 11.7_

  - [x] 1.2 Add and change the strings and the Gravestone Lean content
    - `src/ui/strings.ts`: add `workout.announce.setFinished`, `exercise.sideNote`, `exercise.gravestoneLean.step5`, `viewer.view.side.name`, `crypt.option.locked`, `crypt.option.previewed`; change `exercise.gravestoneLean.step2` to `step4` and `viewer.still.side.alt` to the texts in the design's "Strings_Module additions and changes" table; `crypt.option.unlocked` and `crypt.option.equipped` keep their texts
    - `src/catalog/exercises.ts`: Gravestone Lean `stepIds` gets `step5` as its fifth id; `kind: 'stretch'` and `target: { seconds: 30 }` unchanged
    - `tests/unit/strings-format.test.ts`: add `['workout.announce.setFinished', ['exercise', 'number', 'count']]` and the `{exercise}` placeholder row for the changed `viewer.still.side.alt` if the table lists it
    - `tests/unit/strings.test.ts`: if it lists Crypt or Viewer identifiers by hand, add the new ids; the existing Avoid-word test covers every new value with no new exception
    - _Requirements: 3.7, 7.2, 8.1, 8.2, 8.3, 8.7, 11.1, 11.2, 11.3, 11.4_

  - [x] 1.3 Create the pure judges `tests/e2e/support/measure.ts`
    - Types `Rgb`, `Rgba`, `Box`, `ControlSample`, `TextSample`, `ClipSample`, `ControlLook` (JSON-safe, exported for `collect.ts`)
    - `parseCssColor` (`rgb()`, `rgba()`, `#rrggbb`, `transparent`), `blendOver`, `contrastRatio` (WCAG 2.1, unrounded), `requiredTextRatio`, `effectiveBackground`, `contrastFailures`, `targetFailures` (default 44), `boxDistance`, `spacingFailures` (default 8, same non-null `group` only), `overlapsBeyond` (default 1), `clipFailures`, `fontScaleFailures` (tolerance 1), `pressedLookDiffers`, `disabledLookDiffers`, `isMmSs`, exactly as in the design
    - Every failure object carries the data its requirement asks the message to name. No import from `@playwright/test`, `src/` or Node built-ins
    - _Requirements: 3.4, 4.2, 4.3, 4.8, 5.1, 5.3, 5.4, 5.5, 6.1, 6.2, 6.4, 6.6, 7.1, 7.6_

- [x] 2. Reduced motion
  - [x] 2.1 Add the Site-wide reduced-motion rule and the shared focus indicator for fields
    - `src/app/globals.css`: append the `@media (prefers-reduced-motion: reduce)` block from the design (`animation: none !important; transition: none !important; scroll-behavior: auto !important` on `*, *::before, *::after`); extend the shared focus rule to `a, button, input, select, textarea, summary, [tabindex]` with `:focus-visible`, still `0.1875rem` solid `var(--color-focus)`
    - Keep every per-component reduced-motion rule; no colour or font-size change; no font size on `html`
    - _Requirements: 1.1, 1.2, 1.9, 1.10, 4.7, 6.7_

  - [x] 2.2 Read the Reduced_Motion_Preference when the Viewer controller is created
    - Create `src/viewer/browser/reduced-motion.ts` with `readReducedMotion()` (false when `window` or `matchMedia` is missing)
    - `src/viewer/ViewerIsland.tsx`: the controller memo keyed on `attempt` calls `createViewerController({ reducedMotion: readReducedMotion(), … })`; add `data-viewer-stage` to the existing stage `div`; `useViewerEnvironment` and every other part of the island unchanged
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 1.9, 9.9_

  - [x] 2.3 Write the reduced-motion Viewer test with Property 1
    - **Property 1: A reduced-motion Viewer never moves on its own**
    - File `tests/unit/viewer-reduced-motion.test.ts`, generating `SceneInfo` and input sequences of frame ticks with monotonic `now`, visibility changes, aspect changes and pointer-up events as `tests/unit/viewer-controller.test.ts` does; asserts `clipTime` 0, `playing` false, the camera at its post-`setScene` position and `keepDrawing: false` after the first frame; a second `fc.assert` (same property tag) checks that any single Camera_Control lands at its target orbit on the very next `frame(now)`. Test names such as "a Coach under reduced motion never moves by itself"
    - **Validates: Requirements 1.3, 1.5, 1.6**

- [x] 3. The Set_Finished_Region
  - [x] 3.1 Create the Set_Finished_Rule
    - `src/ui/workout/finished-rule.ts`: `setFinishedOf(previous, next)`, `FinishedNote`, `FinishedState`, `initialFinished`, `finishedReducer` exactly as the design's algorithm; imports from the engine only types; no React, no `performance`, no `dispatch`
    - _Requirements: 3.7, 3.8_

  - [x] 3.2 Wire the Set_Finished_Region into the Workout_Screen
    - Create `src/ui/workout/useSetFinishedNote.ts`: `useState(initialFinished)` with the render-phase update when `view !== state.lastView`, as `useCelebration` does; reads no clock and dispatches no run action
    - `src/ui/workout/WorkoutScreen.tsx`: right after the Workout_Live_Region add `<div role="status" className={styles.visuallyHidden} data-set-finished-region>` whose text is `format('workout.announce.setFinished', …)` only while the note belongs to the current panel key and the view is `exercising`, otherwise `''`. The Workout_Live_Region, the focus-to-heading effect, the dialog and the Viewer are unchanged
    - _Requirements: 3.2, 3.3, 3.5, 3.7, 3.8_

  - [x] 3.3 Write the Set_Finished_Rule tests with Property 2
    - **Property 2: The seconds-Set finished note fires once per completion**
    - File `tests/unit/set-finished-rule.test.ts`, over every Routine in the Catalog, reusing `screenScriptArbitrary` and `driveScreen` from `tests/unit/support/celebration.ts`; examples "a seconds Set that reaches its target is announced once", "a resume after a pause does not announce the finished Set again", "an Auto_Pause and resume does not announce the finished Set again", "a rep Set is never announced as finished", "the finished note is dropped when the panel changes"
    - **Validates: Requirements 3.7, 3.8**

- [x] 4. State is never shown by colour alone
  - [x] 4.1 Create the Crypt state word rule
    - `src/ui/crypt/option-state.ts`: `OptionStateWord` and `optionStateWord(state)` returning exactly one of `locked`, `unlocked`, `equipped`, `previewed` as the design defines, over `OptionState` from `offers.ts`
    - _Requirements: 7.2_

  - [x] 4.2 Write the Crypt state word tests
    - File `tests/unit/crypt-state-word.test.ts`: every combination of ownership (locked, free, unlocked), equipped and previewed gives exactly one word; examples "an equipped Unlocked option shows only Equipped", "a previewed locked option shows Previewed", "a free option that is not equipped shows Unlocked". Test names such as "the Crypt shows each option's state in a word, not colour alone"
    - _Requirements: 7.2, 11.5_

  - [x] 4.3 Show state words and check marks on the Crypt_Screen
    - Create `src/ui/crypt/PressedMark.tsx`: inline check mark SVG, `aria-hidden="true"`, `focusable="false"`, `stroke="currentColor"`
    - `src/ui/crypt/OptionRow.tsx`: one `stateWord` span with `t(\`crypt.option.${word}\`)` replaces the separate Equipped and Unlocked texts; the Price text on locked rows and `crypt.option.free` on free rows stay; the Shortfall text next to the disabled Unlock button stays; equip and preview buttons render `PressedMark` only while pressed, before their text
    - `src/ui/crypt/CryptScreen.module.css`: `.pressedMark` (`1.125rem`) and `.stateWord` (`var(--color-text)`, weight 700); the existing dashed `:disabled` border stays
    - _Requirements: 2.5, 7.1, 7.2, 7.3, 7.6_

  - [x] 4.4 Give every disabled button a dashed border
    - `src/ui/workout/Panels.module.css`: `.button:disabled` adds `border-style: dashed`; `.primary:disabled` keeps its fill and inherits the dashed border
    - `src/viewer/controls/controls.module.css`: `.button:disabled` and `.button[aria-pressed='true']:disabled` add `border-style: dashed`
    - No colour changes
    - _Requirements: 7.6_

  - [x] 4.5 Tie the rep field to its legend and its invalid text
    - `src/ui/workout/SetPanel.tsx`: the `<legend>` gets an id from `useId`; the input uses `aria-labelledby` instead of `aria-label`; the invalid paragraph gets an id; while invalid the input carries `aria-invalid="true"` and `aria-describedby`, while valid `aria-invalid="false"` and no `aria-describedby`; the invalid text stays inside the existing `role="status"` wrapper; the `−` and `+` symbols become `<span aria-hidden="true">` while the buttons keep their `aria-label`; the timer stays `role="timer"` with its `aria-label`, outside every live region
    - _Requirements: 2.3, 2.9, 3.4, 3.6, 7.4_

- [x] 5. Names and sides
  - [x] 5.1 Name the Side Camera_Preset after the Coach's left side
    - `src/viewer/controls/CameraControls.tsx`: the `presets` table gains an optional `nameId`; only the Side button carries `aria-label={t('viewer.view.side.name')}`; its visible text stays `t('viewer.view.side')`
    - `StillFallback` is unchanged; it already reads `viewer.still.side.alt`
    - _Requirements: 2.2, 8.7_

  - [x] 5.2 Show the Side_Note on the Exercise_Detail_Screen
    - Create `src/ui/exercises/sides.ts` with `mentionsSide(texts)` (whole word, `(?<!\p{L})(left|right)(?!\p{L})` with `iu`) and `sideRuleTexts(entry)` (Instruction_Steps, Cues and Safety_Notes, resolved through the Strings_Module)
    - `src/ui/exercises/ExerciseDetailScreen.tsx`: between the "Instruction steps" `h2` and the `<ol>`, render `<p className={styles.sideNote}>{t('exercise.sideNote')}</p>` when `mentionsSide(sideRuleTexts(exercise))`; stays a Server Component so the note is prerendered and outside the Viewer island
    - `src/ui/exercises/ExerciseDetailScreen.module.css`: `.sideNote` with tokens and `rem` only
    - _Requirements: 8.4, 8.5, 8.6_

  - [x] 5.3 Write the Side_Rule matcher with Property 6
    - **Property 6: The Side_Rule matcher accepts only "your left"/"your right"**
    - Create `tests/unit/support/side-words.ts` with `sideRuleBreaks(text): string[]` (each whole-word Side_Word in any letter case not directly after "your " in any letter case), written independently of `src/ui/exercises/sides.ts`
    - File `tests/unit/side-rule.test.ts`: the property over generated texts that mix Side_Words, "your " prefixes, letter cases and words that contain a Side_Word ("leftover", "bright"); examples "leftover and bright are not Side_Words", "Your Right passes the Side_Rule"
    - **Validates: Requirements 8.1, 8.8, 8.9**

  - [x] 5.4 Check every Catalog entry against the Side_Rule
    - File `tests/unit/side-rule.test.ts` (after task 5.3): "left and right always mean the Coach's own sides" runs `sideRuleBreaks` over every Instruction_Step, Cue and Safety_Note of every Exercise_Entry, failing with the Exercise_Entry, the string id and the text; "Gravestone Lean has the five Instruction_Steps that match its Demo_Clip" checks the five ids in order and the five texts of the design; "Gravestone Lean stays a Stretch with its seconds target" checks `kind` and `target`; the Side_Note, Still_Image alt texts and "Rotate left"/"Rotate right" are not checked; `mentionsSide` agrees with the Catalog (true only for entries with a Side_Word)
    - _Requirements: 8.1, 8.2, 8.3, 8.5, 8.8, 8.9, 11.5_

  - [x] 5.5 Move earlier tests to the new Gravestone Lean and side alt texts
    - Search `tests/` for assertions on the old Gravestone Lean Instruction_Steps, the old step count of 4, or the old `viewer.still.side.alt` text ("seen from the side"); update each to the new text or count. Change no other assertion; if none exists, change nothing
    - _Requirements: 11.9, 11.10_

- [x] 6. Property tests for the judges in `tests/unit/a11y-measure.test.ts`
  - [x] 6.1 Write the contrast formula test with Property 3
    - **Property 3: Contrast is judged by the WCAG formula**
    - Generate opaque colours as `#rrggbb` and `rgb()` text and alphas in [0, 1]; check against an independent luminance computation (`tests/unit/support/color.ts`), symmetry, range [1, 21], ratio 1 exactly for equal colours, and `blendOver` per channel with alpha 1 and 0 cases; example "4.49:1 fails a 4.5:1 requirement"
    - **Validates: Requirements 6.1, 6.2**

  - [x] 6.2 Write the Effective_Background test with Property 4
    - **Property 4: The Effective_Background is the nearest opaque colour**
    - Generate nearest-first background lists mixing transparent, semi-transparent, opaque colours and gradient or image entries; check `effectiveBackground` and that `contrastFailures` reports a null background as missing rather than as a ratio
    - **Validates: Requirements 6.1, 6.4**

  - [x] 6.3 Write the Touch_Target judges test with Property 5
    - **Property 5: Touch_Target size and spacing judges are correct**
    - Generate boxes and groups; check `targetFailures`, `boxDistance` (negative exactly on overlap), `spacingFailures` (same non-null group only) and `overlapsBeyond`; examples "a 44 × 44 CSS px Touch_Target passes", "two buttons 7 CSS px apart in one Set_Panel fail"
    - **Validates: Requirements 4.3, 5.1, 5.3**

  - [x] 6.4 Write the text ratio and timer text test with Property 7
    - **Property 7: The required text ratio follows the size threshold**
    - Generate font sizes and weights around 18.66 and 24 CSS px and strings in and out of the `m:ss` form; check `requiredTextRatio` and `isMmSs` (examples `0:30`, `1:05` pass; `00:30`, `1:5`, `1:60` fail)
    - **Validates: Requirements 3.4, 6.1, 6.2**

- [x] 7. Unit rule scans
  - [x] 7.1 Add the token pairs to the theme test
    - `tests/unit/theme.test.ts`: a new test lists every text pair the CSS uses, including `surface` on `orange`, `textMuted` on `surface`, `onAccent` on `textMuted`, `focus` on `bg`, `purple` on `surface`, `textMuted` on `sceneSky` and `text` on `sceneSky`, each against 4.5:1 or 3:1 as Requirement 6.1 or 6.2 applies; every border and focus pair against 3:1; failures name the pair and its measured ratio. If a pair fails, fix the token use in CSS (not the test) and keep the colour literals in `tokens.ts` only
    - _Requirements: 6.3, 6.5, 6.7_

  - [x] 7.2 Add the font-size and no-axe source rules
    - `tests/unit/source-rules.test.ts`: reusing `cssDeclarations`, "every font size scales with the browser's text size" (every `font-size` and `font` declaration in `src/**/*.css` uses only `rem`, `em` or `%` lengths; keywords pass) and "the root element declares no font size" (no `html` or `:root` rule declares a font size); "no shipped file imports the Accessibility_Scan engine" (no file under `src/` imports `axe-core` or `@axe-core/playwright`); fixtures that must be flagged and that must pass. Fix any failing CSS declaration in app code
    - _Requirements: 4.7, 9.2, 9.10_

- [x] 8. Checkpoint - Unit suite
  - Run `npx tsc --noEmit` and `npx vitest --run`. All must exit 0 with no test skipped. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 11.8, 11.10_

- [x] 9. E2E support
  - [x] 9.1 Create the in-page collectors `tests/e2e/support/collect.ts`
    - `collectControls`, `collectTexts`, `collectClips`, `collectLiveTexts`, `collectRunningAnimations`, `collectControlLook`, `collectDisabledLooks`, `collectFocusRing` as in the design, each one `page.evaluate` returning plain data typed with `measure.ts` types; no judging
    - Shared selection rules: the Interactive_Element selector; visible means rendered, not inside `[aria-hidden="true"]`, not `inert`, box larger than 1 × 1 CSS px; while `dialog[open]` exists, look only inside it; `collectDisabledLooks` removes and restores `disabled` inside one synchronous `evaluate`
    - _Requirements: 2.1, 4.2, 4.3, 4.5, 5.1, 6.1, 6.3, 6.7, 7.6, 7.8_

  - [x] 9.2 Create the Audit_States module `tests/e2e/support/audit-states.ts`
    - `AuditGroup`, `AuditState`, `auditStates()`, `waitForAuditState`, `showAuditState` exactly as the design: one `screen` state per path in `tests/e2e/support/screens.ts`; `resume home` with `graveyardShiftCheckpoint(1)`; the ten Workout states on `graveyard-shift` through `page.clock.install()`, `openPreparing` and the Workout_Screen's own buttons and `clock.fastForward` (the first seconds Set found with `buildSetSlots`); `crypt locked-and-equipped` seeded from `cryptContent` with Candy below the cheapest locked Price and one equipped Unlock; `history entries` with one completed and one partial `WorkoutRecord`; `still exercise-detail` with `disableWebGL`
    - Seeds only through `tests/e2e/support/progress.ts` at Schema_Version 4; no Workout_Engine call; `waitForAuditState` fails within 10 s naming the state, waits for `[data-viewer-phase]` `ready` or `fallback` on Viewer states and for `document.fonts.ready`
    - _Requirements: 9.4, 9.5, 9.6, 11.6_

- [x] 10. Site-wide E2E specs (one named test per Audit_State; phone and laptop projects)
  - [x] 10.1 Add `tests/e2e/a11y-scan.spec.ts`
    - `new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('[data-viewer-stage]').analyze()` exactly once per Audit_State and project, after `showAuditState`; expects zero violations of any impact; the message lists rule id, Audit_State, project and every `nodes[].target`; the exclusion carries a comment naming Requirement 9.9 and the Viewer-control requirements; no rule disabled
    - _Requirements: 2.7, 9.3, 9.5, 9.6, 9.7, 9.8, 9.9_

  - [x] 10.2 Add `tests/e2e/a11y-motion.spec.ts`
    - With `emulateMedia({ reducedMotion: 'reduce' })` before `goto`: no running or pending animation right after each Audit_State shows and 1 s later (real `waitForTimeout(1000)`); on Viewer states the Play/Pause button offers Play and `countDrawCalls` does not grow over 2 s; a rep Set confirm shows `[data-burst-form="still"]` with `+1` and no animation; the completed summary's Bonus_Moment has no animation; flipping the preference while open stops animations at once and a Viewer opened afterwards by a client-side link starts paused; with the preference off, a Decoration, the Loading art (Coach_Asset delayed with `page.route`), the Candy_Burst and the Bonus_Moment each show a running animation
    - _Requirements: 1.1, 1.2, 1.3, 1.6, 1.7, 1.8, 1.9, 1.10_

  - [x] 10.3 Add `tests/e2e/a11y-names.spec.ts`
    - Over every Audit_State: every Interactive_Element has a non-empty name containing its normalised visible text; controls with different actions have different names; icon-only buttons hide their icon; Decorations, bursts and the lantern are `aria-hidden` and not focusable; `aria-pressed` is `"true"` or `"false"`; disabled controls use `disabled` or `aria-disabled="true"`; exactly one `h1`, one `main` and a non-empty title naming the screen, Exercise or Routine; the rep field and the Coach name field are named by their visible labels
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.8, 2.9_

  - [x] 10.4 Add `tests/e2e/a11y-workout-announce.spec.ts`
    - The Set_Panel exposes the Exercise name as heading, "Set n of m" and the target; on each panel change focus lands on the heading within 1 s and the Workout_Live_Region changes exactly once; opening and closing a Confirm_Dialog changes no live region; every timer has role `timer`, a name and `m:ss` text (`isMmSs`) and sits in no live region; over a 5 s countdown ended before the target no live text changes; reaching the target changes the Set_Finished_Region once within 1 s and nothing more until confirm; after pause and resume (and after an Auto_Pause through a hidden page) the finished text is not announced again; the Rest_Panel names the next Exercise, Set and target, including a next Set of the same Exercise
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9_

  - [x] 10.5 Add `tests/e2e/a11y-reflow.spec.ts`
    - At the Large_Text_Setting (`addStyleTag` with `html { font-size: 200% !important; }`, then `document.fonts.ready`) in the Narrow_Viewport (`setViewportSize({ width: 320, height: 640 })` in the `phone` project), the Phone_Viewport and the Laptop_Viewport: `scrollWidth ≤ clientWidth`; `clipFailures` empty; `overlapsBeyond` finds no control-control or control-text overlap; every control reachable and topmost at its centre after scrolling (inside the open dialog for dialog states); the Viewer_Area or Still_Fallback at least 200 CSS px high and inside the viewport on Exercise_Detail_Screens and the rep and seconds Set states; `fontScaleFailures` empty against the default-size samples of the same state and viewport
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.8_

  - [x] 10.6 Add `tests/e2e/a11y-targets.spec.ts`
    - `targetFailures` and `spacingFailures` empty for every Audit_State at the Narrow_Viewport, the Phone_Viewport and the Laptop_Viewport, at the default text size and at the Large_Text_Setting; each failure message names the Audit_State, the viewport, whether the Large_Text_Setting was on, the accessible names and the measured sizes or distance. Test names such as "every Touch_Target is at least 44 by 44 CSS px"
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [x] 10.7 Add `tests/e2e/a11y-contrast.spec.ts`
    - `contrastFailures` empty for every Audit_State (including placeholder text, disabled controls and pressed controls); every button and text field has a border or fill with 3:1 against its parent's Effective_Background; every Interactive_Element focused by Tab then `focus()` shows an outline at least 2 CSS px thick whose colour has 3:1 against the parent's Effective_Background; failure messages name the Audit_State, viewport, text or accessible name, and the ratio or the missing Effective_Background
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.6, 6.7, 6.8_

  - [x] 10.8 Add `tests/e2e/a11y-state.spec.ts`
    - Every `aria-pressed` button in the Audit_States: click to flip, `pressedLookDiffers` true, click back; every disabled control: `disabledLookDiffers` true over `collectDisabledLooks`; Crypt rows show exactly one state word, the Price on locked rows, and a Shortfall equal to Price minus Candy_Balance (at least 1); the rep field with −1, 201 and 3.5 shows the invalid text, `aria-invalid="true"` and the description, and 10 clears them; the Summary_Panel and every History_Entry show the Workout outcome word, any badge carries the same text; the Summary_Panel shows the skipped count with its word, including 0
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9_

  - [x] 10.9 Add `tests/e2e/a11y-sides.spec.ts`
    - For every Exercise_Entry in the Catalog: the Side_Note is in the prerendered HTML (`request.get`) exactly once directly before the first Instruction_Step when the entry has a Side_Word, and absent otherwise; on Gravestone Lean it stays visible while loading (Coach_Asset delayed with `page.route`), when ready, playing and paused, and in the Still_Fallback; the side Still_Image alt text and the Side Camera_Preset name mention the Coach's left side, and the name contains "Side"
    - _Requirements: 8.4, 8.5, 8.6, 8.7_

  - [x] 10.10 Add `tests/e2e/build-output.spec.ts`
    - After the `webServer` build, read every file under `.next/static/` and expect none to contain the axe-core marker strings (`axe-core`, `axe.run`); the failure names the file
    - _Requirements: 9.10_

- [x] 11. The Accessibility_Checklist
  - [x] 11.1 Write the Accessibility_Checklist and link it from the readme
    - Create `docs/accessibility-check.md` with the design's headings: "Main_Flow" as a numbered list 1 to 5 in the required order, each with what the screen reader is expected to announce (step 4 names the current Exercise, the Set number and the timer or rep target); "By-eye checks" with the four checks; "Results" with the table header (date, phone, OS version, browser and version, screen reader, Step 1 to Step 5, Coach paused, Camera still, +1 shown, Reflow, Issues) and no rows, plus the row rules (YYYY-MM-DD, exactly "pass" or "fail", issues or "none")
    - `readme.md`: add a link to `docs/accessibility-check.md`
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.11_

  - [x] 11.2 Write the checklist check
    - Create `tests/unit/support/checklist.ts` with `missingChecklistParts(markdown): string[]` naming each missing Main_Flow step, by-eye check or the results section
    - File `tests/unit/accessibility-checklist.test.ts`: "the Accessibility_Checklist lists the Main_Flow, the by-eye checks and a results section" expects `[]` for `docs/accessibility-check.md`; "the Accessibility_Checklist passes with no recorded runs"; fixtures with a missing step, a missing by-eye check and a missing results section each name that part; "the readme links to the Accessibility_Checklist"
    - _Requirements: 10.5, 10.6, 10.7, 10.11, 11.5_

  - [x] 11.3 Run the real-phone check (Builder task, done by the user, not the agent)
    - The Builder runs the Main_Flow with VoiceOver on an iPhone or TalkBack on an Android phone, plus the four by-eye checks, on the deployed or locally built Site, and adds one row to the results table of `docs/accessibility-check.md`. Any "fail" is described in the row and in the ticket's `## Comments`, naming the step or check, the phone and the screen reader, and the ticket stays open until a later row passes that step or check
    - The agent does not run this check or fill a row; it stops and asks the user when this task is reached, then reruns `npx vitest --run tests/unit/accessibility-checklist.test.ts` once the user reports the row
    - _Requirements: 10.8, 10.9, 10.10_

- [x] 12. Structure steering
  - [x] 12.1 Update `.kiro/steering/structure.md`
    - In "Current state", mention ticket `13-accessibility-pass`: the Site-wide reduced-motion rule, the Set_Finished_Region, the Crypt state words, the Side_Note, the Accessibility_Checklist at `docs/accessibility-check.md` and the shared Audit_States module in `tests/e2e/support/`; add `docs/accessibility-check.md` to the tracked tree; list no path absent from the Repository (`tests/unit/repository-rules.test.ts` checks it)
    - _Requirements: 11.11_

- [x] 13. Checkpoint - Final verification
  - Run `npx tsc --noEmit`, `npx vitest --run`, `npm run build` and `npx playwright test` (the whole suite, phone and laptop projects, long timeout, `--workers=1` if the machine struggles). Never run `npm run dev`. All four must exit 0 with no test skipped and no `.only` or `.skip` in any test file. Fix every failure in app code unless Requirement 11.10 allows the test change. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 11.8, 11.9, 11.10_

- [ ] 14. Commit locally
  - [-] 14.1 Ask the user, then commit
    - Ask the user for permission before committing. Run `git status --short` and show the list. Stage each changed or added file of this ticket by its exact path (including `package.json`, `package-lock.json` and `docs/accessibility-check.md`), never with `git add -A` or `git add .`; flag any file that looks like a secret. Commit locally with a short message such as `Close the accessibility gaps and add Site-wide checks (ticket 13)`. Never push and never amend
    - The ticket closes only after task 11.3 has recorded a row where every step and check passes (Requirement 10.10)
    - _Requirements: 10.10, 11.8_

## Notes

- No sub-task is marked optional with `*`, following the earlier specs' convention. This ticket's requirements are themselves checks: Requirements 6.5, 8.8, 9.3, 10.5 and 11.5 ask for named Unit_Suite and E2E_Suite tests, and the seven property tests cover the pure logic the design names.
- Task 11.3 is the Builder's job (ADR 0004). The agent writes the checklist and its structure check; the Unit_Suite passes with an empty results table, so the automated suites never wait for the manual run.
- Requirement 7.5 follows the updated wording: History_Entries show the Workout outcome word only; the skipped-Sets count is on the Summary_Panel.
- Requirements 1.4, 2.5 and 4.7 are partly static: the Viewer memo runs only after the client-side WebGL2 probe (task 2.2), and the CSS unit rules are scanned by task 7.2.
- This ticket changes earlier behaviour openly: Gravestone Lean steps and the side Still_Image alt text (task 1.2, tests in 5.5), one state word per Crypt option (task 4.3), dashed disabled borders (task 4.4), and the Viewer reading the preference at controller creation (task 2.2).
- Glossary gap flagged in the design: CONTEXT.md has no term for "state word" or "check mark". Tasks use the requirements' wording and coin no synonym.
- Each task references specific requirements for traceability. Checkpoints ensure incremental validation.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "2.1", "3.1", "4.1", "4.4", "5.3"] },
    { "id": 1, "tasks": ["2.2", "3.2", "3.3", "4.2", "4.3", "4.5", "5.1", "5.2", "6.1"] },
    { "id": 2, "tasks": ["2.3", "5.4", "5.5", "6.2", "7.1", "7.2"] },
    { "id": 3, "tasks": ["6.3", "9.1"] },
    { "id": 4, "tasks": ["6.4", "9.2"] },
    { "id": 5, "tasks": ["10.1", "10.2", "10.3", "10.4", "10.5", "10.6", "10.7", "10.8", "10.9", "10.10", "11.1"] },
    { "id": 6, "tasks": ["11.2", "11.3"] },
    { "id": 7, "tasks": ["12.1"] },
    { "id": 8, "tasks": ["14.1"] }
  ]
}
```
