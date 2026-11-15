# Requirements Document

## Introduction

This spec covers ticket `12-candy-burst-and-sound` of the Spooky Coach MVP (`.scratch/spooky-coach-mvp/issues/12-candy-burst-and-sound.md`). It builds on the committed `happy-path-workout`, `skip-pause-quit`, `candy-and-history`, `resume-after-refresh` and `the-crypt` specs. Until now a confirmed Set changes only the panel and the number on the Summary_Panel. This ticket makes every confirmed Set visibly pay out: Candy bursts out of a jack-o'-lantern and shows the Candy gained. The Summary_Panel celebrates the Completion_Bonus when it was earned. Two short CC0 sound effects play on those moments, but only after the user turns sound on. Sound is off by default, a Sound_Toggle sits on the Workout_Screen in every phase, and the choice is kept in the Progress_Store.

Constraints from the ADRs and steering:

- ADR 0001: a website, phone-first, also good on a laptop. The Candy_Burst and the Sound_Toggle work on a portrait phone and on a laptop.
- ADR 0002: no backend. The Sound_Setting joins the one existing `localStorage` key as a new member of the Progress_Data. **No ADR conflict.** Losing it on cleared storage or a new device is accepted; the Site then falls back to sound off.
- ADR 0003: the 3D budget (≤ 35k triangles, ≤ 4 materials, no shadows, no post-processing) is unchanged. The Candy_Burst is drawn by the UI outside the 3D scene, so it adds nothing to the Viewer. The sound files are CC0, which ADR 0003 already allows as a fallback licence for assets; they are not 3D assets and are not produced through Blender. **No ADR conflict.**
- ADR 0004: app code is built through this spec. The two sound files are delivered files that app code consumes, like the GLBs. **No ADR conflict.**
- Product steering: 1 Candy per confirmed Set, Stretches included; +5 only when every Set, Cool-down included, is confirmed; skipped Sets earn 0; sound effects are a few CC0 clips, off by default, with a mute/unmute button; no music; with reduced motion a simple "+1" replaces the Candy burst; never claim or imply "perfect form".
- Tech steering: the Workout_Engine stays pure (no React, Three.js, storage, timers or audio). The Progress_Store owns settings (sound on/off) behind an injected Storage_Adapter with a Schema_Version for migrations. Viewer speed never affects Workout time, and neither does the Candy_Burst or any sound. The render loop stops when the Viewer is paused or hidden. All user-facing strings come from the Strings_Module. The agent never runs the dev server. Shell is PowerShell on Windows.
- The glossary terms Candy, Set, Workout, Coach, Completion_Bonus, Cool-down and Workout outcome are used exactly. The Avoid words (points, coins, score, XP, session, status, result, avatar, trainer, model, character, item, cosmetic, skin, buy, purchase) never appear in UI text, identifiers, tests or comments.

### Scope

In scope: the pure Burst_Rule and Bonus_Rule; the Candy_Burst on the Workout_Screen for every confirmed Set; the Reduced_Motion_Burst; the Bonus_Moment on the Summary_Panel; the Candy gained in the Workout_Screen's live region; Progress_Data Schema_Version 4 with the Sound_Setting and its migration from versions 1, 2 and 3; the `setSoundOn` operation of the Progress_Store; the Sound_Toggle on the Workout_Screen; the Sound_Player with its injected Audio_Backend; the two Sound_Clips, their Sound_Sources file and the repository checks on them; the strings, tests, scans and steering this ticket changes.

Out of scope, with the ticket that owns it (checked against `.scratch/spooky-coach-mvp/issues/`):

- The full accessibility pass, including the check with VoiceOver or TalkBack on a real phone (ticket 13). This ticket meets the accessibility rules for what it adds, including the reduced-motion "+1" that ticket 13 lists, because a Candy_Burst that ignored the Reduced_Motion_Preference would break the product steering the day it ships.
- The golden-path smoke test (ticket 14). This ticket does not change its path; the Sound_Toggle stays off by default, so the smoke test needs no sound step.
- A Settings screen. The UI shell lists one, but no ticket up to 12 builds it. The Sound_Toggle lives on the Workout_Screen, which is where the ticket asks for it.
- Sounds anywhere outside the Workout_Screen (for example on an Unlock in the Crypt), music, voice narration, volume control and haptics.
- A Candy_Burst for the Welcome gift, for a Discard from the Resume_Prompt, or on the History_Screen.

### Repository state at spec time

Read from the working tree when this spec was written:

- `src/progress-store/types.ts`: `schemaVersion` is 3. `ProgressData` is `{ schemaVersion: 3, candy, welcomeGiftGranted, history, checkpoint, unlocks, coach }`. `ProgressSnapshot` has no settings member. `codec.ts` holds a version table (`< 1` none; `1` → 2 → 3; `2` → 3; `3` read, with `coach` missing meaning no data and each `coach` member repaired on its own; `> 3` newer) and says "The next schema version adds one row here". `store.ts` re-reads storage before every change, writes once per change with one `setItem`, writes nothing on load, and works in memory only for a throwing adapter or a newer version.
- `src/ui/progress/useProgress.ts` exposes the one page store's snapshot and its operations; `RecordedWorkoutScreen.tsx` (the Recording_Bridge) gates the Workout route on the snapshot and renders `WorkoutScreen` only after the snapshot is read. Only `src/ui/progress/` and `src/progress-store/` import `@/progress-store` (`tests/unit/progress-boundaries.test.ts`).
- `src/ui/workout/WorkoutScreen.tsx` renders one panel per phase, keeps one `role="status"` live region that changes only when the panel changes, and passes `appearance` and `hold` to the Viewer through `CoachViewer`. `run.ts` holds the pure `runReducer` over Workout_Engine commands.
- `src/workout-engine/candy.ts` exports `candyPerSet = 1` and `completionBonus = 5`. Every `WorkoutView` carries `candyEarned` and `results` (one Set_Result per Set_Slot). `SummaryView` carries `bonusIncluded`. A confirm of the final Set moves straight to `summary`; a confirm with a Rest of 0 seconds moves straight to the next Set.
- `src/ui/workout/SummaryPanel.tsx` shows the Workout outcome, the Sets confirmed and skipped, the Active_Time, the Candy earned, the `summary.bonus` or `summary.noBonus` text and the Candy_Balance.
- `src/viewer/browser/useViewerEnvironment.ts` reads the Reduced_Motion_Preference with `matchMedia('(prefers-reduced-motion: reduce)')`. Decorations and the Loading_State switch their CSS animation off under `prefers-reduced-motion: reduce`.
- `src/ui/theme/tokens.ts` is the only file that holds colour literals (`tests/unit/source-rules.test.ts`). `orange` (`#ff8a1f`) and `purple` exist.
- No audio file, audio code or `public/assets/sounds/` folder exists. `public/assets/coach/` holds the GLBs and `assets/coach/README.md` is the asset contract for them.

### Interpretations made

