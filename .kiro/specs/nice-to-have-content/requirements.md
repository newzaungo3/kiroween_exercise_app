# Requirements Document

## Introduction

This spec covers ticket `15-nice-to-have-content` of the Spooky Coach MVP (`.scratch/spooky-coach-mvp/issues/15-nice-to-have-content.md`). The 🎨 assets work is already done: `coach_crypt_crunch.glb`, `coach_zombie_burpee.glb` and `coach_stretch_quad_hold.glb`, each with front/side/back Still_Images under `public/assets/coach/stills/`, are delivered and tracked (ADR 0004). This spec adds the app-code side: two new Exercises (Crypt Crunch, Zombie Burpee), a third Stretch (the quad hold), their Strings_Module texts, and two new Routines, "Witching Hour" (~15 min, all five Exercises plus the Cool-down) and "Moonlight Stretch" (~5 min, Stretches only).

The ticket's open domain question is resolved: a Routine's `steps` list may be empty when its `coolDown` list is non-empty, so a Routine may be stretch-only. Every Routine still ends in a Cool-down of Stretches. This spec updates the Catalog validation rule `routine-steps-empty`, the Workout engine, the Routine screens and the Catalog length estimate wherever they assumed a non-empty `steps` list, updates CONTEXT.md, and records the decision as ADR 0006.

Constraints from the ADRs and steering:

- ADR 0001: a website, phone-first, also good on a laptop. No change; this ticket adds no new screen. **No ADR conflict.**
- ADR 0002: no backend, no secrets, no env vars. This ticket adds only static Catalog content, strings and tests. **No ADR conflict.**
- ADR 0003: 3D assets are produced outside this codebase. The three GLBs and nine Still_Images are already delivered and tracked; this spec only references their existing paths from the Catalog. No task creates, edits or renders a GLB, `.blend` file or Still_Image. **No ADR conflict.**
- ADR 0004: Kiro builds app code; Claude Code with Blender MCP builds 3D assets. This spec is entirely app code: Catalog entries, strings, Routine content and tests. **No ADR conflict.**
- ADR 0002 and the "no backend" rule are unaffected by relaxing `routine-steps-empty`: the rule change touches only the pure Catalog validation function and its draft types, which hold no storage or network code. **No ADR conflict**, and the relaxation is recorded as ADR 0006 (Requirement 8), since it changes an existing Catalog invariant.
- Product steering: Candy rules are unchanged (1 Candy per confirmed Set including Stretches, +5 bonus only when every Set including the Cool-down is confirmed). This spec adds no new Price and changes no existing Price.
- Tech steering: the Catalog's validation function enforces "every Routine ends with a Cool-down of Stretches"; this spec keeps that invariant and adds the new one for `steps`. Unit tests (Vitest) cover the Catalog and the Workout engine; this spec adds no new E2E spec file, relying on the existing `tests/e2e/routines.spec.ts` and `tests/e2e/workout.spec.ts`, which already iterate over every shipped Routine and Exercise_Entry from the Catalog.
- The glossary terms Coach, Exercise, Stretch, Routine, Cool-down, Workout, Set, Candy, Coach_Asset, Still_Image are used exactly. The Avoid words (move, pose, activity, program, plan, playlist, session, training, status, result, points, coins, score, XP, buy, purchase, item, cosmetic, skin, avatar, trainer, model, character) never appear in identifiers, test names or comments this spec adds.

### Scope

In scope: Catalog entries for Crypt Crunch, Zombie Burpee and the quad hold Stretch; the Strings_Module texts for all three; the Routines "Witching Hour" and "Moonlight Stretch"; the relaxed `routine-steps-empty` rule in `validate.ts` and its draft types; any place in the Workout engine, the Routine screens or the Catalog length estimate that assumes a Routine's `steps` list is non-empty; the coach-assets test's hard-coded counts; CONTEXT.md; ADR 0006.

Out of scope, with the ticket that owns it:

