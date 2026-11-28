# Implementation Plan: Candy Burst and Sound

## Overview

This plan builds ticket `12-candy-burst-and-sound` as described in `design.md`, in TypeScript strict mode. Work goes bottom-up. First the Progress_Store at Schema_Version 4 with `setSoundOn`, its property tests and the earlier progress tests, and a checkpoint. Then the strings, the pure Burst_Rule, Bonus_Rule and Celebration state, the Sound_Player with its backends, their property tests, and a second checkpoint. After that come the hooks, the components, the wiring into the Workout_Screen, the Summary_Panel and the Recording_Bridge, the scans, the sound assets (the agent's part and the Builder's part), the E2E specs, the steering update, a final checkpoint and a commit that waits for the user.

Ground rules for every task:

- The shell is PowerShell on Windows. The agent may run `npx tsc --noEmit`, `npx vitest --run`, `npm run build` and `npx playwright test`. The agent never runs `npm run dev` or `npm run start`. Use the terminal only for npm, npx, node, uvx and git. Read and write files with the file tools; delete files with the delete tool.
- Every user-facing string comes from `src/ui/strings.ts`, including `aria-label` and `title` values. Every colour comes from `src/ui/theme/tokens.ts` (CSS variables in modules). Use glossary terms in identifiers, test names and comments (Candy, Set, Workout, Cool-down, Coach, Completion_Bonus, Workout outcome); never points, coins, score, XP, session, status, result, avatar, trainer, model, character, item, cosmetic, skin, buy or purchase. New text never claims or implies perfect form or that the Site saw or counted the user's movement.
- The Workout_Engine gains nothing: no file, import or export. `runReducer` in `src/ui/workout/run.ts` keeps its actions and outputs. Burst, Bonus_Moment and Sound_Player state live outside the run state, read no Workout_Clock, dispatch no `runReducer` action and schedule no tick. Burst and Bonus timers are `setTimeout` UI timers.
- ADR 0002: the Sound_Setting joins the one `localStorage` key `spooky-coach:progress` as the `settings` member; nothing is written to `sessionStorage`, IndexedDB or cookies; no new npm dependency, environment variable, server code or API route. Only `src/ui/progress/` and `src/progress-store/` import `@/progress-store`; `src/ui/workout/` imports no Progress code; `src/ui/sound/` and `src/ui/motion/` import nothing from the engine, the Progress_Store or the Viewer. The served Sound_Clip paths appear only in `src/ui/sound/clips.ts`. ADR 0003: the Candy_Burst is DOM and SVG outside the 3D scene. ADR 0004: no task creates or edits a GLB, Still_Image or sound file; the Builder delivers the two MP3 files (task 10.2).
- No audio object is created and no Sound_Clip is requested until the Sound_Setting is on.
- Raising `schemaVersion` to 4 makes every test that writes or expects version 3, or seeds version 4 as newer, fail until its task updates it (tasks 1.3 to 1.6 and 12.1). Removing `summary.bonus` (task 8.2) changes the string tests and two E2E specs (task 12.1). Do not weaken a test: change the version, the text or the announcement as Requirement 14.6 allows, and keep the rule. The checkpoints before task 14 therefore run only the test files named in them.
- `tests/unit/sound-assets.test.ts` (task 10.1) fails until the Builder delivers both Sound_Clips and fills their Sound_Sources rows (task 10.2). Checkpoint 11 excludes it; the final checkpoint requires it.
- Property tests use `fast-check` with `numRuns: 200`, one `fc.assert` per property, and the tag comment `// Feature: candy-burst-and-sound, Property N: <property name>` followed by `// **Validates: Requirements …**`. Store tests use the in-memory, spy and throwing adapters and never real time. Celebration and sound tests pass clock values to `runReducer` and use `vi.useFakeTimers()` for UI timers.
- Light Playwright: the E2E specs use the production build and software WebGL. While developing, run one spec file and one project at a time with `--workers=1`, for example `npx playwright test tests/e2e/candy-burst-and-sound.spec.ts --project=phone --workers=1`. Run the whole suite only at the final checkpoint (task 14), with a long timeout (up to 1,800,000 ms): it builds the Site first.
- Ask the user before every commit. Stage files by name, never with `git add -A` or `git add .`. Never push.

## Tasks

