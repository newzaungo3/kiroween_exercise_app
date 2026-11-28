# Requirements Document

## Introduction

This spec covers ticket `13-accessibility-pass` of the Spooky Coach MVP (`.scratch/spooky-coach-mvp/issues/13-accessibility-pass.md`). It builds on every committed spec up to `candy-burst-and-sound`. The ticket asks that the Site works for people who use reduced motion, screen readers, large text or only buttons.

Earlier specs already met many of these rules screen by screen. This ticket closes the gaps that remain and adds Site-wide checks over every screen and every Workout panel, so that a later change cannot quietly break a rule on one screen. It also fixes one Exercise_Entry whose instructions do not say which side to use, and it adds the manual check with VoiceOver or TalkBack on a real phone.

Constraints from the ADRs and steering:

- ADR 0001: a website, phone-first, also good on a laptop. Every check runs at the Phone_Viewport and the Laptop_Viewport, and the reflow checks also run at the Narrow_Viewport. **No ADR conflict.**
- ADR 0002: no backend. This ticket stores nothing new and adds no request to another host. **No ADR conflict.**
- ADR 0003: no 3D asset changes. The Gravestone Lean wording is changed to match the existing `stretch_side_reach` clip, not the other way round. **No ADR conflict.**
- ADR 0004: app code is built through this spec. The real-phone check is a Builder step, not app code. **No ADR conflict.**
- Product steering: with reduced motion the Coach starts paused, there is no automatic camera motion, and a simple "+1" replaces the Candy burst; every Viewer gesture has a button; every button is labelled; the current Exercise, Set and timer are screen-reader readable; layouts reflow with large text; touch targets are large; English only, with all text in the Strings_Module.
- Tech steering: tests check external behaviour through public interfaces and are named after the rule they protect. The Viewer and the 3D assets are checked by eye on real devices. The agent never runs the dev server. Shell is PowerShell on Windows.
- The glossary terms Coach, Exercise, Stretch, Routine, Cool-down, Workout, Set, Workout outcome, Candy, Unlock, Accessory, Coach color and Crypt are used exactly. The Avoid words never appear in UI text, identifiers, tests or comments.

### Scope

In scope: a Site-wide reduced-motion rule and its check; the check that every Viewer starts paused under the Reduced_Motion_Preference; accessible names and the Accessibility_Scan over every Audit_State; the announcement when a seconds Set reaches its target; the check that no timer is announced every second; the reflow checks at the Large_Text_Setting; the Touch_Target checks; the rendered contrast checks; the rule that state is never shown by colour alone; the Side_Rule for left and right, including the rewrite of the Gravestone Lean instructions and the Side_Note; the Accessibility_Checklist and the real-phone check; the strings, tests and steering this ticket changes.

Out of scope, with the ticket that owns it (checked against `.scratch/spooky-coach-mvp/issues/`):

- The golden-path smoke test (ticket 14). This ticket does not change its path.
- New content such as Crypt Crunch, Zombie Burpee or a third Stretch (ticket 15). The Side_Rule and every Site-wide check apply to that content automatically, because the checks read the Catalog and the shared screen list.
- The submission package and the demo video (ticket 16).
- A Settings screen, a high-contrast or forced-colours theme, keyboard shortcuts, Thai, and a landscape-phone layout. None of these is asked for by ticket 13.

### Repository state at spec time

Read from the working tree when this spec was written:

- `src/ui/motion/useReducedMotion.ts` reads `(prefers-reduced-motion: reduce)` with `useSyncExternalStore` and returns `false` on the server. `src/viewer/logic/controller.ts` creates the Demo_Clip paused under the Reduced_Motion_Preference (`createPlayback(clipDuration, reducedMotion)`), moves the camera only on a gesture or a Camera_Control, has no inertia and no auto-rotate, and lands every Camera_Control in one frame under the Reduced_Motion_Preference.
- The Candy_Burst, the Reduced_Motion_Burst and the Bonus_Moment exist (`src/ui/workout/CandyBurst.tsx`, `Celebration.module.css`) and switch off their animation under `prefers-reduced-motion: reduce`. Decorations and the Loading_State also switch off their animation. `src/app/globals.css` has no Site-wide reduced-motion rule.
- Buttons and links use `min-block-size: 3rem` (48 CSS px) in most CSS modules; the Viewer controls use `2.75rem` (44 CSS px). `tests/e2e/layout.spec.ts` checks that every link on every screen in `tests/e2e/support/screens.ts` is at least 44 × 44 CSS px, checks 200% text only on the Home_Screen, and checks horizontal scrolling only at the browser's default text size. Buttons, text fields and the Workout panels are not measured Site-wide.
- `tests/unit/theme.test.ts` checks the contrast of a fixed list of token pairs. It does not cover `surface` on `orange` (the pressed Crypt button) or the disabled Playback_Speed button, and no test measures rendered text colours.
- `src/ui/workout/SetPanel.tsx` shows the timer as `role="timer"` with an `aria-label`, and shows `workout.set.finished` when a seconds Set reaches its target. That text is outside every live region, so a screen-reader user is not told that the countdown stopped. The Workout_Live_Region changes only when the panel changes.
- Pressed buttons (`aria-pressed`) exist on the Playback_Speed buttons (filled background, bold text and a check mark), the Crypt equip and preview buttons (filled background) and the Sound_Toggle (orange border and text, plus a label that names the state).
- `src/ui/strings.ts` gives Gravestone Lean the steps "Raise one arm overhead." and "Lean gently to the other side until you feel a mild pull along your side." The `stretch_side_reach` clip (`assets/coach/build_coach.py`) raises both arms, leans to the Coach's left and holds, comes back, leans to the Coach's right and holds, then lowers the arms. The side Still_Image shows the lean to the Coach's left. No other instruction text says "left" or "right". `assets/coach/README.md` defines `.L` as the Coach's own left. The Side Camera_Preset looks at the Coach's left side; its Still_Image alt text says "seen from the side".
- No accessibility rule engine is a dependency. `package.json` pins every dependency to an exact version.