- Producing or re-rendering any GLB, `.blend` file or Still_Image (ticket 15's 🎨 assets step, already done).
- Any new E2E spec file. The existing `tests/e2e/routines.spec.ts`, `tests/e2e/workout.spec.ts` and related specs already read every Routine and Exercise_Entry from the Catalog by iteration, so the new content is exercised by them without a new file.
- The golden-path Smoke_Test (ticket 14, already committed) and any change to it. "Graveyard Shift" stays the Smoke_Test's Routine.
- Crypt Crunch pricing, new Accessories or Coach colors (not part of this ticket).
- A fourth Exercise, a third Routine, or any other nice-to-have content named in ticket 15's sibling comments but not listed in its "What to build" (there are none beyond what is listed).

### Repository state at spec time

Read from the working tree when this spec was written:

- `public/assets/coach/coach_crypt_crunch.glb`, `coach_zombie_burpee.glb` and `coach_stretch_quad_hold.glb` are delivered and tracked, each within the Viewer budget (≤35k triangles, ≤4 materials, no texture, `demo_loop` animation at 30 fps). `public/assets/coach/stills/{crypt_crunch,zombie_burpee,stretch_quad_hold}_{front,side,back}.png` are delivered and tracked, 68–81 KB each, well under the 300 KB per-Still_Image budget.
- The Catalog (`src/catalog/`) holds five Exercise_Entries (`grave-rise`, `skeleton-jacks`, `coffin-push`, `gravestone-lean`, `bat-hang`) and one Routine (`graveyard-shift`) with three steps and a two-Stretch Cool-down.
- `src/catalog/validate.ts`'s `routineRules` reports `routine-steps-empty` whenever `routine.steps` is undefined or has length 0, with no exception. `src/catalog/types.ts`'s `RoutineEntry.steps` and `RoutineDraft.steps` carry no "non-empty" type-level constraint beyond `readonly RoutineStep[]`.
- `src/workout-engine/slots.ts`'s `buildSetSlots` and `src/catalog/length.ts`'s `routineSeconds` both iterate `[...routine.steps, ...routine.coolDown]` with no special case for an empty `steps` list; both already behave correctly when `steps` is empty, since spreading an empty array contributes nothing.
- `src/ui/routines/RoutineDetailScreen.tsx` renders two `StepList` instances unconditionally, one for `routine.steps` and one for `routine.coolDown`, each under its own `<h2>` heading (`routine.detail.steps.heading`, `routine.detail.coolDown.heading`); an empty `steps` list renders an empty `<ol>` under the "Exercises" heading with no guard.
- `src/ui/routines/RoutineListScreen.tsx` shows `countLabel('exercises', routine.steps.length)` for every Routine with no guard for zero.
- `tests/unit/coach-assets.test.ts` asserts `coachAssets` has length 5 and `stillImages` has length 15 (5 entries × 3 views), hard-coded as of ticket 14.
- `tests/unit/catalog.test.ts`'s `ruleExamples` includes one `routine-steps-empty` example (`{ ...routine, steps: [] }` expected to violate) and one property-based test (`fast-check`) that constructs Routines with `minLength: 1` for both `steps` and `coolDown` seeds; its `routineBreakage` arbitrary includes `routine-steps-empty` as an injectable breakage with `list: 'empty' | 'absent'`.
- `tests/unit/support/workout.ts`'s `routineArbitrary` builds `steps` with `fc.array(stepArbitrary(poolOf('exercise')), { minLength: 1, maxLength: 4 })`, so every property-based Workout-engine test currently only ever sees Routines with a non-empty `steps` list.
- CONTEXT.md's **Routine** glossary entry reads "A fixed, ordered list of Exercises, each with a target number of Sets, ending in a Cool-down.", which does not yet allow for an empty Exercise list.
- Five ADRs exist (`0001`–`0005`); `0006` does not yet exist.
- `src/ui/strings.ts` holds `exercise.graveRise.*`, `exercise.skeletonJacks.*`, `exercise.coffinPush.*`, `exercise.gravestoneLean.*`, `exercise.batHang.*`, and `routine.graveyardShift.name`, following one consistent key shape per entry (`.name`, `.realName`, `.step1`–`.step5`, `.cue1`–`.cue3`, `.safety1`–`.safety2`).

### Interpretations made

- **Exercise names and themed framing.** The ticket's assets comments describe the movements (lying crunch with curled shoulder blades; no-push-up burpee with a hop to plank and a small jump; a standing quad-and-hip-flexor hold with the opposite ankle). This spec assigns the Spooky_Name "Crypt Crunch" to the crunch (matching the delivered file name `coach_crypt_crunch.glb` and the issue's own naming), "Zombie Burpee" to the burpee (matching `coach_zombie_burpee.glb`), and a new themed name "Grave Digger's Stretch" to the quad hold Stretch, since the delivered file name `coach_stretch_quad_hold.glb` is descriptive, not themed, unlike "Gravestone Lean" and "Bat Hang". The Real_Name for each is the plain movement name: "Reverse crunch" for Crypt Crunch, "No-push-up burpee" for Zombie Burpee, and "Standing quad stretch" for Grave Digger's Stretch.
- **Targets (tunable content).** Crypt Crunch and Zombie Burpee are Exercises with a reps target; Grave Digger's Stretch is a Stretch with a seconds target. Chosen to fit "Witching Hour" at about 15 minutes and keep Crypt Crunch (a controlled, held-top movement) at a lower rep count than a faster movement like Zombie Burpee, matching the pattern that Coffin Push (an intermediate, controlled movement) already has a lower rep target than Skeleton Jacks: Crypt Crunch 10 reps, Zombie Burpee 10 reps, Grave Digger's Stretch 30 seconds (same as the two existing Stretches, each of which holds one side for part of that time).
- **Difficulty (tunable content).** Crypt Crunch is Beginner (a controlled core movement comparable to Grave Rise); Zombie Burpee is Intermediate (a multi-step, higher-impact movement comparable to Coffin Push); Grave Digger's Stretch is Beginner, matching the two existing Stretches.
- **Muscle groups (tunable content).** Crypt Crunch: core (reuses the existing `core` identifier). Zombie Burpee: quads, glutes, shoulders, core (reuses existing identifiers; no new Muscle_Group is defined). Grave Digger's Stretch: quads, hamstrings (the issue's comment names "quads and hip flexors"; no `hip flexors` Muscle_Group exists in the Catalog's fixed list, so this spec reuses `quads` alone rather than extend the Muscle_Group enum, which is out of scope for a content-only ticket).
- **Side-word content.** Zombie Burpee's hop sequence and Grave Digger's Stretch's "switch sides" step each mention a side, as Gravestone Lean already does; the Exercise_Detail_Screen's Side_Note is unaffected because `mentionsSide` already scans every Exercise_Entry's texts with no per-entry list to update.
- **"Witching Hour" content and order (tunable content).** All five Exercises in Catalog order (Grave Rise, Skeleton Jacks, Coffin Push, Crypt Crunch, Zombie Burpee), each 2 Sets, plus a Cool-down of all three Stretches (Gravestone Lean, Bat Hang, Grave Digger's Stretch), each 1 Set. Reps and Rest per step match each Exercise's existing or new target (Requirement 2) with 30–45 s Rest depending on intensity, landing the total (by `routineSeconds`) inside the ticket's "~15 min" and comfortably under the 10 Set_Slot cap no routine currently nears. This spec computes and states the exact resulting estimate in Requirement 5 rather than asserting a specific one in advance, since `routineMinutes` rounds the sum of each step's Sets × (work + Rest).
- **"Moonlight Stretch" content and order (tunable content).** All three Stretches in Catalog order (Gravestone Lean, Bat Hang, Grave Digger's Stretch) as the Cool-down, each 1 Set at its existing seconds target with a short Rest, and an empty `steps` list, landing inside the ticket's "~5 min".
- **Relaxing `routine-steps-empty` (the decided domain question).** `steps` may be empty only when `coolDown` is non-empty, so a Routine can never have both lists empty and can never skip the Cool-down. The existing rule `routine-cool-down-empty` (Cool-down must be non-empty) is unchanged and still fires on its own whenever `coolDown` is empty, independently of what `steps` holds. `RoutineEntry.steps` and `RoutineDraft.steps` keep the type `readonly RoutineStep[]` (not a non-empty-array type), since the type system cannot express "non-empty unless coolDown is non-empty" as a per-field constraint; the non-empty-unless rule is enforced only by `validateCatalog`.
- **Workout engine behaviour on an empty `steps` list.** `buildSetSlots` needs no code change: iterating `[...routine.steps, ...routine.coolDown]` with an empty `steps` array already yields exactly the Cool-down's Set_Slots in order. A Workout of "Moonlight Stretch" starts on the first Stretch's first Set, proceeds through Rests and Sets exactly as today, and reaches `completed` when every Set_Slot (here, every Cool-down Set) is confirmed, earning 1 Candy per confirmed Set plus the 5-Candy bonus when all are confirmed — unchanged Candy rules, because `candyFor` already depends only on `confirmedSets` and `totalSets`, not on where those Sets came from.
- **Routine screens on an empty `steps` list.** The Routine_Detail_Screen still shows the "Exercises" heading, now followed by an empty ordered list, for "Moonlight Stretch"; this spec adds a requirement that the Routine_Detail_Screen omits the "Exercises" heading and its list entirely when `steps` is empty, so a judge or visitor never sees an empty, unexplained list. The Routine_List_Screen's "0 Exercises" count is left showing as `countLabel('exercises', 0)` already correctly pluralizes (see `routine.count.exercises.other`), which already reads naturally for a stretch-only Routine, so no change is needed there.
- **CONTEXT.md glossary wording.** The **Routine** entry is reworded to "A fixed, ordered list of Exercises, each with a target number of Sets, ending in a Cool-down. A Routine may hold only the Cool-down. The only way to earn Candy." so that "Moonlight Stretch" is still unambiguously a Routine under the glossary.
- **ADR 0006 placement and scope.** Recorded as `docs/adr/0006-routine-may-be-stretch-only.md`, following the one-paragraph context-and-decision shape of ADRs 0001–0005. It is not listed in the existing "domain docs are committed" repository rule's pattern range (`000[1-4]`) or the golden-path static rule's range (`0001–0005`); this spec updates both ranges to include `0006` as part of the structure-steering and documentation requirement, so the Repository rules keep passing with no change to their regex *shape*, only their endpoint.
- **Coach-assets test counts.** With eight Exercise_Entries shipped (five existing plus Crypt Crunch, Zombie Burpee, Grave Digger's Stretch), the hard-coded expectations become 8 Coach_Assets, 24 Still_Images (8 × 3 views) and 32 total Catalog assets (8 + 24).
- **No new Price, Accessory or Coach color.** Out of scope per the ticket; Candy rules and existing Crypt_Content are unchanged.

## Glossary

- **Coach**, **Exercise**, **Stretch**, **Routine**, **Cool-down**, **Workout**, **Set**, **Workout outcome**, **Candy**, **Welcome gift**, **Unlock**, **Accessory**, **Crypt**: As defined in CONTEXT.md and the product steering.
- **Catalog**, **Exercise_Entry**, **Spooky_Name**, **Real_Name**, **Difficulty**, **Muscle_Group**, **Instruction_Step**, **Cue**, **Safety_Note**, **Coach_Asset**, **Demo_Clip**, **Still_Image**, **Side_Note**, **Side_Word**: As defined in the `exercise-page-3d-coach` and `catalog-and-stretches` specs.
- **Routine_Entry**, **Routine_Step**, **Set_Slot**, **Workout_Engine**, **Candy_Rule**, **Completion_Bonus**: As defined in the `happy-path-workout` spec.
- **Routine_List_Screen**, **Routine_Detail_Screen**: As defined in the `happy-path-workout` spec.
- **Crypt_Crunch**: The Exercise with the id `crypt-crunch` added by this spec, Spooky_Name "Crypt Crunch".
- **Zombie_Burpee**: The Exercise with the id `zombie-burpee` added by this spec, Spooky_Name "Zombie Burpee".
- **Grave_Diggers_Stretch**: The Stretch with the id `grave-diggers-stretch` added by this spec, Spooky_Name "Grave Digger's Stretch".
- **Witching_Hour**: The Routine with the id `witching-hour` added by this spec, Spooky_Name "Witching Hour", holding all five Exercise_Entries of Kind `exercise` plus a Cool-down of all three Exercise_Entries of Kind `stretch`.
- **Moonlight_Stretch**: The Routine with the id `moonlight-stretch` added by this spec, Spooky_Name "Moonlight Stretch", holding an empty `steps` list and a Cool-down of all three Exercise_Entries of Kind `stretch`.
- **Stretch-only Routine**: A Routine_Entry whose `steps` list is empty and whose `coolDown` list is non-empty.

## Requirements

### Requirement 1: Crypt Crunch and Zombie Burpee Catalog entries

**User Story:** As a visitor browsing Exercises, I want Crypt Crunch and Zombie Burpee listed with their Coach demonstration, so that I can learn and perform two more Exercises.

#### Acceptance Criteria

1. THE Catalog SHALL contain an Exercise_Entry with the id `crypt-crunch`, the slug `crypt-crunch`, the Kind `exercise`, the Spooky_Name "Crypt Crunch", the Real_Name "Reverse crunch" and the Difficulty Beginner.
2. THE Catalog SHALL contain an Exercise_Entry with the id `zombie-burpee`, the slug `zombie-burpee`, the Kind `exercise`, the Spooky_Name "Zombie Burpee", the Real_Name "No-push-up burpee" and the Difficulty Intermediate.
3. THE Catalog SHALL give the Crypt_Crunch Exercise_Entry a reps target and the Muscle_Groups core, and SHALL give the Zombie_Burpee Exercise_Entry a reps target and the Muscle_Groups quads, glutes, shoulders and core. (The rep counts are tunable content.)
4. THE Catalog SHALL give Crypt_Crunch and Zombie_Burpee 3 to 5 Instruction_Steps, one or more Cues and one or more Safety_Notes each, every one referenced by a Strings_Module identifier.
5. THE Catalog SHALL give the Crypt_Crunch Exercise_Entry the Coach_Asset path `/assets/coach/coach_crypt_crunch.glb` with the Demo_Clip `demo_loop`, and the front, side and back Still_Image paths `/assets/coach/stills/crypt_crunch_front.png`, `/assets/coach/stills/crypt_crunch_side.png` and `/assets/coach/stills/crypt_crunch_back.png`.
6. THE Catalog SHALL give the Zombie_Burpee Exercise_Entry the Coach_Asset path `/assets/coach/coach_zombie_burpee.glb` with the Demo_Clip `demo_loop`, and the front, side and back Still_Image paths `/assets/coach/stills/zombie_burpee_front.png`, `/assets/coach/stills/zombie_burpee_side.png` and `/assets/coach/stills/zombie_burpee_back.png`.

### Requirement 2: The third Stretch, Grave Digger's Stretch

**User Story:** As a visitor browsing Stretches, I want a third Stretch that covers the quads and hip flexors, so that the Cool-down covers a body area the existing Stretches do not.

#### Acceptance Criteria

1. THE Catalog SHALL contain an Exercise_Entry with the id `grave-diggers-stretch`, the slug `grave-diggers-stretch`, the Kind `stretch`, the Spooky_Name "Grave Digger's Stretch", the Real_Name "Standing quad stretch" and the Difficulty Beginner.
2. THE Catalog SHALL give the Grave_Diggers_Stretch Exercise_Entry a seconds target and the Muscle_Group quads. (The seconds target is tunable content.)
3. THE Catalog SHALL give Grave_Diggers_Stretch 3 to 5 Instruction_Steps, one or more Cues and one or more Safety_Notes, every one referenced by a Strings_Module identifier, and a Safety_Note that mentions a gentle pull and stopping at pain, matching the pattern of the two existing Stretches.
4. THE Catalog SHALL give the Grave_Diggers_Stretch Exercise_Entry the Coach_Asset path `/assets/coach/coach_stretch_quad_hold.glb` with the Demo_Clip `demo_loop`, and the front, side and back Still_Image paths `/assets/coach/stills/stretch_quad_hold_front.png`, `/assets/coach/stills/stretch_quad_hold_side.png` and `/assets/coach/stills/stretch_quad_hold_back.png`.

### Requirement 3: Strings for the new content

**User Story:** As a visitor, I want every new Exercise and Stretch to show complete written content in the same style as the existing ones, so that the new content reads as a natural part of the Site.

#### Acceptance Criteria

1. THE Strings_Module SHALL hold a non-blank English Locale entry for every `nameId`, `realNameId`, `stepId`, `cueId` and `safetyNoteId` referenced by the Crypt_Crunch, Zombie_Burpee and Grave_Diggers_Stretch Exercise_Entries.
2. THE Strings_Module SHALL hold no Avoid word (move, pose, activity, program, plan, playlist, session, training, status, result, points, coins, score, XP, buy, purchase, item, cosmetic, skin, avatar, trainer, model, character) in any new identifier's text.
3. WHERE a new Instruction_Step, Cue or Safety_Note names a side of the body, THE Strings_Module SHALL use the word "left" or "right" as the existing Side_Word rule expects, so that the Exercise_Detail_Screen's Side_Note continues to show for the entries that need it.

### Requirement 4: The Routine "Witching Hour"

**User Story:** As a visitor who wants a longer Workout, I want a Routine covering all five Exercises plus the Cool-down, so that I can do a complete, longer session.

#### Acceptance Criteria

1. THE Catalog SHALL contain a Routine_Entry with the id `witching-hour`, the slug `witching-hour` and the Spooky_Name "Witching Hour".
2. THE Catalog SHALL give the Witching_Hour Routine_Entry a `steps` list naming every Exercise_Entry of Kind `exercise` (Grave Rise, Skeleton Jacks, Coffin Push, Crypt Crunch, Zombie Burpee) exactly once each, in Catalog order, each with a target that matches that Exercise_Entry's target unit.
3. THE Catalog SHALL give the Witching_Hour Routine_Entry a `coolDown` list naming every Exercise_Entry of Kind `stretch` (Gravestone Lean, Bat Hang, Grave Digger's Stretch) exactly once each, in Catalog order, each with a target that matches that Exercise_Entry's target unit.
4. THE Catalog SHALL give every Routine_Step of the Witching_Hour Routine_Entry a Sets value between 1 and 10 and a Rest between 0 and 600 seconds. (Sets, targets and Rest are tunable content.)

### Requirement 5: The stretch-only Routine "Moonlight Stretch"

**User Story:** As a visitor who wants a short, gentle session, I want a Routine made only of Stretches, so that I can do a quick Cool-down-style Workout without any Exercise.

#### Acceptance Criteria

1. THE Catalog SHALL contain a Routine_Entry with the id `moonlight-stretch`, the slug `moonlight-stretch` and the Spooky_Name "Moonlight Stretch".
2. THE Catalog SHALL give the Moonlight_Stretch Routine_Entry an empty `steps` list.
3. THE Catalog SHALL give the Moonlight_Stretch Routine_Entry a `coolDown` list naming every Exercise_Entry of Kind `stretch` (Gravestone Lean, Bat Hang, Grave Digger's Stretch) exactly once each, in Catalog order, each with a Sets value between 1 and 10, a target that matches that Exercise_Entry's target unit, and a Rest between 0 and 600 seconds. (Sets and Rest are tunable content.)

### Requirement 6: Both new Routines are playable and estimated correctly

**User Story:** As a visitor, I want "Witching Hour" and "Moonlight Stretch" to show an accurate length estimate and to be fully playable from start to summary, so that I can trust and complete either Routine.

#### Acceptance Criteria

1. THE Catalog's Routine length estimate function SHALL compute a positive estimate in minutes for the Witching_Hour Routine_Entry and for the Moonlight_Stretch Routine_Entry, with no change to the length estimate function's logic beyond what Requirement 8 requires.
2. WHEN a Workout of the Witching_Hour Routine_Entry is started, THE Workout_Engine SHALL build one Set_Slot for every Set of every step of `steps` followed by every Set of every step of `coolDown`, in that order.
3. WHEN a Workout of the Moonlight_Stretch Routine_Entry is started, THE Workout_Engine SHALL build one Set_Slot for every Set of every step of `coolDown`, in Catalog order, with the first Set_Slot being the first Set of the first Cool-down step.
4. WHEN every Set_Slot of a Workout of the Witching_Hour Routine_Entry or the Moonlight_Stretch Routine_Entry is confirmed, THE Workout_Engine SHALL report the Workout outcome `completed` and SHALL award 1 Candy per confirmed Set plus the Completion_Bonus, matching the existing Candy_Rule with no change to its logic.
5. THE Routine_List_Screen SHALL list the Witching_Hour and Moonlight_Stretch Routine_Entries alongside Graveyard Shift, each with its name, length estimate and Exercise/Stretch counts taken from the Catalog.
6. WHEN the Routine_Detail_Screen of the Moonlight_Stretch Routine_Entry is shown, THE Routine_Detail_Screen SHALL display no "Exercises" heading and no Exercise list, and SHALL display the Cool-down heading and its Stretch list.
7. WHEN the Routine_Detail_Screen of a Routine_Entry with a non-empty `steps` list is shown, THE Routine_Detail_Screen SHALL display the "Exercises" heading and the Exercise list exactly as it does today.

### Requirement 7: Catalog validation allows an empty `steps` list only alongside a Cool-down

**User Story:** As the Builder, I want the Catalog validation function to allow a stretch-only Routine while still rejecting a Routine with no Exercises and no Cool-down, so that every Routine still ends in a Cool-down and the new content passes validation.

#### Acceptance Criteria

1. IF a Routine_Entry's `coolDown` list is empty or undefined, THEN THE Catalog validation function SHALL report a `routine-cool-down-empty` violation for that Routine_Entry, regardless of whether its `steps` list is empty, non-empty or undefined.
2. IF a Routine_Entry's `steps` list is empty or undefined AND its `coolDown` list is non-empty, THEN THE Catalog validation function SHALL report no `routine-steps-empty` violation for that Routine_Entry.
3. IF a Routine_Entry's `steps` list is empty or undefined AND its `coolDown` list is also empty or undefined, THEN THE Catalog validation function SHALL report a `routine-steps-empty` violation for that Routine_Entry, in addition to the `routine-cool-down-empty` violation from criterion 1.
4. THE Catalog validation function SHALL keep reporting every other existing Routine_Entry and Routine_Step rule (`routine-id-missing`, `routine-id-duplicate`, `routine-slug-duplicate`, `routine-slug-format`, `routine-name-missing`, `step-entry-unknown`, `step-entry-kind`, `step-sets`, `step-target-kind`, `step-target-value`, `step-target-unit`, `step-rest`) unchanged by this Requirement.
5. THE Catalog SHALL pass validation with the Witching_Hour and Moonlight_Stretch Routine_Entries added alongside Graveyard Shift and the eight Exercise_Entries, reporting no violation.

### Requirement 8: Decision record and documentation

**User Story:** As a future contributor, I want the relaxed Routine rule written down in the glossary and as a decision record, so that the Repository explains itself.

#### Acceptance Criteria

1. THE Repository SHALL contain `docs/adr/0006-routine-may-be-stretch-only.md` with a short title and one paragraph giving the context (the product calls for a stretch-only Routine, "Moonlight Stretch") and the decision (a Routine's `steps` list may be empty only when its `coolDown` list is non-empty; every Routine still ends in a Cool-down).
2. THE CONTEXT.md glossary's **Routine** entry SHALL state that a Routine may hold only the Cool-down, while keeping its existing wording about ending in a Cool-down and being the only way to earn Candy.
3. THE Repository's existing rule that counts committed ADRs by filename pattern SHALL be updated to count ADRs 0001 through 0006 and SHALL keep passing with exactly six ADRs committed.
4. THE golden-path Smoke_Test's existing structure-steering static rule, which checks the `docs/adr/` range `0001–0005` in `.kiro/steering/structure.md`, SHALL be updated to the range `0001–0006`, and `.kiro/steering/structure.md`'s "Current state" SHALL name ticket `15-nice-to-have-content` and list ADRs `0001–0006`.

### Requirement 9: Updated coach-assets counts

**User Story:** As the Builder, I want the coach-assets test's hard-coded counts updated, so that the Unit_Suite correctly checks every delivered Coach_Asset and Still_Image once the new content lands.

#### Acceptance Criteria

1. WHEN the Catalog holds eight Exercise_Entries, THE coach-assets Unit_Suite test SHALL expect exactly 8 Coach_Assets, 24 Still_Images and 32 total Catalog assets, with no other count in the file left inconsistent with eight Exercise_Entries.
2. THE coach-assets Unit_Suite test SHALL keep verifying, for every one of the eight Exercise_Entries, that its Coach_Asset is a valid glTF 2.0 binary within the Viewer budget and that its three Still_Images are each at most 300 KB, with no change to that verification's logic.