- [x] 1. Progress_Store: Schema_Version 4 and the Sound_Setting
  - [x] 1.1 Update the types, the pure rules and the codec
    - `src/progress-store/types.ts`: `schemaVersion = 4`; `SettingsData`; `ProgressData` v4 with `settings` as the last member; `ProgressSnapshot.soundOn`; `SoundSettingChange`; `ProgressStore.setSoundOn(on)`
    - `src/progress-store/rules.ts`: `defaultSettings = { soundOn: false }`; `withSoundOn(data, on)` returning new data, `'unchanged'` or `'invalid'` for a non-boolean; `emptyProgress` at version 4 with `defaultSettings`; `carry` copies `settings`; every existing rule carries `settings` unchanged; `snapshotOf` adds `soundOn`
    - `src/progress-store/codec.ts`: the design's version table (1, 2 and 3 migrate to 4 with sound off; 4 read with `settings` missing meaning no data and damaged meaning sound off; above 4 newer, decided before any shape check); `parseSettings`; one shared `parseV3Members` helper so the version 3 rules are written once; the header comment becomes the table; `parseProgress` never throws; `serialiseProgress` unchanged
    - `src/progress-store/index.ts`: export `SettingsData` and `SoundSettingChange`
    - No import of the Catalog, React, Three.js or the UI; no `Date`, `performance`, `window` or `document`
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 8.1, 8.2, 8.4, 8.6, 8.11_

  - [x] 1.2 Add `setSoundOn` to the store
    - `src/progress-store/store.ts`: `setSoundOn` on the existing re-read, apply, write, notify path with one `setItem` per accepted change; `unchanged` and `invalid` write nothing and return the same snapshot object unless another tab changed storage (then publish once); `sameView` also compares `soundOn`; no write on load; the throwing-adapter, failing-`setItem` and newer-version rules work as for the other operations; never throws
    - _Requirements: 7.5, 7.7, 8.3, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10_

  - [x] 1.3 Extend the test support in `tests/unit/support/progress.ts`
    - Every built `ProgressData` and stored text becomes version 4 with `settings`; add v3 data and text arbitraries (keep the v1 and v2 ones); a damaged-`settings` arbitrary; `setSoundOn(fc.boolean())` and `setSoundOn(fc.anything())` in the operation arbitrary, the model (last accepted value, default false) and `runOperations`; the spy adapter keeps counting `setItem` calls; the existing helpers keep working for the ticket 08, 09 and 11 tests
    - _Requirements: 14.2, 14.6_

  - [x] 1.4 Update the codec tests with Properties 4 and 5
    - **Property 4: Older progress migrates with sound off** and **Property 5: Version 4 progress round-trips**
    - File `tests/unit/progress-codec.test.ts`: replace the version 3 migration and round-trip properties with Properties 4 and 5, keeping their rules; the "newer" examples use version 5 and above; examples "a version 4 text without settings is no data", the damaged `settings` values of the design (`null`, `[]`, `1`, `'on'`, `{}`, `{ soundOn: 'true' }`, `{ soundOn: null }`) give sound off and keep every other member, "a version 4 text breaking a version 3 member rule gets the version 3 outcome", "the stored text carries the schema version 4". `numRuns: 200` and the tag comments
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5, 7.7, 7.8, 7.9, 7.10, 7.12, 7.13**

  - [x] 1.5 Write the Sound_Setting store tests with Property 6
    - **Property 6: The Sound_Setting follows the last accepted setSoundOn**
    - File `tests/unit/progress-sound.test.ts`, one `fc.assert`, with the examples "the Sound_Setting is off for a brand-new user", "the Sound_Setting persists across a new store over the same storage", "version 1, 2 and 3 data each migrate to version 4 with sound off and every other member kept", "a damaged settings member is repaired to sound off and Candy, history, checkpoint, Unlocks and Coach are kept", "an unchanged setSoundOn writes nothing and keeps the snapshot", "a non-boolean setSoundOn is invalid and changes nothing", "setSoundOn sees a change made by another store", "setSoundOn works in memory when storage throws", "a failing setItem keeps the Sound_Setting in memory", "setSoundOn in a newer-version store writes nothing", "other operations keep the Sound_Setting". `numRuns: 200` and the tag comment
    - **Validates: Requirements 7.5, 7.6, 7.7, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 8.11, 8.12, 14.2**

  - [x] 1.6 Update the earlier progress tests
    - Files `tests/unit/progress-store.test.ts`, `progress-rules.test.ts`, `progress-modes.test.ts`, `progress-crypt.test.ts` (and `progress-record.test.ts` if it names a version): version 4 as current, version 5 and above as newer, data with `settings`; add "a version 3 store writes nothing on load and writes version 4 on the first change"; every other assertion unchanged
    - _Requirements: 7.5, 7.6, 14.6, 14.7_

