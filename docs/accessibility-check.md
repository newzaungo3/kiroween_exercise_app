# Accessibility check on a real phone

Run the Main_Flow and the by-eye checks on a real phone with VoiceOver (iPhone) or TalkBack (Android), then add one row to "Results".

## Main_Flow

1. Find an Exercise from the Home_Screen. Expect: the screen reader announces the Home_Screen, then the Exercise list link, and after the user opens it, the Exercise list screen with each Exercise named.
2. Watch the Coach on its Exercise_Detail_Screen. Expect: the screen reader announces the Exercise_Detail_Screen with the Exercise name, then the Coach view with a text description of it, the play and pause button, the speed buttons and the camera buttons, each by name.
3. Start a Workout. Expect: the screen reader announces the Routine detail screen and its start button, and after the user starts, the Workout screen with the first Exercise named.
4. Finish one Set. Expect: the current Exercise, "Set 1 of N", and the timer or rep target, then the confirm button by name, and an announcement that the Set is confirmed and the Rest has begun.
5. Reach the Summary_Panel. Expect: the screen reader announces the Summary_Panel, then the Sets confirmed and skipped, the active time, the Candy earned and the Workout outcome.

## By-eye checks

- Reduced motion: the Coach starts paused.
- Reduced motion: the camera does not move without a gesture or a Camera_Control.
- Reduced motion: the Candy burst shows "+1".
- Largest system text size: every screen in the Audit_States reflows without horizontal scrolling.

## Results

| Date | Phone | OS version | Browser and version | Screen reader | Step 1 | Step 2 | Step 3 | Step 4 | Step 5 | Coach paused | Camera still | +1 shown | Reflow | Issues |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

Row rules:

- Add one row per run.
- Write the date as YYYY-MM-DD.
- Write the screen reader as VoiceOver or TalkBack.
- Write exactly "pass" or "fail" in each of the Step 1 to Step 5 columns and in the Coach paused, Camera still, +1 shown and Reflow columns.
- Write the issues found in the Issues column, or "none".
- For each "fail", name the step or check, the phone and the screen reader in the Issues column.