### Interpretations made

- **Points are CSS pixels.** The ticket's "44×44 pt" is measured as 44 × 44 CSS px of the rendered element box, which is the size iOS and Android map to 44 pt and 44 dp at the default zoom.
- **Disabled controls meet the contrast rule too.** WCAG exempts disabled controls, but the product rules make the disabled Unlock button show how much more Candy is needed, so its text must be readable. This spec therefore applies the text contrast rule to disabled controls as well.
- **An automated rule engine is added.** The Accessibility_Scan uses `@axe-core/playwright` as a new development dependency, pinned to an exact version. It runs only in the E2E_Suite and is not shipped to visitors. It catches missing names, missing labels and broken ARIA that hand-written checks miss. It does not replace the real-phone check.
- **"Left" and "right" are the Coach's own sides, said in the second person.** An instruction that says "lean to your left" describes the side the Coach itself uses: the Coach's own left. A user who faces the Coach in the Front view sees the Coach's left on the right of the screen, so the Exercise_Detail_Screen explains this once in the Side_Note. The "Rotate left" and "Rotate right" Camera_Controls describe the camera's movement on screen, not a side of the body, so the Side_Rule does not apply to them.
- **Gravestone Lean is rewritten to match the clip.** The Coach demonstrates both arms up and a lean to each side, so the steps say exactly that. The Exercise stays a Stretch held for its existing seconds target.
- **The timer stays silent while it runs.** The timer keeps its `role="timer"`, which assistive technology does not read out on its own, so the user hears the time only when they move to it. A seconds Set that reaches its target is announced once, because the user needs to know they may confirm. The end of a Rest is already announced by the panel change.
- **Reduced motion is enforced once, Site-wide.** One rule in the global styles switches off every CSS animation, CSS transition and smooth scrolling under `prefers-reduced-motion: reduce`, so a later component cannot forget it. The per-component rules from earlier specs stay.
- **The manual check is recorded in the Repository.** The Builder runs the Main_Flow with VoiceOver on an iPhone or TalkBack on an Android phone and writes the outcome in the Accessibility_Checklist. The Unit_Suite checks that the checklist and its steps exist. The ticket is closed only when the Builder has recorded a passing check.
- **The Avoid-word test already exists and is reused.** `tests/unit/strings.test.ts` ("no English Locale entry uses a glossary Avoid word", from the `spooky-site-skeleton` spec, Requirement 6.7) already checks every value in the English Locale with `findAvoidWords` in `tests/unit/support/strings-checks.ts`. That matcher finds whole words only, in any letter case, singular or plural, so "remove" or "planet" do not match. Requirement 11.4 is met by keeping that test; this ticket does not add a second one. The plural matching is stricter than Requirement 11.3 and is kept.
- **No existing string value contains an Avoid word.** A whole-word search of `src/ui/strings.ts` at spec time found Avoid words only in string identifiers (`summary.result.confirmed`, `summary.result.skipped`, `summary.result.notReached`), never in a user-facing value. The Avoid-word test checks values, not identifiers, so it passes today and earlier behaviour does not change. The word "result" in those identifiers conflicts with the steering rule that Avoid words never appear in identifiers. **Gap flagged, not fixed here:** renaming those identifiers is outside ticket 13 and is left for a later ticket.
- **History_Entries show the Workout outcome only.** The stored Workout record holds no count of skipped Sets, and this ticket stores nothing new. Each History_Entry therefore shows the Workout outcome as a word, and the number of skipped Sets is shown on the Summary_Panel only.
- **Ordinary uses of Avoid words are still matched.** The matcher cannot tell the glossary sense from an everyday sense, so a new Instruction_Step may not say "move" (for example "move back to the middle"). The rewritten Gravestone Lean steps use "come back" instead.

## Glossary