- [x] 2. Checkpoint - Progress_Store block
  - Run `npx tsc --noEmit` and `npx vitest --run tests/unit/progress-codec.test.ts tests/unit/progress-sound.test.ts tests/unit/progress-store.test.ts tests/unit/progress-rules.test.ts tests/unit/progress-modes.test.ts tests/unit/progress-crypt.test.ts tests/unit/progress-record.test.ts tests/unit/coach-name.test.ts tests/unit/progress-boundaries.test.ts tests/unit/module-boundaries.test.ts`. All must exit 0 with no test skipped. Ensure all tests pass, ask the user if questions arise.

- [x] 3. Strings and the pure celebration rules
  - [x] 3.1 Add the strings and update the string tests
    - `src/ui/strings.ts`: add `workout.burst.candy`, `workout.announce.candy`, `workout.announce.candyBonus`, `summary.bonusMoment`, `workout.sound.name`, `workout.sound.on`, `workout.sound.off` as in the design's table; no digit in the four templates. Keep `summary.bonus` for now (task 8.2 removes it with its last use)
    - `tests/unit/strings-format.test.ts`: list the four new templates with their placeholders by hand
    - `tests/unit/strings.test.ts`: "every new candy-burst-and-sound identifier is non-blank"; the Avoid-word, form-claim, saved-claim and blame checks pass over the new ids with no new exception; no digit in the four templates
    - _Requirements: 5.2, 5.7, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7_

  - [x] 3.2 Create the Burst_Rule and the Bonus_Rule
    - `src/ui/workout/burst-rule.ts`: `BurstEvent`, `confirmedCount`, `burstOf(previous, next)` exactly as the design's algorithm; imports from the engine only types and `candyPerSet`
    - `src/ui/workout/bonus-rule.ts`: `bonusOf(view)`; imports from the engine only types and `completionBonus`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.7, 5.1_

  - [x] 3.3 Create the Celebration state
    - `src/ui/workout/celebration.ts`: `burstDurationMs = 1_200`, `bonusDelayMs = 600`, `BurstForm`, `ShownBurst`, `CandyNote`, `CelebrationState`, `CelebrationAction`, `initialCelebration`, `celebrationReducer` (`view`, `expire`, `end` as in the design), `candyAnnouncement(note, panelKey, panelText)`, `BonusStage`, `BonusEvent`, `firstBonusStage`, `nextBonusStage`; no React, no `performance`, no `dispatch`
    - _Requirements: 2.2, 2.3, 2.5, 2.10, 3.4, 3.8, 3.9, 4.1, 4.2, 4.3, 4.5, 4.6, 4.7, 5.3, 6.1, 6.2_

  - [x] 3.4 Create the celebration test support
    - File `tests/unit/support/celebration.ts`: `screenScriptArbitrary` (up to 200 steps of confirm with actual reps 0 to 200, skip Set, skip Rest, pause, Auto_Pause, resume, quit and tick, with waits of 0 to 700,000 ms), building on `commandScriptArbitrary` of `tests/unit/support/workout.ts`; `driveScreen(routine, startAt, script, options)` that turns each step into one `runReducer` action with its clock value and records `workoutView` after each step; a helper that completes a script to the summary by confirming or skipping the remaining Sets
    - _Requirements: 1.6, 5.8, 6.8, 14.1_

  - [x] 3.5 Write the Burst_Rule tests with Property 1
    - **Property 1: One burst per confirmed Set**
    - File `tests/unit/burst-rule.test.ts`, over every Routine in the Catalog, input views deep-frozen; examples "a confirmed Set bursts once with +1", "a skipped Set bursts nothing", "a restored Workout bursts nothing for earlier Sets", "a Stretch of the Cool-down bursts like any Set", "a confirm with a Rest of 0 bursts once", "the final confirm bursts at the summary", "a lower count, a jump of two or a different Set count bursts nothing". `numRuns: 200` and the tag comment
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 14.1, 14.3**

  - [x] 3.6 Write the Bonus_Rule tests with Property 2
    - **Property 2: The bonus shows exactly for a completed Workout**
    - File `tests/unit/bonus-rule.test.ts`; example "the Bonus_Moment shows only when every Set including the Cool-down was confirmed" (Graveyard Shift with every Set confirmed gives `completionBonus`; one skipped Cool-down Stretch gives null; a quit gives null). `numRuns: 200` and the tag comment
    - **Validates: Requirements 5.1, 5.4, 5.8, 14.1, 14.3**