- **Which moment plays which sound.** The ticket names two sound effects, "candy pop" and "Set confirmed". Both on every confirmed Set would play two clips at the same instant. This spec therefore plays the Set_Confirmed_Sound with every Candy_Burst and the Candy_Pop_Sound with the Bonus_Moment, which is the larger Candy celebration. The final Set of a completed Workout plays the Set_Confirmed_Sound first and the Candy_Pop_Sound after the Bonus_Delay.
- **What counts as a confirmed Set.** The Burst_Rule compares two consecutive Workout_Views and fires when the number of Set_Results equal to `confirmed` grows by exactly one. This covers every path out of a confirm (to a Rest, straight to the next Set when the Rest is 0 seconds, and to the summary), counts Stretches like any other Set, and never fires for a skip, a quit, a pause, a resume, an Auto_Pause, a tick or a restore.
- **The Candy gained is the per-Set Candy.** The Candy_Burst shows `+1` (from `candyPerSet`, not a literal). The Completion_Bonus is shown only by the Bonus_Moment, so the user sees each rule once.
- **A restored Workout gets no burst for old Sets.** A Workout restored from a Stored_Checkpoint starts with the Candy it already earned. The Burst_Rule treats the restored view as the first view, so nothing bursts until the user confirms a new Set.
- **The burst is decoration; the live region carries the meaning.** The Candy_Burst is hidden from assistive technology. The Workout_Screen's existing live region announces the Candy gained together with the next panel, so a screen-reader user hears it once and the live region still never carries a timer.
- **The burst never touches the Workout.** The Candy_Burst lives in UI state outside the run state of `runReducer`. It reads no Workout_Clock, calls no Workout_Engine command, adds no tick, blocks no input and covers no control. A Candy_Burst that is still showing when the panel changes, when the user pauses or when the page becomes hidden simply ends; it is never replayed.
- **Reduced motion.** While the Reduced_Motion_Preference is on, the Reduced_Motion_Burst replaces the Candy_Burst: the jack-o'-lantern and the text `+1` appear still, with no movement, scaling, fading or flying Candy, for the same Burst_Duration. The Bonus_Moment follows the same rule.
- **Schema_Version 4 with a `settings` member.** The Sound_Setting is stored as `settings: { soundOn: boolean }`, so later settings join the same member. Versions 1, 2 and 3 migrate with `soundOn: false`. Matching the `coach` rule of Schema_Version 3, a version 4 text without a `settings` member is no data, and a `settings` member that is present but damaged is repaired to sound off while every other member is kept.
- **Sound is loaded only after it is turned on.** While the Sound_Setting is off, the Site requests no Sound_Clip and creates no audio object, so a user who never turns sound on downloads nothing extra. The Sound_Player loads both Sound_Clips when the Sound_Setting becomes on and plays them only in response to a confirm, which is always a user action, so browser autoplay rules are met.
- **Sound failure is silent.** A Sound_Clip that fails to load or to play leaves the Workout and the Candy_Burst working. The Site shows no error for it; the Sound_Toggle still reflects the stored choice.
- **The sound files are delivered by the Builder.** The agent cannot fetch binary files from the web. The Builder chooses two CC0 clips (for example from Kenney's CC0 audio packs), converts them to MP3, puts them under `public/assets/sounds/` and lists them in `assets/sounds/README.md`, the Sound_Sources file. The Unit_Suite fails until both files and their entries exist, so the ticket cannot be closed without them.
- **The Sound_Toggle sits outside the panels.** The Sound_Toggle is rendered once on the Workout_Screen next to the Routine heading, so it stays in the same place, keeps focus and stays reachable in the Preparing_Panel, Set_Panel, Rest_Panel, Paused_Panel and Summary_Panel, and while a Confirm_Dialog is closed. While a Confirm_Dialog is open the rest of the page is inert, as it is today.

## Glossary

- **Site**, **Strings_Module**, **Home_Screen**, **Phone_Viewport**, **Laptop_Viewport**, **Build**, **Type_Check**, **Unit_Suite**, **E2E_Suite**, **Builder**: As defined in the `spooky-site-skeleton` spec.
- **Catalog**, **Exercise_Entry**, **Viewer**, **Playback_Speed**, **Render_Loop**, **Reduced_Motion_Preference**, **Loading_State**: As defined in the `exercise-page-3d-coach` and `catalog-and-stretches` specs.
- **Workout_Engine**, **Workout_Clock**, **Set_Slot**, **Completion_Bonus**, **Workout_View**, **Workout_Screen**, **Preparing_Panel**, **Set_Panel**, **Rest_Panel**, **Summary_Panel**: As defined in the `happy-path-workout` spec.
- **Set_Result**, **Skipped_Set**, **Paused_Panel**, **Confirm_Dialog**, **Page_Hidden**, **Auto_Pause**, **Coach_Hold**: As defined in the `skip-pause-quit` spec.
- **Progress_Store**, **Storage_Adapter**, **Storage_Key**, **Progress_Data**, **Schema_Version**, **Candy_Balance**, **Progress_Snapshot**, **Persistent_Flag**, **Recording_Bridge**, **History_Screen**: As defined in the `candy-and-history` spec. **Progress_Data**, **Schema_Version** and **Progress_Snapshot** are extended below.
- **Stored_Checkpoint**, **Resume_Prompt**: As defined in the `resume-after-refresh` spec.
- **Unlock_Record**, **Coach_Customisation**, **Read_Only_Bridge**, **Browsing_Screens**, **Crypt_Screen**: As defined in the `the-crypt` spec.
- **Coach**, **Candy**, **Welcome gift**, **Exercise**, **Stretch**, **Routine**, **Cool-down**, **Workout**, **Set**, **Workout outcome**: As defined in CONTEXT.md and the product steering.
- **Confirmed_Count**: The number of Set_Results equal to `confirmed` in a Workout_View.
- **Burst_Rule**: The pure function that takes the previous Workout_View (or none) and the next Workout_View and returns either no Burst_Event or one Burst_Event.
- **Burst_Event**: What the Burst_Rule returns for one confirmed Set: the Candy gained (`candyPerSet`) and the 1-based position of the confirmed Set in the Workout.
- **Candy_Burst**: The animated jack-o'-lantern on the Workout_Screen from which Candy pieces burst, with the text `+1`, shown for one Burst_Event.
- **Reduced_Motion_Burst**: The still form of the Candy_Burst shown while the Reduced_Motion_Preference is on: the jack-o'-lantern and the text `+1`, with no motion.
- **Burst_Duration**: How long one Candy_Burst or Reduced_Motion_Burst is shown: 1,200 ms.
- **Burst_Layer**: The part of the Workout_Screen that shows the Candy_Burst. It overlaps no control, takes no pointer input and changes no layout.
- **Bonus_Rule**: The pure function that takes a Summary_View and returns the Completion_Bonus when `bonusIncluded` is true and nothing otherwise.
- **Bonus_Moment**: The celebration on the Summary_Panel of a Workout that earned the Completion_Bonus: a jack-o'-lantern with a Candy_Burst and the text that the Completion_Bonus of 5 Candy was earned for confirming every Set, Cool-down included.
- **Bonus_Delay**: The time between the Summary_Panel appearing and the Bonus_Moment's animation and Candy_Pop_Sound starting: 600 ms, so that the final Set's Candy_Burst is seen first.
- **Sound_Setting**: The stored choice whether sound effects play: on or off. Off by default.
- **Settings_Data**: The `settings` member of Progress_Data Schema_Version 4: `{ soundOn: boolean }`.
- **Sound_Toggle**: The button on the Workout_Screen that turns the Sound_Setting on and off. It is the ticket's mute/unmute button.
- **Sound_Clip**: One delivered sound effect file under `public/assets/sounds/`.
- **Set_Confirmed_Sound**: The Sound_Clip `public/assets/sounds/set_confirmed.mp3`, served at `/assets/sounds/set_confirmed.mp3`, played with every Candy_Burst.
- **Candy_Pop_Sound**: The Sound_Clip `public/assets/sounds/candy_pop.mp3`, served at `/assets/sounds/candy_pop.mp3`, played with the Bonus_Moment.
- **Sound_Sources**: The file `assets/sounds/README.md` that lists, for each Sound_Clip, its file name, title, author, source URL, licence (`CC0-1.0`), duration in seconds and any change the Builder made.
- **Sound_Player**: The UI module that loads and plays the Sound_Clips through an injected Audio_Backend, and only while the Sound_Setting is on.
- **Audio_Backend**: The small interface the Sound_Player uses to load and play a clip. The browser implementation wraps `HTMLAudioElement`; tests use a recording fake.
- **Workout_Live_Region**: The one `role="status"` element of the Workout_Screen that announces panel changes.
- **Locale**, **Repository**: As defined in the `spooky-site-skeleton` spec.
- **Active_Time**: As defined in the `skip-pause-quit` spec (the time from the start to the end of the Workout, minus all paused time).
- **History_Entries**: The plural of History_Entry: the stored Workout history of the Progress_Data, as defined in the `candy-and-history` spec.
- **Summary_View**: The Workout_View in the `summary` phase (the Workout_Engine's `SummaryView` type), which carries the Workout outcome, the Sets confirmed and skipped, the Active_Time and `bonusIncluded`.

## Requirements

### Requirement 1: The Burst_Rule

**User Story:** As the Builder, I want one pure rule that decides when Candy bursts, so that every confirmed Set bursts exactly once and nothing else ever does.

#### Acceptance Criteria

1. WHEN the Confirmed_Count of the next Workout_View is exactly one greater than the Confirmed_Count of the previous Workout_View, THE Burst_Rule SHALL return one Burst_Event whose Candy gained equals `candyPerSet` and whose position equals the 1-based index of the Set_Slot whose Set_Result changed to `confirmed` between the two Workout_Views.
2. WHEN there is no previous Workout_View, including the first view of a new Workout and the first view of a Workout restored from a Stored_Checkpoint with any Confirmed_Count from 0 to the number of Set_Slots, THE Burst_Rule SHALL return no Burst_Event.
3. WHEN the Confirmed_Count of the next Workout_View equals the Confirmed_Count of the previous Workout_View, which covers a skip Set, a skip Rest, a pause, an Auto_Pause, a resume, a quit and a tick, THE Burst_Rule SHALL return no Burst_Event.
4. WHEN the Confirmed_Count grows by exactly one, THE Burst_Rule SHALL return a Burst_Event whether the next Workout_View is in the `resting`, `exercising` or `summary` phase, whether the confirmed Set belongs to an Exercise or to a Stretch of the Cool-down, and whether a rep Set was confirmed with any actual reps from 0 to 200.
5. THE Burst_Rule SHALL live in `src/ui/workout/`, SHALL be a pure function of its two inputs that returns the same output for the same inputs and leaves both input Workout_Views unchanged, and SHALL import from the Workout_Engine only its public types and `candyPerSet`.
6. THE Burst_Rule SHALL satisfy a model-based property over every Routine in the Catalog, checked with `fast-check` at `numRuns` of 200 (Requirement 14 criterion 3), each run being up to 200 commands drawn from confirm, skip Set, skip Rest, pause, Auto_Pause, resume, quit and tick. In every run, the number of Burst_Events SHALL equal the Confirmed_Count of the final Workout_View. The sum of their Candy gained SHALL equal the final `candyEarned` minus the Completion_Bonus when `bonusIncluded` is true, and the final `candyEarned` when it is false. No two Burst_Events in one run SHALL carry the same position.
7. IF the Confirmed_Count of the next Workout_View is lower than, or more than one greater than, the Confirmed_Count of the previous Workout_View, or the two Workout_Views have different numbers of Set_Slots, THEN THE Burst_Rule SHALL return no Burst_Event.

### Requirement 2: The Candy_Burst on the Workout_Screen

**User Story:** As a user in a Workout, I want Candy to burst out of a jack-o'-lantern when I confirm a Set, so that each Set feels rewarding.

#### Acceptance Criteria

1. WHILE the Reduced_Motion_Preference is off, WHEN the Burst_Rule returns a Burst_Event, THE Workout_Screen SHALL show exactly one Candy_Burst in the Burst_Layer within the same render that shows the next Workout_View's panel, with a jack-o'-lantern and the text `+` followed by the Burst_Event's Candy gained (`+1` while `candyPerSet` is 1), taken from the Strings_Module.
2. WHEN a Candy_Burst has been shown for the Burst_Duration of 1,200 ms, measured by a UI timer that is separate from the Workout_Clock, THE Workout_Screen SHALL remove the Candy_Burst from the Burst_Layer, leaving no jack-o'-lantern and no `+1` text behind.
3. WHEN a new Burst_Event arrives while a Candy_Burst is showing, THE Workout_Screen SHALL replace the showing Candy_Burst with a new Candy_Burst for the new Burst_Event and SHALL restart the Burst_Duration from the new Burst_Event, so that at most one Candy_Burst shows at any moment.
4. WHEN the confirm of the final Set moves the Workout to the `summary` phase, THE Workout_Screen SHALL show that Set's Candy_Burst in the Burst_Layer stacked above the Summary_Panel for the full Burst_Duration, even though the Summary_Panel shows no Viewer.
5. WHEN the user pauses the Workout, the Workout pauses through Auto_Pause, or the page becomes Page_Hidden while a Candy_Burst is showing, THE Workout_Screen SHALL remove the Candy_Burst at once and SHALL not show it again on resume or when the page becomes visible.
6. THE Burst_Layer SHALL overlap the bounding box of no button, text field or timer of the Workout_Screen at the Phone_Viewport and at the Laptop_Viewport, SHALL receive no pointer, touch or keyboard input and no focus, and SHALL shift the position and size of no panel element by any pixel when a Candy_Burst appears or ends.
7. THE Candy_Burst SHALL be marked hidden from assistive technology, so that it is never read out on its own.
8. THE Candy_Burst SHALL animate only `transform` and `opacity`, SHALL take every colour from the theme tokens, and SHALL be drawn by the UI outside the Viewer's 3D scene.
9. THE Candy_Burst SHALL draw no frame of the Viewer and SHALL leave the Render_Loop's state unchanged, so that a paused, held, hidden or scrolled-away Viewer stays stopped.
10. WHEN the panel of the Workout_Screen changes while a Candy_Burst is showing, for any reason other than the confirm that produced its Burst_Event (including a skip Rest, a skip Set, the end of a Rest and a quit), THE Workout_Screen SHALL remove the Candy_Burst at once and SHALL not show it again.
11. THE Workout_Screen SHALL show, start and remove a Candy_Burst without calling any Workout_Engine command, adding any tick or reading the Workout_Clock, so that the remaining timer, the Active_Time and the Candy earned of a Workout are identical whether or not a Candy_Burst was shown.
12. WHILE a Candy_Burst is showing, THE Workout_Screen SHALL accept every input of the current panel (confirm, skip, pause, rep field and Sound_Toggle) exactly as it does when no Candy_Burst is showing.

### Requirement 3: Reduced motion

**User Story:** As a user with reduced motion turned on, I want a simple "+1" instead of the Candy burst, so that I do not feel sick.

#### Acceptance Criteria

1. WHILE the Reduced_Motion_Preference is on, WHEN the Burst_Rule returns a Burst_Event, THE Workout_Screen SHALL show one Reduced_Motion_Burst in the Burst_Layer in place of the Candy_Burst, with the text `+1` built from the Burst_Event's Candy gained (`candyPerSet`) and from the Strings_Module, and with the same Burst_Layer rules as the Candy_Burst: it overlaps no button, text field or timer, takes no pointer or keyboard input, causes no layout shift and is hidden from assistive technology.
2. THE Reduced_Motion_Burst SHALL show the jack-o'-lantern and the text `+1` at one fixed position, size and opacity from the moment it appears until it is removed, with no CSS animation, no CSS transition, no movement, scaling, rotation or fading, and no Candy pieces.
3. WHILE the Reduced_Motion_Preference is on, WHEN the Summary_Panel shows the Bonus_Moment, THE Summary_Panel SHALL show the Bonus_Moment's jack-o'-lantern and text in their final position from the moment the Summary_Panel appears, with no Candy pieces, no CSS animation or transition, and no wait for the Bonus_Delay before the jack-o'-lantern and text appear.
4. THE Site SHALL read the Reduced_Motion_Preference from the media query `(prefers-reduced-motion: reduce)`. WHEN that preference changes, THE Site SHALL use the new value for the next Burst_Event and the next Bonus_Moment, and SHALL leave the form of any Candy_Burst or Reduced_Motion_Burst already showing unchanged until it is removed.
5. THE Site SHALL also switch off every Candy_Burst and Bonus_Moment animation and transition through a `prefers-reduced-motion: reduce` CSS media query, so that no animation runs under the Reduced_Motion_Preference before the Site has read the preference in script or when the preference cannot be read in script.
6. THE server-rendered HTML of the Workout route SHALL contain no Candy_Burst, no Reduced_Motion_Burst and no Bonus_Moment.
7. WHEN a Reduced_Motion_Burst has been shown for the Burst_Duration of 1,200 ms, THE Workout_Screen SHALL remove the Reduced_Motion_Burst.
8. WHEN a new Burst_Event arrives while a Reduced_Motion_Burst is showing, THE Workout_Screen SHALL replace the showing Reduced_Motion_Burst with a new one for the new Burst_Event and restart the Burst_Duration, so that at most one Reduced_Motion_Burst shows at a time.
9. WHEN the user pauses, the Workout pauses through Auto_Pause, or the page becomes Page_Hidden while a Reduced_Motion_Burst is showing, THE Workout_Screen SHALL remove the Reduced_Motion_Burst and SHALL not show it again.

### Requirement 4: Candy gained in the live region

**User Story:** As a screen-reader user, I want to hear the Candy I gained when I confirm a Set, so that I get the same reward as a sighted user.

#### Acceptance Criteria

1. WHEN the Burst_Rule returns a Burst_Event and the next Workout_View is in the `resting` or `exercising` phase, THE Workout_Live_Region SHALL replace its content once with one text from the Strings_Module that gives the Candy gained (the value of `candyPerSet`, not a literal) first, followed by the announcement of the new Rest_Panel or Set_Panel. This includes a confirm with a Rest of 0 seconds that moves straight to the next Set, which counts as a panel change.
2. WHEN the Summary_Panel appears after a Burst_Event and the Bonus_Rule returns the Completion_Bonus, THE Workout_Live_Region SHALL replace its content once with one text from the Strings_Module. In order, the text gives the Candy gained for the final Set (`candyPerSet`), the Completion_Bonus earned (the value of `completionBonus`, not a literal) and the summary announcement. The text SHALL appear when the Summary_Panel appears, not after the Bonus_Delay.
3. WHEN the Summary_Panel appears after a Burst_Event and the Bonus_Rule returns nothing (a partial Workout outcome), THE Workout_Live_Region SHALL replace its content once with one text from the Strings_Module that gives the Candy gained for the final Set, followed by the summary announcement, with no Completion_Bonus text.
4. THE Workout_Live_Region SHALL change only when the panel changes, as before this ticket. It SHALL carry no timer text and no text that describes the Candy_Burst, the Reduced_Motion_Burst or the Bonus_Moment animation.
5. WHEN the panel changes without a Burst_Event, THE Workout_Live_Region SHALL announce only the new panel, with no Candy gained text. This covers a skipped Set, a skip Rest, a pause, an Auto_Pause, a resume, a quit to an abandoned summary and the first panel of a new or restored Workout.
6. THE Workout_Live_Region SHALL announce the Candy gained for a given confirmed Set exactly once. A later panel change, including a pause and resume during the following Rest, SHALL not repeat it.
7. THE Workout_Live_Region SHALL announce the same text for a Burst_Event whatever the Reduced_Motion_Preference and the Sound_Setting are, and whether the Sound_Clips loaded or failed.

### Requirement 5: The Bonus_Moment

**User Story:** As a user who confirmed every Set including the Cool-down, I want the summary to celebrate my +5 bonus, so that finishing everything feels worth it.

#### Acceptance Criteria

1. THE Bonus_Rule SHALL return the Completion_Bonus (the value of `completionBonus`) for a Summary_View whose `bonusIncluded` is true, SHALL return nothing for a Summary_View whose `bonusIncluded` is false, SHALL live in `src/ui/workout/`, SHALL be a pure function of its one input, and SHALL import from the Workout_Engine only its public types and `completionBonus`.
2. WHEN the Summary_Panel appears with a Summary_View for which the Bonus_Rule returns the Completion_Bonus, THE Summary_Panel SHALL show the Bonus_Moment with a jack-o'-lantern and a text from the Strings_Module that says the Completion_Bonus of 5 Candy was earned for confirming every Set, Cool-down included, with the 5 built from `completionBonus` and not written as a literal.
3. WHILE the Reduced_Motion_Preference is off, WHEN the Summary_Panel appears with the Bonus_Moment, THE Summary_Panel SHALL start the Bonus_Moment's Candy_Burst animation no earlier than the Bonus_Delay (600 ms) after the Summary_Panel appears, SHALL run it exactly once for the Burst_Duration (1,200 ms), SHALL then keep the jack-o'-lantern and the text shown without motion until the user leaves the Summary_Panel, and SHALL not replay the animation when the Summary_Panel re-renders or the Candy_Balance changes.
4. IF the Bonus_Rule returns nothing for the Summary_View, which happens when the Workout outcome is `partial` or `abandoned`, THEN THE Summary_Panel SHALL show no Bonus_Moment, no jack-o'-lantern and no Candy_Burst, and SHALL keep the existing `summary.noBonus` text.
5. THE Bonus_Moment SHALL replace the existing `summary.bonus` line, so that the Summary_Panel states the Completion_Bonus exactly once.
6. THE Bonus_Moment's text SHALL be present in the Summary_Panel and exposed to assistive technology from the moment the Summary_Panel appears, without waiting for the Bonus_Delay, while the jack-o'-lantern and the Candy pieces SHALL be hidden from assistive technology.
7. THE Bonus_Moment's text SHALL refer only to the Sets confirmed, the Cool-down and the Completion_Bonus, and SHALL contain none of the words "perfect", "form", "technique", "flawless" or any other claim about the quality of the user's movement.
8. FOR ALL Routines in the Catalog and FOR ALL sequences of Workout_Engine commands that reach the summary, the Bonus_Rule SHALL return the Completion_Bonus exactly when the Workout outcome is `completed` (invariant property).
9. WHILE the Reduced_Motion_Preference is on, WHEN the Summary_Panel appears with the Bonus_Moment, THE Summary_Panel SHALL show the jack-o'-lantern and the text still from the moment the Summary_Panel appears, with no movement, scaling, fading or flying Candy.
10. WHILE the Bonus_Moment is showing, including during the Bonus_Delay and its animation, THE Summary_Panel SHALL keep every one of its controls visible, uncovered and usable, and the Bonus_Moment SHALL take no pointer input and SHALL not shift the position of any other element of the Summary_Panel.
11. THE Bonus_Moment SHALL change neither the Candy earned nor the Candy_Balance shown on the Summary_Panel, nor the Active_Time, nor what the Recording_Bridge records for the Workout.

### Requirement 6: Bursts never change the Workout

**User Story:** As a user, I want the Candy burst and the sounds to leave my Workout time and Candy untouched, so that the celebration never costs me anything.

#### Acceptance Criteria

1. THE Workout_Screen SHALL keep the state of the Candy_Burst, the Bonus_Moment and the Sound_Player outside the run state of `runReducer`, and THE `runReducer` SHALL have the same commands, inputs and outputs after this ticket as before it.
2. THE Candy_Burst, the Bonus_Moment and the Sound_Player SHALL read no Workout_Clock value, SHALL call no Workout_Engine command, SHALL dispatch no `runReducer` action and SHALL schedule no tick of the Workout_Clock.
3. WHILE a Candy_Burst, a Reduced_Motion_Burst or a Bonus_Moment is showing, THE Workout_Screen SHALL apply a pointer, touch or keyboard activation of any control of the current panel in the same event that would apply it with no burst showing, with no added wait, no ignored input and no change in focus.
4. WHILE a Candy_Burst, a Reduced_Motion_Burst or a Bonus_Moment is showing, THE Burst_Layer SHALL take no pointer input, SHALL overlap the bounding box of no control of the current panel or of the Sound_Toggle at the Phone_Viewport and the Laptop_Viewport, and SHALL move no element of the Workout_Screen's layout.
5. WHEN the panel changes, the user pauses, an Auto_Pause happens or the page becomes Page_Hidden while a Candy_Burst, a Reduced_Motion_Burst or a Bonus_Moment is showing, THE Workout_Screen SHALL end that burst at once, SHALL not replay it, and SHALL leave the Workout_View, the Candy earned and the Workout_Clock exactly as the same action would leave them with no burst showing.
6. IF a Sound_Clip fails to load or to play, THEN THE Sound_Player SHALL drop that play without throwing, THE Workout_Screen SHALL show no error for it and SHALL keep the Workout_View, the Candy earned, the Candy_Burst and the Sound_Toggle state the same as when the play succeeds.
7. THE Workout_Engine SHALL gain no import, file or export for this ticket, and THE existing Workout_Engine isolation scan SHALL pass unchanged.
8. THE Unit_Suite SHALL check, for every Routine in the Catalog and for generated sequences of Workout_Screen actions (confirm Set with actual reps, skip Set, skip Rest, pause, resume, Auto_Pause, quit, tick) with their Workout_Clock values, that the Workout_Views produced, the final Candy earned, the Workout outcome and the Active_Time are equal across all four combinations of Candy_Bursts shown or not shown and Sound_Setting on or off (metamorphic property).

### Requirement 7: Progress_Data Schema_Version 4 and its migration

**User Story:** As a returning user, I want my Candy, history, Unlocks, Coach and unfinished Workout to survive the update that adds sound, so that the update costs me nothing.

#### Acceptance Criteria

1. WHEN the Progress_Store writes Progress_Data, THE Progress_Store SHALL write one JSON text under the same Storage_Key with one `setItem` call, holding the Schema_Version 4, every Schema_Version 3 member (`candy`, `welcomeGiftGranted`, `history`, `checkpoint`, `unlocks`, `coach`) and a `settings` member that holds the Settings_Data `{ soundOn: boolean }` and no other member.
2. WHEN the stored text is valid Progress_Data of Schema_Version 3, THE Progress_Store SHALL report in its Progress_Snapshot the same Candy_Balance, Welcome gift flag, History_Entries in the same order, Stored_Checkpoint, Unlock_Records and Coach_Customisation that the Schema_Version 3 parsing gave before this ticket, and the Sound_Setting off.
3. WHEN the stored text is valid Progress_Data of Schema_Version 1 or 2, THE Progress_Store SHALL migrate it through Schema_Version 3 with the same rules as before this ticket (version 1: no Stored_Checkpoint; versions 1 and 2: no Unlock_Records and the default Coach_Customisation) and SHALL report the Sound_Setting off.
4. WHEN the stored text is valid Progress_Data of Schema_Version 4, THE Progress_Store SHALL report in its Progress_Snapshot the stored Candy_Balance, Welcome gift flag, History_Entries, Stored_Checkpoint, Unlock_Records and Coach_Customisation, and the Sound_Setting on exactly when the stored `soundOn` is `true`.
5. WHEN a Progress_Store is created over stored text of Schema_Version 1, 2, 3 or 4, including text whose `settings` member was repaired under criterion 9, THE Progress_Store SHALL make no `setItem` call on the Storage_Adapter until the first change (a Welcome gift grant, a recorded Workout, a Stored_Checkpoint save or clear, an Unlock, a Coach_Customisation change or a `setSoundOn` call).
6. WHEN the first change is made after a Progress_Store was created over stored text of Schema_Version 1, 2 or 3, THE Progress_Store SHALL write the whole Progress_Data with the Schema_Version 4, the migrated members and the Settings_Data from the current Sound_Setting.
7. IF the stored Schema_Version is an integer greater than 4, THEN THE Progress_Store SHALL decide this before any shape check, work in memory only, make no `setItem` call on the Storage_Adapter, leave the stored text unchanged, set the Persistent_Flag to false and report the Sound_Setting off until `setSoundOn` changes it in memory.
8. IF stored Schema_Version 4 data lacks the `settings` member, THEN THE Progress_Store SHALL treat the text as no data, giving the same Progress_Snapshot as a brand-new user (Candy_Balance 0, Welcome gift not yet granted, no History_Entries, no Stored_Checkpoint, no Unlock_Records, the default Coach_Customisation, Sound_Setting off), as it does for a missing `coach` member.
9. IF the stored `settings` member of Schema_Version 4 data is present but is not an object, is `null`, is an array, or holds a `soundOn` member that is missing or not a boolean, THEN THE Progress_Store SHALL report the Sound_Setting off and SHALL keep every other member of the Progress_Data unchanged.
10. IF stored Schema_Version 4 data breaks a rule that Schema_Version 3 applies to the core, the `checkpoint`, the `unlocks` or the `coach` member, THEN THE Progress_Store SHALL apply the same outcome that Schema_Version 3 applies to that member (no data, a `null` Stored_Checkpoint, or a repaired Coach_Customisation member).
11. THE codec's version table comment SHALL list a row for Schema_Version 4 that names the `settings` rule (missing means no data; present but damaged means sound off), and SHALL mark versions 1, 2 and 3 as migrating to Schema_Version 4 and versions greater than 4 as newer.
12. FOR ALL valid Schema_Version 1, 2 and 3 data, parsing it SHALL give Schema_Version 4 data whose `candy`, `welcomeGiftGranted`, `history`, `checkpoint`, `unlocks` and `coach` members equal those the pre-ticket parsing to Schema_Version 3 gave for the same text, and whose `settings` member equals `{ soundOn: false }` (migration property).
13. FOR ALL valid Schema_Version 4 data, with `soundOn` either `true` or `false`, parsing the text that serialising produced SHALL give data equal to the original (round-trip property).

### Requirement 8: The Sound_Setting in the Progress_Store

**User Story:** As a user, I want my sound choice to stay the way I left it, so that I set it once.

#### Acceptance Criteria

1. THE Progress_Snapshot SHALL report the Sound_Setting as `soundOn`, a boolean that is `false` for a brand-new user, for a Storage_Adapter that holds no text under the Storage_Key, and for stored Progress_Data that the Progress_Store reads as no data.
2. THE Progress_Store SHALL provide the operation `setSoundOn(on)`, which takes one boolean and returns a value that tells the caller either that the Sound_Setting changed, or that it did not change because the value was `unchanged` or `invalid`.
3. WHEN `setSoundOn` receives a boolean that differs from the current Sound_Setting, THE Progress_Store SHALL do all of the following: store Progress_Data Schema_Version 4 with Settings_Data `{ soundOn: on }` in exactly one `setItem` call on the Storage_Key, publish a new Progress_Snapshot whose `soundOn` equals `on`, call each subscribed listener exactly once, and return a value that reports the change.
4. WHEN `setSoundOn` changes the Sound_Setting, THE Progress_Store SHALL leave the Candy_Balance, the Welcome gift flag, the Workout history (its entries and their order), the Stored_Checkpoint, the Unlock_Records and the Coach_Customisation equal to their values before the call.
5. WHEN `setSoundOn` receives a boolean equal to the current Sound_Setting, THE Progress_Store SHALL make no `setItem` or `removeItem` call, call no listener for the Sound_Setting, return the same Progress_Snapshot object (identical by reference) as before the call, and return a value that reports `unchanged`.
6. IF `setSoundOn` receives a value that is not a boolean (for example `undefined`, `null`, a number, a string or an object), THEN THE Progress_Store SHALL leave the Sound_Setting and all other Progress_Data unchanged, make no `setItem` or `removeItem` call, and return a value that reports `invalid`. The call SHALL NOT throw.
7. WHEN `setSoundOn` is called, THE Progress_Store SHALL read the stored text from the Storage_Adapter again before it compares the value. If that text differs from the last text it read, the Progress_Store SHALL decide against the newly read Progress_Data, and SHALL publish a new Progress_Snapshot and call each listener once even when the call itself returns `unchanged` or `invalid`. This matches the other change operations.
8. WHILE the Progress_Store works in memory only, because the Storage_Adapter throws or the stored Schema_Version is newer than 4, THE Progress_Store SHALL apply an accepted `setSoundOn` to its in-memory Progress_Data and Progress_Snapshot, call each listener once, make no `setItem` call, and keep the Persistent_Flag `false`.
9. IF the `setItem` call made by an accepted `setSoundOn` throws, THEN THE Progress_Store SHALL keep the new Sound_Setting in memory, switch to working in memory only with the Persistent_Flag `false`, and SHALL NOT throw to the caller.
10. WHEN a new Progress_Store is created over the same Storage_Adapter after an accepted `setSoundOn(on)` was stored, THE new Progress_Store SHALL report `soundOn` equal to `on`.
11. WHEN `grantWelcomeGift`, `recordWorkout`, `finishWorkout`, `saveCheckpoint`, `clearCheckpoint`, `unlock`, `equipColor`, `setAccessoryEquipped` or `setCoachName` is called, whether it is accepted or rejected, THE Progress_Store SHALL keep the Sound_Setting equal to its value before the call, both in the Progress_Snapshot and in the stored Progress_Data.
12. FOR ALL sequences of up to 50 Progress_Store operations, mixing `setSoundOn` with boolean and non-boolean arguments, the other change operations and reloads (a new Progress_Store over the same Storage_Adapter), these three properties SHALL hold after every step: the Candy invariant of the `the-crypt` spec holds; `soundOn` equals the argument of the last accepted `setSoundOn` call, or `false` when there was none; and a new Progress_Store over the same Storage_Adapter reports a Progress_Snapshot equal in value to the current one (invariant property).

### Requirement 9: The Sound_Toggle

**User Story:** As a user, I want a mute/unmute button on every Workout screen, so that I can turn the sound effects on or off at any time.

#### Acceptance Criteria

1. WHILE the Workout_Screen shows the Preparing_Panel, the Set_Panel, the Rest_Panel, the Paused_Panel or the Summary_Panel, THE Workout_Screen SHALL show exactly one Sound_Toggle next to the Routine heading, outside the panel, at the same position in every panel at the same viewport size, on both the Phone_Viewport and the Laptop_Viewport.
2. THE Sound_Toggle SHALL be a button with `aria-pressed="true"` while the Sound_Setting is on and `aria-pressed="false"` while it is off, and with an accessible name from the Strings_Module that names the action of turning sound effects on or off and stays the same in both states.
3. THE Sound_Toggle SHALL show a visible text label from the Strings_Module that states "sound on" while the Sound_Setting is on and "sound off" while it is off, so that the state is conveyed in text and not by colour or icon alone.
4. WHEN the user activates the Sound_Toggle by pointer, by touch, or by the Enter or Space key, THE Recording_Bridge SHALL call `setSoundOn` exactly once per activation with the opposite of the current Sound_Setting, and THE Sound_Toggle SHALL show the new Sound_Setting in its `aria-pressed` value and its visible label before the next user input is handled.
5. WHEN the user activates the Sound_Toggle, THE Workout_Screen SHALL keep the keyboard focus on the Sound_Toggle, SHALL play no Sound_Clip, SHALL show no Candy_Burst, SHALL change nothing in the Workout_Live_Region, and SHALL leave the Workout_View, the phase, the remaining timer, the Workout_Clock and the Coach_Hold unchanged.
6. WHEN the Workout route is reloaded, THE Sound_Toggle SHALL show the stored Sound_Setting from its first render, without first showing the other state.
7. IF no Progress_Data is stored, or the stored Settings_Data is missing or damaged, THEN THE Sound_Toggle SHALL show sound off.
8. THE Sound_Toggle SHALL be at least `3rem` tall and at least `3rem` wide, SHALL keep its visible label readable without clipping when the browser text size is set to 200%, and SHALL take every colour from the theme tokens.
9. IF the Persistent_Flag is false, THEN THE Sound_Toggle SHALL still change the Sound_Setting for the open page, THE Workout_Screen SHALL show the existing text that this browser cannot keep the Candy, and THE Sound_Toggle SHALL show sound off after the next reload.
10. WHILE a Confirm_Dialog is open, THE Sound_Toggle SHALL be inert with the rest of the page, and activating it SHALL call no `setSoundOn`.
11. THE Browsing_Screens, the Read_Only_Bridge and the Home_Screen SHALL call no `setSoundOn`.

### Requirement 10: The Sound_Player

**User Story:** As a user who turns sound on, I want a short spooky sound when I confirm a Set and when I earn the bonus, so that the app feels alive without getting in the way of my own music.

#### Acceptance Criteria

1. THE Sound_Player SHALL live in `src/ui/`, SHALL take an Audio_Backend as an argument, and SHALL read both Sound_Clip paths (`/assets/sounds/set_confirmed.mp3` and `/assets/sounds/candy_pop.mp3`) from one constant in the UI, never from the Workout_Engine or the Progress_Store.
2. WHILE the Sound_Setting is off, THE Sound_Player SHALL make zero Sound_Clip requests, SHALL create zero audio objects through the Audio_Backend and SHALL start zero plays.
3. WHEN the Sound_Setting becomes on while the Workout_Screen is mounted and the Sound_Player holds no loaded Sound_Clip, THE Sound_Player SHALL load the Set_Confirmed_Sound and the Candy_Pop_Sound exactly once each with a same-origin GET. Later off and on changes during the same mount SHALL reuse the loaded Sound_Clips and request nothing more.
4. WHILE the Sound_Setting is on, WHEN the Workout_Screen starts a Candy_Burst or a Reduced_Motion_Burst for a Burst_Event, THE Sound_Player SHALL start one play of the Set_Confirmed_Sound from position 0 within 100 ms of the burst starting.
5. WHILE the Sound_Setting is on, WHEN the Bonus_Moment starts after the Bonus_Delay of 600 ms, THE Sound_Player SHALL start one play of the Candy_Pop_Sound from position 0. The Candy_Pop_Sound SHALL still wait for the Bonus_Delay of 600 ms after the Summary_Panel appears while the Reduced_Motion_Preference is on, even though the Bonus_Moment's jack-o'-lantern and text then show without waiting (Requirement 3 criterion 3). IF the Summary_Panel is left, the page becomes Page_Hidden or the Sound_Setting becomes off before the Bonus_Delay ends, THEN THE Sound_Player SHALL not play the Candy_Pop_Sound for that Bonus_Moment.
6. WHEN the Sound_Setting becomes off while a Sound_Clip is playing, THE Sound_Player SHALL stop that Sound_Clip within 100 ms and SHALL cancel any Candy_Pop_Sound still waiting for its Bonus_Delay.
7. THE Sound_Player SHALL play every Sound_Clip once with looping off, SHALL play only the Set_Confirmed_Sound and the Candy_Pop_Sound and SHALL play no music.
8. IF a Sound_Clip fails to load or to play, THEN THE Sound_Player SHALL drop that play without retrying it, SHALL show no error, SHALL leave the Sound_Setting unchanged, and SHALL leave the Workout, the Candy_Burst and the Sound_Toggle working. The next play request for that Sound_Clip SHALL be attempted as usual.
9. WHEN the Workout_Screen unmounts, THE Sound_Player SHALL stop every playing Sound_Clip, SHALL cancel any pending Candy_Pop_Sound and SHALL release every audio object it created through the Audio_Backend.
10. WHILE any screen other than the Workout_Screen is shown, THE Site SHALL request no Sound_Clip and play no Sound_Clip.
11. WHILE the page is Page_Hidden, THE Sound_Player SHALL start no play. WHEN the page becomes Page_Hidden while a Sound_Clip is playing, THE Sound_Player SHALL stop that Sound_Clip, and WHEN the page becomes visible again THE Sound_Player SHALL not replay it.
12. WHEN the Sound_Setting becomes on while a Candy_Burst, a Reduced_Motion_Burst or a Bonus_Moment is already showing, THE Sound_Player SHALL play no Sound_Clip for that moment and SHALL play only for moments that start after the change.
13. IF a play of a Sound_Clip is requested while the same Sound_Clip is still playing, THEN THE Sound_Player SHALL restart that Sound_Clip from position 0, so that at most one play of each Sound_Clip is audible at any time.

### Requirement 11: The Sound_Clips and their sources

**User Story:** As the Builder, I want only CC0 sound effects with their sources listed, so that the public MIT repository may redistribute them.

#### Acceptance Criteria

1. THE Repository SHALL hold exactly two Sound_Clips, `public/assets/sounds/set_confirmed.mp3` and `public/assets/sounds/candy_pop.mp3`, and no other audio file under `public/` or `src/`, where an audio file is any tracked file whose name ends in `.mp3`, `.wav`, `.ogg`, `.oga`, `.m4a`, `.aac`, `.flac`, `.opus` or `.weba`, compared case-insensitively.
2. THE Sound_Sources file SHALL hold exactly one entry per Sound_Clip, two entries in total with no file name listed twice, and each entry SHALL give a non-empty value for each of: file name, title, author, source URL starting with `https://`, licence `CC0-1.0`, duration in seconds as a decimal number greater than 0, and the change made, with the word `none` when the Builder changed nothing.
3. THE Unit_Suite SHALL check that every audio file under `public/` and `src/` has an entry in the Sound_Sources file, that every entry names a file that exists under `public/assets/sounds/`, that every entry's licence is exactly `CC0-1.0`, and that every listed duration is greater than 0 and at most 2.0 seconds.
4. THE Unit_Suite SHALL check that each Sound_Clip starts with an MP3 frame sync (the first 11 bits set) or with the 3 bytes `ID3`, and that each Sound_Clip is greater than 0 bytes and at most 51,200 bytes (50 KB).
5. IF a Sound_Clip is missing, the Sound_Sources file is missing, an entry lacks a required field, or any check of criteria 1 to 4 fails, THEN THE Unit_Suite SHALL fail with a message that names the offending file or entry and the check it failed.
6. THE Sound_Sources file SHALL state that the Sound_Clips are CC0 and therefore free to redistribute inside the MIT-licensed Repository, and that the Site plays no music.
7. THE `readme.md` file SHALL contain a relative link to the Sound_Sources file in a section that credits the sound effects.
8. THE Unit_Suite SHALL check that `readme.md` contains a link to the Sound_Sources file.

### Requirement 12: Strings and wording

**User Story:** As the Builder, I want every new text in the Strings_Module and in the glossary's terms, so that Thai can be added later and the wording stays honest.

#### Acceptance Criteria

1. THE Strings_Module SHALL hold, as English Locale entries, every user-facing text this ticket adds: the Candy_Burst text template, the Bonus_Moment text, the Workout_Live_Region templates for the Candy gained and for the Completion_Bonus, the Sound_Toggle's visible label for the Sound_Setting on and for the Sound_Setting off, and the Sound_Toggle's one accessible name, which stays the same in both states (Requirement 9 criterion 2).
2. THE English Locale entries added by this ticket SHALL each be non-blank and SHALL use the glossary terms Candy, Set, Workout, Cool-down and Coach wherever they name those concepts.
3. THE English Locale entries added by this ticket SHALL contain none of the Avoid words points, coins, score, XP, session, status, result, avatar, trainer, model, character, item, cosmetic, skin, buy or purchase, matched case-insensitively as whole words, as checked by the existing Avoid-word test in `tests/unit/strings.test.ts`.
4. THE English Locale entries added by this ticket SHALL NOT claim or imply perfect form, correct technique or that the Site saw, checked or counted the user's movement, and SHALL pass the existing form-claim test in `tests/unit/strings.test.ts`.
5. THE Bonus_Moment text and the Workout_Live_Region template for the Completion_Bonus SHALL state that the Completion_Bonus was earned for confirming every Set, Cool-down included, and SHALL NOT describe the Workout outcome with any word other than completed, partial or abandoned.
6. THE new template strings SHALL be listed with their placeholders in `tests/unit/strings-format.test.ts`, and every number in them (the Candy gained and the Completion_Bonus) SHALL come from a placeholder filled from `candyPerSet` or `completionBonus`, so that no digit appears literally in those template strings.
7. IF a new template string is formatted with a placeholder missing, or with a placeholder that the template does not declare, THEN THE Unit_Suite SHALL fail the `tests/unit/strings-format.test.ts` check for that template.
8. THE Site SHALL hardcode no user-facing text, including visible text, `aria-label` values and `title` values, in the Candy_Burst, the Reduced_Motion_Burst, the Bonus_Moment, the Sound_Toggle or the Sound_Player, and every such text SHALL be read from the Strings_Module.
9. WHEN the Sound_Setting changes between on and off, THE Sound_Toggle SHALL show the visible label from the Strings_Module that matches the new Sound_Setting and SHALL keep its one accessible name from the Strings_Module unchanged, so that the state is carried by `aria-pressed` and the visible label, and the visible label never describes the opposite state.

### Requirement 13: Static build and no backend

**User Story:** As the Builder, I want sound and bursts to stay inside the static site, so that it deploys to Vercel unchanged.

#### Acceptance Criteria

1. WHEN the Build completes, THE Site SHALL list every page in the Build output as statically prerendered, with no page marked as dynamic or server-rendered on demand. This includes one Workout route for each Routine slug in the Catalog.
2. WHEN the Workout route hydrates on the Phone_Viewport or the Laptop_Viewport, THE Site SHALL replace its first render without logging a hydration warning or error to the browser console. This holds in each of these storage states: no Storage_Key; a Storage_Key with the Sound_Setting off; a Storage_Key with the Sound_Setting on; and a Storage_Key that holds a Stored_Checkpoint for that Routine.
3. WHEN any screen of the Site has run, including a Workout in which the user turned the Sound_Setting on and confirmed at least one Set, THE Site SHALL hold no `localStorage` key other than the Storage_Key, and SHALL hold nothing in `sessionStorage`, IndexedDB or cookies.
4. WHILE any screen of the Site is open, THE Site SHALL send only GET or HEAD requests to its own origin and SHALL set no cookie.
5. THE Site SHALL implement this ticket with no environment variable, no server code, no API route and no npm dependency beyond those already listed in `package.json` at spec time.
6. WHEN a visitor only browses the Browsing_Screens, THE Site SHALL request no Sound_Clip, SHALL create no audio object, and SHALL leave every browser storage as `tests/e2e/viewing-earns-nothing.spec.ts` expects, with that spec unchanged.
7. WHEN the Sound_Player loads a Sound_Clip, THE Site SHALL request it with a GET to its own origin at the Sound_Clip's served path (`/assets/sounds/set_confirmed.mp3` or `/assets/sounds/candy_pop.mp3`) and from no other host.

### Requirement 14: Tests, earlier specs and repository rules

**User Story:** As the Builder, I want tests that protect each rule of this ticket and earlier tests that stay honest, so that a regression fails the build.

#### Acceptance Criteria

1. THE Unit_Suite SHALL contain Vitest tests for the Burst_Rule, the Bonus_Rule, the Candy_Burst and the Sound_Player. Each test SHALL be named after the rule it protects, SHALL use an injected Workout_Clock or Vitest fake timers instead of real time, and SHALL use a recording fake Audio_Backend wherever sound is involved. The tests SHALL cover these rules: a confirmed Set bursts once with `+1`; a skipped Set bursts nothing; a restored Workout bursts nothing for earlier Sets; a Stretch of the Cool-down bursts like any Set; the Bonus_Moment shows only when every Set including the Cool-down was confirmed; bursts and sound never change Workout time; and no Sound_Clip is loaded or played while the Sound_Setting is off.
2. THE Unit_Suite SHALL contain Vitest tests for the Progress_Store that use an in-memory Storage_Adapter, are named after the rule they protect, and cover these rules: the Sound_Setting is off for a brand-new user; the Sound_Setting persists across a new Progress_Store over the same Storage_Adapter; data of Schema_Version 1, 2 and 3 each migrates to Schema_Version 4 with the Sound_Setting off and every other member kept; and a damaged `settings` member is repaired to sound off while the Candy, history, Stored_Checkpoint, Unlocks and Coach_Customisation are kept.
3. THE Unit_Suite SHALL contain exactly one property test for each of the six properties of this spec: 1, Requirement 1 criterion 6 (one Burst_Event per confirmed Set); 2, Requirement 5 criterion 8 (the Completion_Bonus shows exactly for a completed Workout); 3, Requirement 6 criterion 8 (bursts and sound never change the Workout); 4, Requirement 7 criterion 12 (Schema_Version 1 to 3 data migrates with sound off); 5, Requirement 7 criterion 13 (Schema_Version 4 data round-trips); and 6, Requirement 8 criterion 12 (the Sound_Setting follows the last accepted `setSoundOn`). Each property test SHALL use `fast-check` with `numRuns` of 200 and SHALL carry the tag comment `// Feature: candy-burst-and-sound, Property N: <property name>`, where N is 1 to 6 in the order listed here.
4. THE E2E_Suite SHALL contain one Playwright spec for the ticket's acceptance path that runs in both the phone project and the laptop project and checks these outcomes: after a confirmed Set the Candy_Burst with `+1` is visible and is gone within 2,000 ms; after a skipped Set no Candy_Burst appears within 2,000 ms; with `reducedMotion: 'reduce'` emulated, a confirmed Set shows the Reduced_Motion_Burst and the burst element reports no running animation; a `completed` Workout shows the Bonus_Moment and a `partial` Workout shows none.
5. THE same E2E_Suite spec SHALL check the sound path. The Sound_Toggle starts off. While it is off, the page makes no request to any URL under `/assets/sounds/`. After the user turns it on and reloads the page, the Sound_Toggle is still on. With sound on and `HTMLMediaElement.prototype.play` stubbed to record its calls, a confirmed Set records exactly one play of `/assets/sounds/set_confirmed.mp3`, and the Bonus_Moment records exactly one play of `/assets/sounds/candy_pop.mp3` no sooner than the Bonus_Delay of 600 ms after the Summary_Panel appears.
6. WHEN a test of an earlier spec asserts Schema_Version 3 in stored text, seeds version 4 as the newer case, writes version 3 text as the current version without a `settings` member, expects the `summary.bonus` line, or compares a Workout_Live_Region text that now carries the Candy gained, THE Builder SHALL change that test to the new rule: Schema_Version 4 in stored text, version 5 as the newer case, full Schema_Version 4 text with a `settings` member, the Bonus_Moment instead of the `summary.bonus` line, and the new announcement. The Builder SHALL NOT remove, skip or loosen any other assertion of that test.
7. IF a test of an earlier spec fails for a reason not listed in criterion 6, THEN THE Builder SHALL fix the app code so that the test passes, and SHALL leave the test unchanged.
8. THE Read_Only_Bridge scan of the `the-crypt` spec SHALL add `setSoundOn` to its forbidden calls, and SHALL include a fixture that calls `setSoundOn` and that the scan must flag as a failure.
9. THE `.kiro/steering/structure.md` file SHALL mention ticket `12-candy-burst-and-sound` in "Current state", list `public/assets/sounds/` and `assets/sounds/README.md` in the tracked file tree, and keep `tests/unit/repository-rules.test.ts` passing.
10. WHEN the Builder finishes this ticket, THE Type_Check (`npx tsc --noEmit`) SHALL report zero errors, and THE Unit_Suite (`npx vitest --run`), THE Build (`npm run build`) and THE E2E_Suite (`npx playwright test`) SHALL each exit with code 0 with zero failed tests, zero skipped tests and no `.only` or `.skip` in any test file.