- **Site**, **Strings_Module**, **Locale** (this spec says "English Locale" for the `en` Locale), **Home_Screen**, **Phone_Viewport** (360 × 640 CSS px), **Laptop_Viewport** (1440 × 900 CSS px), **Decoration**, **Halloween_Theme**, **Build**, **Type_Check**, **Unit_Suite**, **E2E_Suite**, **Builder**, **Repository**: As defined in the `spooky-site-skeleton` spec.
- **Catalog**, **Exercise_Entry**, **Instruction_Step**, **Cue**, **Safety_Note**, **Exercise_Detail_Screen**, **Exercise_List_Screen**, **Viewer**, **Viewer_Area**, **Demo_Clip**, **Camera_Preset**, **Camera_Controls**, **Playback_Controls**, **Playback_Speed**, **Render_Loop**, **Still_Image**, **Still_Fallback**, **Loading_State**, **Reduced_Motion_Preference**: As defined in the `exercise-page-3d-coach` and `catalog-and-stretches` specs.
- **Stretch_List_Screen**: As defined in the `catalog-and-stretches` spec.
- **Routine_List_Screen**, **Routine_Detail_Screen**, **Workout_Engine**, **Workout_View**, **Workout_Screen**, **Preparing_Panel**, **Set_Panel**, **Rest_Panel**, **Summary_Panel**: As defined in the `happy-path-workout` spec.
- **Paused_Panel**, **Confirm_Dialog**, **Coach_Hold**, **Auto_Pause**: As defined in the `skip-pause-quit` spec.
- **History_Screen**, **History_Entry**, **Candy_Balance**, **Progress_Store**: As defined in the `candy-and-history` spec.
- **Resume_Prompt**, **Stored_Checkpoint**: As defined in the `resume-after-refresh` spec.
- **Crypt_Screen**, **Price**: As defined in the `the-crypt` spec.
- **Candy_Burst**, **Reduced_Motion_Burst**, **Bonus_Moment**, **Sound_Toggle**, **Workout_Live_Region**: As defined in the `candy-burst-and-sound` spec.
- **Coach**, **Exercise**, **Stretch**, **Routine**, **Cool-down**, **Workout**, **Set**, **Workout outcome**, **Candy**, **Unlock**, **Accessory**, **Coach color**: As defined in CONTEXT.md and the product steering.
- **Narrow_Viewport**: A portrait browser viewport of 320 × 640 CSS px.
- **Large_Text_Setting**: The root (`html`) element's font size set to 200% (32 CSS px instead of the default 16 CSS px).
- **Interactive_Element**: Any link, button, text field, number field or other form control the user can activate or focus, including every Viewer control, the rep field, the Coach name field and the Sound_Toggle. The Viewer_Area's drag surface is not an Interactive_Element.
- **Touch_Target**: The rendered border box of an Interactive_Element.
- **Audit_States**: The fixed list of screens and states that every Site-wide check runs over:
  1. every path in the shared screen list of the E2E_Suite (the Home_Screen, the Exercise_List_Screen, the Stretch_List_Screen, the Routine_List_Screen, the Crypt_Screen, the History_Screen, every Exercise_Detail_Screen of either kind, every Routine_Detail_Screen, every Workout_Screen and the not-found screen);
  2. the Home_Screen showing the Resume_Prompt;
  3. the Workout_Screen showing the Preparing_Panel, the Set_Panel of a rep Set, the Set_Panel of a seconds Set while counting down and after reaching its target, the Rest_Panel, the Paused_Panel, the skip Set Confirm_Dialog, the quit Confirm_Dialog, the Summary_Panel of a **completed** Workout with the Bonus_Moment, and the Summary_Panel of a **partial** Workout;
  4. the Crypt_Screen with at least one Unlock disabled for too little Candy and at least one equipped option;
  5. the History_Screen with at least one History_Entry;
  6. one Exercise_Detail_Screen showing the Still_Fallback.
- **Accessibility_Scan**: A run of the `@axe-core/playwright` rule engine with the WCAG 2.1 level A and AA rule tags over the whole page.
- **Effective_Background**: For a text element, the first fully opaque background colour found on the element or its nearest ancestors.
- **Pressed_State**: The on or off state of a button that carries `aria-pressed`.
- **Side_Word**: The whole word "left" or "right" in any letter case.
- **Side_Rule**: The rule that every Side_Word in an Instruction_Step, Cue or Safety_Note names the Coach's own side, written as "your left" or "your right".
- **Side_Note**: A short text on the Exercise_Detail_Screen, from the Strings_Module, saying that left and right mean the Coach's own left and right, and that in the Front view the Coach's left is on the right of the screen.
- **Main_Flow**: Find an Exercise from the Home_Screen, watch the Coach on its Exercise_Detail_Screen, start a Workout, finish one Set, and reach the Summary_Panel.
- **Accessibility_Checklist**: The file `docs/accessibility-check.md`, which lists the Main_Flow steps for the real-phone check and the Builder's recorded outcome.

## Requirements

### Requirement 1: Reduced motion across the Site

**User Story:** As a user with reduced motion turned on, I want nothing on the Site to move by itself, so that I do not feel sick.

#### Acceptance Criteria

1. WHILE the Reduced_Motion_Preference is on, THE Site SHALL run no CSS animation and no CSS transition on any element in any Audit_State. This is measured as `document.getAnimations()` returning no animation whose play state is `running` or `pending`, checked once right after the Audit_State is shown and again 1 second later, at the Phone_Viewport and the Laptop_Viewport.
2. WHILE the Reduced_Motion_Preference is on, THE Site SHALL use the `auto` scroll behaviour for every in-page scroll, including scrolls started by the Site's own code, so that the scroll position reaches its target in one step with no animated scroll.
3. WHILE the Reduced_Motion_Preference is on, WHEN any Viewer shows the 3D scene, THE Viewer SHALL show the Coach paused at the first frame of the Demo_Clip, with the Play/Pause button offering Play. The Coach SHALL still be paused at that frame 2 seconds later with no user input. This applies to the Viewer on every Exercise_Detail_Screen of either kind, on the Workout_Screen and on the Crypt_Screen.
4. IF the Reduced_Motion_Preference is on when a page first loads, THEN THE Viewer SHALL not advance the Demo_Clip past its first frame before the preference has been read, so that no frame of movement shows between the server-rendered page and the first client render.
5. WHILE the Reduced_Motion_Preference is on, THE Viewer SHALL change the camera position only in response to a user gesture or a Camera_Control, with no inertia after a gesture ends and no automatic rotation. THE Viewer SHALL place the camera at the new position of a Camera_Control in a single frame.
6. WHILE the Reduced_Motion_Preference is on, WHEN the Viewer has drawn its first frame and the user makes no input for 2 seconds, THE Render_Loop SHALL draw no further frame during those 2 seconds.
7. WHILE the Reduced_Motion_Preference is on, WHEN a Set is confirmed, THE Workout_Screen SHALL show the Reduced_Motion_Burst with the text `+1`, with no change in position, size, rotation or opacity while it is shown, and SHALL show no Candy_Burst.
8. WHILE the Reduced_Motion_Preference is on, WHEN the Summary_Panel of a **completed** Workout is shown, THE Workout_Screen SHALL show the Bonus_Moment as static content, with no change in position, size, rotation or opacity.
9. WHEN the Reduced_Motion_Preference changes while a screen is open, THE Site SHALL apply the new preference without a page reload to every CSS animation, CSS transition, Reduced_Motion_Burst or Candy_Burst choice, and Viewer that starts after the change.
10. WHILE the Reduced_Motion_Preference is off, THE Site SHALL keep the Decorations, the Loading_State, the Candy_Burst and the Bonus_Moment animated as defined in their earlier specs. Each of them SHALL show at least one `running` animation in `document.getAnimations()` while it is visible.