- [x] 4. Sound
  - [x] 4.1 Create the clips constant and the Sound_Player
    - `src/ui/sound/clips.ts`: `SoundClipId` and `soundClipPaths`, the one place that names the served paths
    - `src/ui/sound/sound-player.ts`: `AudioClipHandle`, `AudioBackend`, `SoundPlayer`, `createSoundPlayer(backend)` with `setEnabled`, `setPageHidden`, `play`, `playAfter`, `cancelPending`, `dispose` as in the design: loads both clips once on the first `setEnabled(true)`; plays only while enabled, visible and not disposed; restarts a clip that is still playing; catches synchronous throws and rejected plays; `setEnabled(false)` and `setPageHidden(true)` stop every clip and cancel pending plays; `dispose` stops, cancels and releases; no loop option and no other clip
    - _Requirements: 6.6, 10.1, 10.2, 10.3, 10.5, 10.6, 10.7, 10.8, 10.9, 10.11, 10.13_

  - [x] 4.2 Create the browser Audio_Backend and `useSoundPlayer`
    - `src/ui/sound/browser-audio.ts`: `createBrowserAudioBackend()` wrapping `HTMLAudioElement` exactly as the design (`preload = 'auto'`, `loop = false`, `currentTime = 0` before `play()`, every `play()` rejection and synchronous throw dropped; `release` removes `src` and calls `load()`); elements are created only inside `load`
    - `src/ui/sound/useSoundPlayer.ts`: one player per Workout_Screen mount, created in an effect (null during server rendering), `setEnabled(soundOn)` on change, `setPageHidden` on `visibilitychange`, `dispose` on unmount
    - _Requirements: 10.2, 10.3, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 13.7_

  - [x] 4.3 Write the Sound_Player tests
    - Add a recording fake Audio_Backend to `tests/unit/support/celebration.ts` (`loads`, `plays`, `stops`, `releases`, optional failing or throwing plays)
    - File `tests/unit/sound-player.test.ts` with Vitest fake timers: "no Sound_Clip is loaded or played while the Sound_Setting is off", "turning sound on loads each clip once", "turning sound off and on again loads nothing more", "a burst with sound on plays the Set_Confirmed_Sound from the start", "the Candy_Pop_Sound waits 600 ms", "leaving, hiding or turning sound off cancels a waiting Candy_Pop_Sound", "turning sound off stops a playing clip", "a failed play is dropped and the next one is tried", "a clip asked to play while playing restarts", "hidden pages play nothing and nothing replays", "dispose stops, cancels and releases everything", "only the two clips can play"
    - _Requirements: 6.6, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.11, 10.13, 14.1_

  - [x] 4.4 Write the celebration tests with Property 3
    - **Property 3: Celebrations and sound never change the Workout**
    - File `tests/unit/celebration.test.ts`: Property 3 over every Routine, the four combinations of bursts fed or not (with `expire` and `end` interleaved at random) and sound on or off (a Sound_Player over the recording fake whose plays succeed or reject at random), under fake timers; examples "a burst ends when the panel changes", "a pause ends a burst and resume does not bring it back", "page hidden ends a burst", "a stale expiry never ends a newer burst", "a new burst replaces the showing one", "the burst form is fixed when it starts", "the Candy gained is announced once with the next panel", "a pause and resume during the Rest does not repeat the Candy gained", "a partial summary announces the Candy gained without a bonus", "a completed summary announces the Candy gained and the bonus", "an expiry keeps the live region text", the Bonus stages (`waiting → animating → still`, `hidden` gives `still`, reduced motion starts `still`), and "bursts and sound never change Workout time" on one concrete Graveyard Shift run. `numRuns: 200` and the tag comment
    - **Validates: Requirements 2.2, 2.3, 2.5, 2.10, 2.11, 3.4, 3.8, 3.9, 4.1, 4.2, 4.3, 4.5, 4.6, 4.7, 5.3, 5.11, 6.1, 6.2, 6.5, 6.6, 6.8, 14.1, 14.3**