### Requirement 2: Every control has a name

**User Story:** As a screen-reader user, I want every button, link and field labelled, so that I know what each one does.

#### Acceptance Criteria

1. THE Site SHALL give every Interactive_Element in every Audit_State, including every disabled Interactive_Element, a non-empty accessible name of at least one non-whitespace character that comes from the Strings_Module.
2. WHERE an Interactive_Element shows visible text, THE Site SHALL give that Interactive_Element an accessible name that contains the whole visible text, compared ignoring letter case and leading, trailing and repeated whitespace.
3. WHERE a button shows only an icon or a symbol, including the Rotate, Tilt and Zoom Camera_Controls and the fewer and more rep buttons, THE Site SHALL give the button an accessible name that names its action and SHALL hide the icon or symbol from assistive technology.
4. THE Site SHALL hide every Decoration, the Candy_Burst, the Reduced_Motion_Burst and the Bonus_Moment's jack-o'-lantern from assistive technology and SHALL keep each of them out of the keyboard focus order.
5. THE Site SHALL expose every Pressed_State through `aria-pressed` with the value `"true"` while the button shows its pressed look and `"false"` while it does not, and SHALL expose every disabled control through the `disabled` attribute or `aria-disabled="true"`.
6. THE Site SHALL give every Audit_State exactly one level-1 heading, exactly one `main` landmark and a non-empty document title from the Strings_Module that names the screen shown, or the Exercise or Routine shown on a detail screen or Workout_Screen.
7. WHEN the Accessibility_Scan runs on any Audit_State at the Phone_Viewport or the Laptop_Viewport, THE E2E_Suite SHALL report zero violations of any impact level, and on failure SHALL name the Audit_State, the viewport and the rule that failed.
8. IF two or more Interactive_Elements in one Audit_State perform different actions, THEN THE Site SHALL give them different accessible names, so that each Unlock, equip and preview button on the Crypt_Screen names its Coach color or Accessory, and each link on a list screen names its Exercise, Stretch or Routine.
9. THE Site SHALL give every text field and number field, including the rep field and the Coach name field, a visible label from the Strings_Module that is programmatically tied to the field, so that the field's accessible name contains the label text.

### Requirement 3: The Workout is readable without being noisy

**User Story:** As a screen-reader user in a Workout, I want to know the current Exercise, Set and timer without the timer being read out every second, so that I can follow the Workout and still hear myself think.

#### Acceptance Criteria

1. WHILE the Set_Panel is shown, THE Set_Panel SHALL expose to assistive technology the Exercise's name as the panel heading, the Set number and Set count as text (for example Set 2 of 3), and the target reps or seconds as text, each taken from the Strings_Module and each present in the accessibility tree without the user activating any control.
2. WHEN the Workout_Screen replaces the shown panel with a different panel (Preparing_Panel, Set_Panel, Rest_Panel, Paused_Panel or Summary_Panel, including a Set_Panel for the next Set of the same Exercise), THE Workout_Screen SHALL move keyboard focus to the new panel's heading within 1 second and SHALL change the Workout_Live_Region text exactly once, to the panel's announcement from the Strings_Module.
3. WHEN a Confirm_Dialog opens or closes over a panel, THE Workout_Screen SHALL leave the Workout_Live_Region text unchanged, so that opening or closing a Confirm_Dialog does not count as a new panel.
4. WHILE a timer is shown on the Set_Panel, the Rest_Panel or the Paused_Panel, THE Workout_Screen SHALL expose the timer as an element with the `timer` role, an accessible name from the Strings_Module, and its remaining time as text in the form m:ss (minutes without a leading zero, seconds always two digits, for example 0:30 or 1:05).
5. WHILE a timer counts down, THE Workout_Screen SHALL keep the text of the Workout_Live_Region and of every other element whose `aria-live` value is `polite` or `assertive` unchanged across every tick, measured over a countdown of at least 5 seconds with no panel change, so that the remaining time is read only when the user moves to the timer.
6. THE Workout_Screen SHALL place no timer inside an element whose `aria-live` value is `polite` or `assertive` and SHALL give no timer an `aria-live` value other than `off`, in every Audit_State that shows a timer.
7. WHEN the countdown of a seconds Set reaches its target, THE Workout_Screen SHALL change the text of one polite live region exactly once, within 1 second of the countdown showing 0:00, to the text from the Strings_Module that the Set is finished and can be confirmed, and SHALL make no further live-region change until the user confirms or skips the Set or the panel changes.
8. WHEN a seconds Set that had already reached its target is shown again after a pause and resume, including a pause from Auto_Pause, THE Workout_Screen SHALL announce the resumed panel as defined in the `skip-pause-quit` spec and SHALL NOT announce the finished text a second time.
9. WHILE the Rest_Panel is shown, THE Rest_Panel SHALL expose as text, from the Strings_Module, the name of the Exercise that comes next, the Set number and Set count of the next Set, and that Set's target reps or seconds, including when the next Set belongs to the same Exercise as the Set just confirmed.

### Requirement 4: Large text reflows

**User Story:** As a user with large text, I want every screen to reflow without cutting off Exercise names or buttons, so that I can read everything.

#### Acceptance Criteria

1. WHILE the Large_Text_Setting is on in the Narrow_Viewport, WHEN any Audit_State is shown, THE Site SHALL render the document with a scroll width no greater than the viewport's client width (0 CSS px tolerance), so that no page scrolls sideways. Vertical scrolling is allowed.
2. WHILE the Large_Text_Setting is on in the Narrow_Viewport, WHEN any Audit_State is shown, THE Site SHALL show the full text of every heading, every Interactive_Element label, every Exercise name, every Routine name, the Coach name and every timer. Full text means that no such text element has a computed `text-overflow` of `ellipsis` or a line clamp. It also means that no such text element, and no ancestor of one, has a scroll width greater than its client width or a scroll height greater than its client height while its computed overflow on that axis is `hidden` or `clip`.
3. WHILE the Large_Text_Setting is on in the Narrow_Viewport, WHEN any Audit_State is shown, THE Site SHALL lay out the page so that the rendered border boxes of no two visible Interactive_Elements intersect by more than 1 CSS px in both width and height. The same 1 CSS px limit applies between the border box of a visible Interactive_Element and any visible text node that lies outside that Interactive_Element and outside every Decoration.
4. WHILE the Large_Text_Setting is on in the Phone_Viewport or in the Laptop_Viewport, WHEN any Audit_State is shown, THE Site SHALL meet criteria 1, 2 and 3 for that viewport.
5. WHILE the Large_Text_Setting is on in the Narrow_Viewport, the Phone_Viewport or the Laptop_Viewport, WHEN any Audit_State is shown, THE Site SHALL make every Interactive_Element reachable. This includes the controls of an open Confirm_Dialog. Reachable means that after the page, or the scroll container of the open Confirm_Dialog, is scrolled to that element, its whole Touch_Target lies inside the viewport and the element is the topmost element at the centre point of its Touch_Target.
6. WHILE the Large_Text_Setting is on in the Narrow_Viewport, the Phone_Viewport or the Laptop_Viewport, WHEN an Exercise_Detail_Screen or a Workout_Screen showing a Set_Panel is shown, THE Viewer SHALL render the Viewer_Area, or the Still_Fallback in its place, with a rendered height of at least 200 CSS px and its full width inside the viewport, so that the Coach stays visible above the reflowed controls.
7. THE Site SHALL declare every CSS font size in `rem`, `em` or `%` units. THE Site SHALL declare no font size on the root (`html`) element, so that the browser's text-size setting scales every screen.
8. WHEN the Large_Text_Setting is turned on in any Audit_State, THE Site SHALL render every visible heading, Interactive_Element label, Exercise name, Routine name, Coach name and timer at a computed font size of at least 2 times (with a tolerance of 1 CSS px) its computed font size at the browser's default text size in the same Audit_State and viewport.

### Requirement 5: Large touch targets

**User Story:** As a phone user mid-Workout, I want large buttons, so that I hit the one I mean with a sweaty finger.

#### Acceptance Criteria

1. THE Site SHALL give every visible Interactive_Element in every Audit_State a Touch_Target at least 44 CSS px wide and at least 44 CSS px high at the Phone_Viewport, at the Narrow_Viewport and at the Laptop_Viewport, where a visible Interactive_Element is one that is rendered, is not hidden from assistive technology and does not have zero width or zero height.
2. WHILE the Large_Text_Setting is on, THE Site SHALL give every visible Interactive_Element in every Audit_State a Touch_Target at least 44 CSS px wide and at least 44 CSS px high at the Phone_Viewport, at the Narrow_Viewport and at the Laptop_Viewport.
3. THE Site SHALL keep a distance of at least 8 CSS px between the Touch_Targets of any two visible Interactive_Elements inside the same Set_Panel, Rest_Panel, Paused_Panel or Confirm_Dialog, measured as the shortest horizontal or vertical distance between the two border boxes, with no overlap between the boxes, at the Phone_Viewport, at the Narrow_Viewport and at the Laptop_Viewport, both at the browser's default text size and while the Large_Text_Setting is on.
4. IF a Touch_Target in any Audit_State is less than 44 CSS px wide or less than 44 CSS px high, THEN THE E2E_Suite SHALL fail and name the Audit_State, the viewport, whether the Large_Text_Setting was on, the Interactive_Element's accessible name and the measured width and height in CSS px.
5. IF two Touch_Targets inside the same Set_Panel, Rest_Panel, Paused_Panel or Confirm_Dialog overlap or are less than 8 CSS px apart, THEN THE E2E_Suite SHALL fail and name the Audit_State, the viewport, whether the Large_Text_Setting was on, the accessible names of both Interactive_Elements and the measured distance in CSS px.

### Requirement 6: Readable contrast