- [x] 5. Checkpoint - Pure rules and sound block
  - Run `npx tsc --noEmit` and `npx vitest --run tests/unit/burst-rule.test.ts tests/unit/bonus-rule.test.ts tests/unit/celebration.test.ts tests/unit/sound-player.test.ts tests/unit/strings.test.ts tests/unit/strings-format.test.ts tests/unit/module-boundaries.test.ts tests/unit/workout-isolation.test.ts tests/unit/source-rules.test.ts`. All must exit 0 with no test skipped. Ensure all tests pass, ask the user if questions arise.

- [x] 6. Hooks
  - [x] 6.1 Create `useReducedMotion`
    - `src/ui/motion/useReducedMotion.ts`: `useSyncExternalStore` over `matchMedia('(prefers-reduced-motion: reduce)')` and its `change` event; `false` on the server, during hydration and when `matchMedia` is missing
    - _Requirements: 3.4, 13.2_

  - [x] 6.2 Create `useCelebration` and `useBonusMoment`
    - `src/ui/workout/useCelebration.ts`: `useState(initialCelebration)` with the render-phase update when `state.lastView !== view`; an effect keyed on the burst id that starts the `burstDurationMs` timer (`expire`) and calls `sound?.play('setConfirmed')` once per new burst id; `useOnPageHidden` ends a showing burst
    - `src/ui/workout/useBonusMoment.ts`: active at a summary where `bonusOf` gives a value; fixes `firstBonusStage(reducedMotion)` on entry; `playAfter('candyPop', bonusDelayMs)` only if sound is on at that moment; timers for `delayEnded` and `animationEnded`; `hidden` on Page_Hidden; on unmount clears timers and calls `sound?.cancelPending()`; never replays on re-render
    - Neither hook reads `performance`, a Workout_Clock or dispatches a `runReducer` action
    - _Requirements: 2.1, 2.2, 2.3, 2.5, 2.10, 2.11, 3.3, 3.4, 3.7, 3.8, 3.9, 5.3, 6.1, 6.2, 6.5, 10.4, 10.5, 10.11, 10.12_

- [x] 7. Components
  - [x] 7.1 Create the jack-o'-lantern, the Burst_Layer, the Bonus_Moment, the Sound_Toggle and their styles
    - `src/ui/workout/JackOLantern.tsx`: inline SVG, `aria-hidden="true"`, `focusable="false"`, fills through CSS classes using token variables
    - `src/ui/workout/CandyBurst.tsx`: `BurstLayer` (always rendered, `aria-hidden`, `data-burst-layer`) and `CandyBurst` keyed by burst id with `data-candy-burst`, `data-burst-form`, six pieces only for `animated`, and the `workout.burst.candy` text
    - `src/ui/workout/BonusMoment.tsx`: `data-bonus-moment`, `data-bonus-stage`, art `aria-hidden`, pieces only while `animating`, the `summary.bonusMoment` text present from the first render
    - `src/ui/workout/SoundToggle.tsx`: native button with `aria-pressed`, the `workout.sound.name` label and the `aria-hidden` state word `workout.sound.on` or `workout.sound.off`; plays nothing and dispatches nothing
    - `src/ui/workout/Celebration.module.css`: `.layer`, `.burst`, `.lantern`, `.gain`, `.piece`, `.bonus`, `.bonusArt`, `.soundToggle`, `.soundState` as in the design; keyframes animate only `transform` and `opacity`; `[data-burst-form='still']` and a `prefers-reduced-motion: reduce` block turn every animation and transition off; Sound_Toggle at least `3rem` by `3rem` and wrapping at 200% text; tokens only
    - _Requirements: 2.1, 2.6, 2.7, 2.8, 2.9, 2.12, 3.1, 3.2, 3.3, 3.5, 5.2, 5.6, 5.9, 5.10, 9.2, 9.3, 9.5, 9.8, 12.8, 12.9_