**User Story:** As a user with low vision, I want text and controls to stand out from the dark background, so that I can read them in a dim room.

#### Acceptance Criteria

1. THE Site SHALL render every visible text element whose computed font size at the browser's default text size is below 24 CSS px (or below 18.66 CSS px when its computed font weight is 700 or more) in every Audit_State with a contrast ratio of at least 4.5:1 against its Effective_Background. This includes placeholder text, the text of disabled controls (including the disabled Unlock button) and the text of controls in a Pressed_State. The ratio is computed with the WCAG 2.1 relative luminance formula and is not rounded, so 4.49:1 fails. A foreground colour with transparency is first blended over the Effective_Background.
2. THE Site SHALL render every visible text element whose computed font size at the browser's default text size is 24 CSS px or more (or 18.66 CSS px or more when its computed font weight is 700 or more) in every Audit_State with a contrast ratio of at least 3:1 against its Effective_Background, computed in the same way as in criterion 1.
3. THE Site SHALL draw every button and text field in every Audit_State with a border or a background fill whose colour has a contrast ratio of at least 3:1 against the Effective_Background of the control's parent element, so that the control's edge is visible without relying on its text.
4. THE Site SHALL place every visible text element on a fully opaque background colour taken from the Halloween_Theme tokens, found on the element or on one of its ancestors, so that every text element has an Effective_Background. No text is drawn directly over the Viewer_Area's 3D canvas, a Still_Image, a gradient or a transparent area without such a background in between.
5. THE Unit_Suite SHALL check every foreground and background token pair that the Site's CSS uses for text against the ratio from criterion 1 or 2 that applies to it. The checked pairs include `surface` on `orange` (the pressed Crypt button) and the disabled Playback_Speed pair. THE Unit_Suite SHALL fail and name the pair and its measured ratio if any pair falls below its required ratio.
6. IF any visible text element in any Audit_State has a contrast ratio below its required ratio, or has no Effective_Background, THEN THE E2E_Suite SHALL fail and name the Audit_State, the viewport, the text, and either the measured ratio or the missing Effective_Background.
7. WHEN an Interactive_Element receives keyboard focus, THE Site SHALL show a focus indicator at least 2 CSS px thick around the element, whose colour has a contrast ratio of at least 3:1 against the Effective_Background of the element's parent.
8. IF any button or text field in any Audit_State fails criterion 3, or any Interactive_Element fails criterion 7 after keyboard focus moves to it, THEN THE E2E_Suite SHALL fail and name the Audit_State, the viewport, the element's accessible name and the measured ratio.

### Requirement 7: State is never shown by colour alone

**User Story:** As a colour-blind user, I want every on, off, selected, locked and invalid state to be shown by more than colour, so that I can tell them apart.

#### Acceptance Criteria

1. THE Site SHALL show the Pressed_State of every button that carries `aria-pressed` by at least one non-colour difference between the pressed and the not-pressed state, in addition to any colour change. The difference is one of these: different visible text, an icon that is shown in only one of the two states, or a computed border width that differs by at least 1 CSS px. This applies to the Playback_Speed buttons, the Crypt equip and preview buttons, the Sound_Toggle and any later button that carries `aria-pressed`.
2. THE Crypt_Screen SHALL show, as visible text next to each Coach color and each Accessory, exactly one state word from the Strings_Module: locked, unlocked, equipped or previewed. IF the option is locked, THEN THE Crypt_Screen SHALL also show its Price in Candy as visible text.
3. WHILE an Unlock is disabled for too little Candy, THE Crypt_Screen SHALL show, as visible text on or next to the disabled Unlock button, the number of Candy still needed. That number equals the Price minus the current Candy_Balance and is a whole number of at least 1.
4. IF the rep field holds a value that is not a whole number from 0 to 200 (for example −1, 201 or 3.5), THEN THE Set_Panel SHALL show the invalid text from the Strings_Module as visible text, SHALL include that text in the field's accessible description, and SHALL set `aria-invalid="true"` on the field, in addition to any colour change. WHEN the rep field changes to a whole number from 0 to 200, THE Set_Panel SHALL hide the invalid text and SHALL remove `aria-invalid="true"` from the field.
5. THE Summary_Panel and every History_Entry on the History_Screen SHALL show the Workout outcome as the visible word "completed", "partial" or "abandoned" from the Strings_Module, and any coloured badge or marker SHALL carry that same text. THE Summary_Panel SHALL also show the number of skipped Sets as a number followed by visible text naming them as skipped, including when that number is 0.
6. WHILE a control has the `disabled` attribute, THE Site SHALL show the disabled state by at least one non-colour difference from the enabled state of the same control: a changed computed border style, an icon shown only while disabled, or visible text shown only while disabled. This applies to the disabled Unlock button, the disabled Playback_Speed button and any other disabled control.
7. THE E2E_Suite SHALL check every button that carries `aria-pressed` in the Audit_States, at the Phone_Viewport and the Laptop_Viewport. For each one it SHALL check that the visible text, the set of shown icons or the computed border width (by at least 1 CSS px) differs between the pressed and the not-pressed state. The check fails if none of the three differs.
8. THE E2E_Suite SHALL check every control that has the `disabled` attribute in the Audit_States, at the Phone_Viewport and the Laptop_Viewport. For each one it SHALL check that the computed border style, the set of shown icons or the visible text differs from the enabled state of the same control, or that the control shows visible text that is only present while it is disabled. The check fails if none of these differs.
9. THE E2E_Suite SHALL enter the values −1, 201 and 3.5 in the rep field of a rep Set's Set_Panel. After each value it SHALL check that the invalid text is visible, that the field carries `aria-invalid="true"` and that the invalid text is part of the field's accessible description. After entering a whole number from 0 to 200, it SHALL check that the invalid text is hidden and that `aria-invalid="true"` is gone.