- [x] 8. Wiring
  - [x] 8.1 Wire the celebration and the Sound_Toggle into the Workout_Screen
    - `src/ui/workout/WorkoutScreen.tsx`: optional `sound?: WorkoutSound` prop (`on`, `persistent`, `onChange`); a `header` row holding the `h1` and the Sound_Toggle; the `progress.unavailable` line when `sound` is present and not persistent; the live region text from `candyAnnouncement(note, key, announcement)`; a `panelArea` wrapper holding the panel and the `BurstLayer`; `useSoundPlayer`, `useCelebration` and `useBonusMoment` wired as in the design; `bonusMoment` passed to the Summary_Panel (its prop comes from task 8.2, which the dependency graph runs first). The focus-to-heading effect, the dialog, the Viewer and `useWorkoutRun` are unchanged
    - `src/ui/workout/WorkoutScreen.module.css`: `.header` (grid `1fr auto`, wraps under large text) and `.panelArea` (`display: flow-root; position: relative`)
    - _Requirements: 2.1, 2.4, 2.6, 2.11, 2.12, 4.1, 4.2, 4.3, 4.4, 4.5, 6.1, 6.3, 6.4, 9.1, 9.5, 9.9, 9.10, 10.4, 10.10_

  - [x] 8.2 Show the Bonus_Moment on the Summary_Panel and retire `summary.bonus`
    - `src/ui/workout/SummaryPanel.tsx`: `bonusMoment?: BonusMomentView | null` prop; `bonusOf(view)` instead of the outcome check; `BonusMoment` (stage defaults to `still`) replaces the `summary.bonus` line; `summary.noBonus` stays; Candy earned, the balance line and the links unchanged
    - `src/ui/strings.ts`: remove `summary.bonus`; `tests/unit/strings-format.test.ts`: remove its row
    - _Requirements: 3.3, 5.2, 5.3, 5.4, 5.5, 5.6, 5.9, 5.10, 5.11, 12.6, 14.6_

  - [x] 8.3 Pass the Sound_Setting from the Recording_Bridge
    - `src/ui/progress/useProgress.ts`: add `setSoundOn: (on: boolean) => SoundSettingChange`, delegating to the page store
    - `src/ui/progress/RecordedWorkoutScreen.tsx`: build `sound = { on: snapshot?.soundOn ?? false, persistent: snapshot?.persistent ?? true, onChange }` memoised on the two values and pass it to every `WorkoutScreen` it renders, so the Sound_Toggle shows the stored setting from its first render
    - The Read_Only_Bridge files, the Browsing_Screens and the Home_Screen do not use `setSoundOn`
    - _Requirements: 9.4, 9.6, 9.7, 9.9, 9.11, 13.2_

- [x] 9. Scans
  - [x] 9.1 Forbid `setSoundOn` in the Read_Only_Bridge scan
    - `tests/unit/progress-boundaries.test.ts`: add `setSoundOn` to `writeOperationNames`; add a fixture that calls `setSoundOn` in a Read_Only_Bridge file and must be flagged; every existing rule unchanged
    - _Requirements: 9.11, 14.8_

  - [x] 9.2 Add the celebration boundary scan
    - File `tests/unit/celebration-boundaries.test.ts`: `src/ui/sound/` and `src/ui/motion/` import nothing from `@/workout-engine`, `@/progress-store` or `@/viewer`; `burst-rule.ts` imports from the engine only types and `candyPerSet`, `bonus-rule.ts` only types and `completionBonus`; `celebration.ts`, `useCelebration.ts`, `useBonusMoment.ts`, `CandyBurst.tsx`, `BonusMoment.tsx`, `SoundToggle.tsx` and `src/ui/sound/` name no `performance`, no `dispatch` and no engine command; the served paths appear only in `src/ui/sound/clips.ts`; `run.ts` keeps exactly its ten `RunAction` types (a compile-time list); keyframes in `Celebration.module.css` use only `transform` and `opacity`, and the file has a `prefers-reduced-motion: reduce` block; fixtures that must be flagged and that must pass
    - _Requirements: 1.5, 2.8, 3.5, 5.1, 6.1, 6.2, 6.7, 10.1, 13.5_