### Requirement 8: Left and right are the Coach's own sides

**User Story:** As a beginner copying the Coach, I want "left" and "right" to always mean the Coach's own left and right, so that I lean the same way the Coach does.

#### Acceptance Criteria

1. THE Strings_Module SHALL write every Side_Word in an Instruction_Step, Cue or Safety_Note of every Exercise_Entry directly after the word "your" (in any letter case, separated by one space), so that each Side_Word reads as "your left" or "your right" and names the side the Coach itself uses in the Demo_Clip.
2. THE Strings_Module SHALL give Gravestone Lean exactly five Instruction_Steps in this order: (1) stand with feet hip-width apart and arms by your sides; (2) raise both arms overhead; (3) lean gently to your left until you feel a mild pull along your right side, and hold; (4) come back to the middle, then lean gently to your right until you feel a mild pull along your left side, and hold; (5) come back to standing and lower your arms.
3. THE Catalog SHALL keep Gravestone Lean as a Stretch with its existing seconds target unchanged, and the five Instruction_Steps SHALL stay within the Catalog's limit of three to five Instruction_Steps.
4. WHERE an Exercise_Entry's Instruction_Steps, Cues or Safety_Notes contain at least one Side_Word, THE Exercise_Detail_Screen SHALL show the Side_Note exactly once, placed directly before the first Instruction_Step, on Exercise_Detail_Screens for both Exercises and Stretches.
5. WHERE an Exercise_Entry's Instruction_Steps, Cues and Safety_Notes contain no Side_Word, THE Exercise_Detail_Screen SHALL show no Side_Note.
6. THE Site SHALL include the Side_Note in the prerendered HTML of the Exercise_Detail_Screen and SHALL keep it visible in every Viewer state: the Loading_State, the loaded Viewer with the Demo_Clip playing or paused, and the Still_Fallback.
7. THE Strings_Module SHALL give the side Still_Image an alt text that says the image shows the Coach's left side, and SHALL give the Side Camera_Preset button an accessible name that says the view shows the Coach's left side and contains the button's visible label "Side".
8. THE Unit_Suite SHALL check every Instruction_Step, Cue and Safety_Note of every Exercise_Entry in the Catalog against the Side_Rule, matching a Side_Word only as a whole word in any letter case (so "leftover" or "bright" do not match). The check SHALL exclude the Side_Note, Still_Image alt texts and the "Rotate left" and "Rotate right" Camera_Controls, because they are not Instruction_Steps, Cues or Safety_Notes.
9. IF an Instruction_Step, Cue or Safety_Note contains a Side_Word that does not come directly after "your", THEN THE Unit_Suite SHALL fail and name the Exercise_Entry, the string identifier and the offending text.

### Requirement 9: The Accessibility_Scan

**User Story:** As the Builder, I want an automated accessibility check over every screen and Workout state, so that a regression fails the build.

#### Acceptance Criteria

1. THE Repository SHALL list `@axe-core/playwright` in the development dependencies of `package.json`, pinned to an exact version with no range operator (no `^`, `~`, `>`, `<`, `*` or `x`).
2. THE Repository SHALL list neither `@axe-core/playwright` nor `axe-core` in the runtime dependencies of `package.json`.
3. THE E2E_Suite SHALL run the Accessibility_Scan exactly once on each Audit_State at the Phone_Viewport and exactly once at the Laptop_Viewport, as one named test per Audit_State and viewport.
4. THE E2E_Suite SHALL reach each Workout Audit_State only through the Workout_Screen's own controls and an injected clock, with no change to the Workout_Engine and no direct write to the Progress_Store other than seeding the state that an Audit_State needs before the page loads (such as a Candy balance, an Unlock, a History_Entry or a Stored_Checkpoint).
5. WHEN the E2E_Suite reaches an Audit_State, THE E2E_Suite SHALL confirm that the state is showing (the expected screen, panel or Confirm_Dialog is visible) and that no Loading_State is visible, and only then run the Accessibility_Scan.
6. IF an Audit_State cannot be reached or its expected screen, panel or Confirm_Dialog is not visible within 10 seconds, THEN THE E2E_Suite SHALL fail that test and name the Audit_State, without running or passing the Accessibility_Scan for it.
7. IF the Accessibility_Scan reports one or more violations of any impact level (minor, moderate, serious or critical), THEN THE E2E_Suite SHALL fail that test and report, for each violation, the rule identifier, the Audit_State, the viewport and the selector of each failing element.
8. THE E2E_Suite SHALL disable an Accessibility_Scan rule only where a comment next to the exclusion names the rule identifier and the number of the requirement in this spec that checks the same thing more precisely, and SHALL disable no other rule.
9. THE E2E_Suite SHALL exclude no element or region of the page from the Accessibility_Scan, except the Viewer_Area's drag surface, where a comment next to the exclusion names the requirement of this spec that covers the Viewer controls.
10. THE Build SHALL contain no code from `@axe-core/playwright` or `axe-core` in any file it outputs.

### Requirement 10: The real-phone check

**User Story:** As the Builder, I want the main flow checked with a real screen reader on a real phone, so that I know the Site works for the people this ticket is for.

#### Acceptance Criteria