- [x] 10. Sound assets
  - [x] 10.1 Write the Sound_Sources structure, the readme credits and the sound-assets checks (agent)
    - `assets/sounds/README.md`: the fixed statements (the Sound_Clips are CC0 and free to redistribute inside the MIT-licensed Repository; the Site plays no music) and the table header with the columns file name, title, author, source URL, licence, duration (s) and change; rows left for the Builder
    - `readme.md`: a "Sound effects" credits section with a relative link to `assets/sounds/README.md`
    - File `tests/unit/sound-assets.test.ts`: exactly the two Sound_Clips under `public/` and `src/` among tracked and untracked-unignored files (audio extensions compared case-insensitively); the table parsed into entries, each with every field, `https://` URL, licence exactly `CC0-1.0`, duration a decimal in (0, 2.0], `none` or a change; one entry per clip and no file twice; each clip starts with `ID3` or an MP3 frame sync and is 1 to 51,200 bytes; the CC0 and no-music statements; `readme.md` links `assets/sounds/README.md`. Every failure message names the file or entry and the check
    - This test fails until task 10.2 is done. That is expected; do not skip or loosen it
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8_

  - [x] 10.2 Deliver the two CC0 Sound_Clips (Builder task, done by the user, not the agent)
    - The Builder chooses two CC0 clips (for example from Kenney's CC0 audio packs), each at most 2.0 s and 50 KB as MP3, saves them as `public/assets/sounds/set_confirmed.mp3` and `public/assets/sounds/candy_pop.mp3`, and fills one row each in `assets/sounds/README.md`
    - The agent does not fetch, create or edit these files (ADR 0004); it stops and asks the user when this task is reached, then reruns `npx vitest --run tests/unit/sound-assets.test.ts` once the user reports delivery
    - _Requirements: 11.1, 11.2, 11.4, 11.6_

- [x] 11. Checkpoint - Unit suite
  - Run `npx tsc --noEmit` and `npx vitest --run --exclude tests/unit/sound-assets.test.ts` if task 10.2 is not yet delivered, otherwise `npx vitest --run`. All must exit 0 with no test skipped. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 14.1, 14.2, 14.3, 14.7_

- [x] 12. E2E specs
  - [x] 12.1 Update the E2E support and the earlier E2E specs this ticket changes
    - `tests/e2e/support/progress.ts`: version 4 seeds with `settings` (helpers default to the exported `schemaVersion`); the newer seed is `schemaVersion + 1` (now 5); a seed helper for version 3 text
    - `tests/e2e/candy-and-history.spec.ts`: stored `schemaVersion` 4; full version 4 seeds
    - `tests/e2e/resume-after-refresh.spec.ts`: the version after the first change is 4
    - `tests/e2e/the-crypt.spec.ts`: the stored version after the first change is 4
    - `tests/e2e/workout.spec.ts`: the Bonus_Moment instead of the `summary.bonus` line; live region texts after a confirm carry the Candy gained
    - `tests/e2e/workout-controls.spec.ts`: Bonus_Moment count 0 instead of the `summary.bonus` count; the summary announcement after a final confirm carries the Candy gained
    - `tests/e2e/viewing-earns-nothing.spec.ts` stays unchanged and must pass; no other assertion removed, skipped or loosened
    - _Requirements: 13.6, 14.6, 14.7_

  - [x] 12.2 Add `tests/e2e/candy-burst-and-sound.spec.ts`
    - Both projects. Cover every item of the design's Playwright list: the Candy_Burst with `+1` and `data-burst-form="animated"` gone within 2,000 ms and the live region text; no burst after a skipped Set; the Burst_Layer geometry on the Set, Rest and Summary panels at both viewports and at 200% text on the phone (no overlap with controls or the timer, no layout shift, no pointer input); `reducedMotion: 'reduce'` gives `data-burst-form="still"`, no pieces and no running animation; the Bonus_Moment for `completed` with the live region text, none and `summary.noBonus` for `partial`, links usable during the Bonus_Moment; the Sound_Toggle starts off with no request under `/assets/sounds/`, stays on after a reload, one play of `set_confirmed.mp3` per confirm and one of `candy_pop.mp3` no sooner than 600 ms after the summary heading (with `HTMLMediaElement.prototype.play` stubbed), focus kept and nothing changed on toggle, inert under a Confirm_Dialog; the storage and request footprint; no sound request while browsing Exercises and Stretches; no hydration warning in the four storage states; Persistent_Flag false shows `progress.unavailable` and sound off after a reload
    - _Requirements: 2.1, 2.2, 2.4, 2.6, 2.7, 3.1, 3.2, 3.3, 3.6, 4.1, 4.2, 4.3, 5.2, 5.4, 5.6, 5.10, 6.3, 6.4, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.8, 9.9, 9.10, 10.2, 10.4, 10.5, 10.10, 13.1, 13.2, 13.3, 13.4, 13.6, 13.7, 14.4, 14.5_

- [x] 13. Structure steering
  - [x] 13.1 Update `.kiro/steering/structure.md`
    - In "Current state", mention ticket `12-candy-burst-and-sound`: Schema_Version 4 with the Sound_Setting, the Burst_Rule, Bonus_Rule and Celebration in `src/ui/workout/`, the Sound_Player in `src/ui/sound/`, `useReducedMotion` in `src/ui/motion/`, and the Sound_Toggle on the Workout_Screen; add `src/ui/sound/`, `src/ui/motion/`, `public/assets/sounds/` and `assets/sounds/README.md` to the tracked tree and update the `progress-store/` line; list no path that is absent from the Repository (`tests/unit/repository-rules.test.ts` checks it)
    - _Requirements: 14.9_

- [x] 14. Checkpoint - Final verification
  - Requires task 10.2 to be delivered. Run `npx tsc --noEmit`, `npx vitest --run`, `npm run build` and `npx playwright test` (the whole suite, long timeout, `--workers=1` if the machine struggles). Never run `npm run dev`. All four must exit 0 with no test skipped and no `.only` or `.skip` in any test file; `npm run build` lists every page as statically prerendered. Fix every failure in app code unless Requirement 14.6 allows the test change. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 13.1, 13.5, 14.7, 14.10_

- [x] 15. Commit locally
  - [x] 15.1 Ask the user, then commit
    - Ask the user for permission before committing. Run `git status --short` and show the list. Stage each changed, added or deleted file of this ticket by its exact path, including the two delivered MP3 files, never with `git add -A` or `git add .`; flag any file that looks like a secret. Commit locally with a short message such as `Burst Candy and add sound effects (ticket 12)`. Never push and never amend
    - Leave the User tasks to the user: the real-device eye and ear checks at the end of `design.md`
    - _Requirements: 14.9, 14.10_

## Notes

- No sub-task is marked optional with `*`. The six property tests are required by Requirement 14.3, and every other test sub-task protects a rule Requirement 14 names.
- Task 10.2 is the Builder's job. The agent writes the structure around the sound files and the checks that fail until they arrive; it never fetches or authors audio.
- Each task references specific requirements for traceability. Checkpoints ensure incremental validation.
- Property tests validate the six universal properties of the design; unit and E2E tests validate examples and edge cases.
- Requirements 1.5, 5.1, 6.1, 6.2, 6.7, 10.1 and 13.5 are static rules, checked by the Type_Check, the existing module-boundary and Workout_Engine isolation scans and the scans of tasks 9.1 and 9.2.
- Requirements 2.6, 2.9, 3.6, 9.8, 13.1 to 13.4 and 13.7 are browser behaviour, checked by the E2E spec of task 12.2, the Build output and the eye checks at the end of `design.md`.
- This ticket changes earlier rules openly: the live region now carries the Candy gained after a confirm, the `summary.bonus` line becomes the Bonus_Moment, and Schema_Version 3 becomes 4. Tasks 1.6, 8.2 and 12.1 make the test changes Requirement 14.6 allows and no others.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "3.1", "4.1", "6.1"] },
    { "id": 1, "tasks": ["1.2", "3.2", "4.2"] },
    { "id": 2, "tasks": ["1.3", "3.3"] },
    { "id": 3, "tasks": ["1.4", "1.5", "1.6", "3.4", "6.2"] },
    { "id": 4, "tasks": ["3.5", "3.6", "4.3", "7.1"] },
    { "id": 5, "tasks": ["4.4", "8.2"] },
    { "id": 6, "tasks": ["8.1", "9.2"] },
    { "id": 7, "tasks": ["8.3", "9.1", "10.1"] },
    { "id": 8, "tasks": ["10.2", "12.1"] },
    { "id": 9, "tasks": ["12.2"] },
    { "id": 10, "tasks": ["13.1"] },
    { "id": 11, "tasks": ["15.1"] }
  ]
}
```