1. THE Repository SHALL contain the Accessibility_Checklist at `docs/accessibility-check.md`, listing the five Main_Flow steps as a numbered list from 1 to 5 in this order: find an Exercise from the Home_Screen, watch the Coach on its Exercise_Detail_Screen, start a Workout, finish one Set, and reach the Summary_Panel.
2. THE Accessibility_Checklist SHALL give, for each of the five Main_Flow steps, what the screen reader is expected to announce, naming at least the screen or panel reached and, for the "finish one Set" step, the current Exercise, the Set number and the timer or rep target.
3. THE Accessibility_Checklist SHALL contain a results section with one row per check run, where each row gives the date in YYYY-MM-DD form, the phone model, the operating system version, the browser and its version, the screen reader (VoiceOver or TalkBack), an outcome of exactly "pass" or "fail" for each of the five Main_Flow steps and for each by-eye check, and either the issues found or "none".
4. THE Accessibility_Checklist SHALL list these by-eye checks on a real phone, each with its own outcome column in the results section: under the Reduced_Motion_Preference the Coach starts paused, under the Reduced_Motion_Preference the camera does not move without a gesture or a Camera_Control, the Reduced_Motion_Burst shows `+1`, and every screen in the Audit_States reflows without horizontal scrolling at the phone's largest system text size.
5. THE Unit_Suite SHALL check that the Accessibility_Checklist exists, contains the five numbered Main_Flow steps, contains every by-eye check of criterion 4, and contains the results section.
6. IF the Accessibility_Checklist is missing, lacks any of the five Main_Flow steps, lacks any by-eye check of criterion 4, or lacks the results section, THEN THE Unit_Suite SHALL fail with a message naming the missing part.
7. THE Unit_Suite SHALL pass when the results section contains no rows, so that the automated suites do not depend on the manual check having been run.
8. WHEN the Builder has run the Main_Flow and the by-eye checks with VoiceOver or TalkBack on a real phone, THE Builder SHALL add one row to the Accessibility_Checklist results section before the ticket is closed.
9. IF a row in the results section records "fail" for any Main_Flow step or by-eye check, THEN THE Builder SHALL describe each issue in that row and in the ticket's Comments, naming the step or check, the phone and the screen reader, and THE ticket SHALL stay open until a later row records "pass" for that same step or check.
10. THE ticket SHALL be closed only when the results section contains at least one row in which every Main_Flow step and every by-eye check records "pass".
11. THE `readme.md` SHALL contain a link to the Accessibility_Checklist at `docs/accessibility-check.md`.

### Requirement 11: Strings, tests and repository rules

**User Story:** As the Builder, I want every new text in the Strings_Module and every rule protected by a named test, so that Thai can be added later and the checks stay honest.

#### Acceptance Criteria

1. THE Strings_Module SHALL hold every new or changed user-facing text of this ticket. That includes the seconds-Set finished announcement, the Side_Note, the rewritten Gravestone Lean Instruction_Steps, the new side Still_Image alt text and the new Side Camera_Preset button name.
2. THE Site SHALL render no new or changed user-facing text, accessible name or alt text of this ticket from a literal written in a component, route file or Viewer file instead of from the Strings_Module.
3. THE English Locale SHALL contain no glossary Avoid word (Avatar, trainer, model, character, Move, pose, activity, Program, plan, playlist, Session, training, Status, result, Item, cosmetic, skin, Points, coins, score, XP), matched as a whole word in any letter case, in any new or changed string of this ticket.
4. THE Unit_Suite SHALL include a test that fails if any string in the English Locale contains a glossary Avoid word under the matching rule of criterion 3.
5. THE Unit_Suite and the E2E_Suite SHALL name each new test after the rule it protects, using the glossary terms of this spec, for example "a seconds Set that reaches its target is announced once".
6. THE E2E_Suite SHALL read the Audit_States from one shared module under `tests/e2e/support/`. That module SHALL build the Audit_States from the Catalog and the shared screen list, so that a new screen in the shared screen list or a new Exercise_Entry in the Catalog is included in every Site-wide check with no edit to any spec file.
7. THE Repository SHALL list `@axe-core/playwright` in `package.json` as a development dependency pinned to one exact version, with no range prefix, and SHALL keep `package-lock.json` as the only lockfile.
8. WHEN this ticket is finished, THE Build (`npm run build`), the Type_Check (`npx tsc --noEmit`), the Unit_Suite (`npx vitest --run`) and the E2E_Suite (`npx playwright test`, at the Phone_Viewport and the Laptop_Viewport) SHALL each exit with code 0 and report no failed test.
9. THE Site SHALL keep every behaviour defined in the earlier specs, except the Gravestone Lean Instruction_Steps and the side Still_Image alt text that this spec changes.
10. THE Unit_Suite and the E2E_Suite SHALL keep every test from the earlier specs, with unchanged assertions. The only exceptions are (a) a test that checks the Gravestone Lean Instruction_Steps or the side Still_Image alt text, and that test SHALL be updated to the new text rather than deleted or skipped; and (b) approved by the user at the final checkpoint, a test that finds the Side Camera_Preset button by its visible label or finds the Instruction_Steps list as the element directly after its heading, whose locator SHALL be updated to the accessible name of Requirement 8.7 or to skip the Side_Note of Requirement 8.4, with its assertions unchanged.
11. WHEN this ticket is finished, THE Builder SHALL update the "Current state" section of the structure steering so that it names the Accessibility_Checklist and the shared Audit_States module under `tests/e2e/support/`.
