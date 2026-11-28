# Implementation Plan: Nice-to-Have Content

## Overview

This plan builds ticket `15-nice-to-have-content` as described in `design.md`, in TypeScript strict mode. The 🎨 assets step (three GLBs and nine Still_Images) is already delivered and tracked; no task here touches a GLB, `.blend` file or Still_Image. Work goes bottom-up: strings first, then the three new Exercise_Entries, then the relaxed `routine-steps-empty` rule and its property test, then the two new Routine_Entries, then the Routine_Detail_Screen's conditional block and its property test, then the documentation (ADR 0006, CONTEXT.md, steering), then the counts and range updates in existing tests that this content change touches, then a final checkpoint and a commit that waits for the user.

Ground rules for every task:

- Use the glossary terms exactly in identifiers, test names, comments and the ADR: Coach, Exercise, Stretch, Routine, Cool-down, Workout, Set, Candy, and this spec's terms Crypt_Crunch, Zombie_Burpee, Grave_Diggers_Stretch, Witching_Hour, Moonlight_Stretch. Never use an Avoid word (move, pose, activity, program, plan, playlist, session, training, status, result, points, coins, score, XP, buy, purchase, item, cosmetic, skin, avatar, trainer, model, character) in those places.
- Read, write and search files only with the file tools; delete files with the delete tool. Use the terminal only for npm, npx, node, uvx and git. The shell is PowerShell on Windows.
- Never run `npm run dev` or `npm run start`. The agent may run `npx tsc --noEmit`, `npx vitest --run` and `npm run build`. No task in this plan needs Playwright: the existing `tests/e2e/routines.spec.ts` and `tests/e2e/workout.spec.ts` already iterate the Catalog's `routines` and `entries` with no literal count, so they exercise the new content with no edit and no new run is required to validate this plan; `npx playwright test` may still be run manually by the user outside this plan if desired.
- No task creates, edits or renders a GLB, `.blend` file or Still_Image; `assets/` and `public/assets/` stay untouched (ADR 0003, ADR 0004). No new dependency; `package-lock.json` does not change.
- Appending new Exercise_Entries and Routine_Entries to the end of their arrays keeps the existing entries' Catalog order and indices unchanged, which several existing tests rely on by position.
- `routine-cool-down-empty` must stay exactly as it is today (fires whenever `coolDown` is empty or undefined) in every task that touches `validate.ts`.
- Property tests use `fast-check` with `numRuns: 200` and the tag comment `// Feature: nice-to-have-content, Property N: …`.
- Ask the user before every commit. Stage files by exact path, never with `git add -A` or `git add .`. Never push and never amend.

## Tasks

- [x] 1. Strings for the new content
  - [x] 1.1 Add the new identifiers to `src/ui/strings.ts`
    - Add `exercise.cryptCrunch.{name,realName,step1-4,cue1-3,safety1-2}`, `exercise.zombieBurpee.{name,realName,step1-4,cue1-3,safety1-2}`, `exercise.graveDiggersStretch.{name,realName,step1-4,cue1-3,safety1-2}`, `routine.witchingHour.name` and `routine.moonlightStretch.name` to the one `en` locale object, following the exact key shape and tone of the existing `exercise.graveRise.*`/`exercise.gravestoneLean.*` blocks
    - Grave_Diggers_Stretch's steps include "left" and "right" (Requirement 3.3); its Safety_Notes include one mentioning a gentle pull and stopping at pain, matching Gravestone Lean's and Bat Hang's pattern (Requirement 2.3)
    - No Avoid word (move, pose, activity, program, plan, playlist, session, training, status, result, points, coins, score, XP, buy, purchase, item, cosmetic, skin, avatar, trainer, model, character) in any new text
    - Run `npx vitest --run tests/unit/strings.test.ts tests/unit/side-rule.test.ts` and confirm every existing generic test (Avoid-word scan, blank-entry scan, Side_Note scan) still passes with the new identifiers present but not yet referenced by any Catalog entry
    - _Requirements: 3.1, 3.2, 3.3_

- [x] 2. The three new Exercise_Entries
  - [x] 2.1 Append Crypt_Crunch and Zombie_Burpee to `src/catalog/exercises.ts`
    - Append two object literals to the end of `exerciseContent`, each satisfying `ExerciseEntry` exactly as the design's "Catalog: three new Exercise_Entries" section shows: `crypt-crunch` (Kind `exercise`, Difficulty `beginner`, Muscle_Groups `['core']`, `target: { reps: 10 }`, Coach_Asset `/assets/coach/coach_crypt_crunch.glb`, Still_Images `crypt_crunch_{front,side,back}.png`) and `zombie-burpee` (Kind `exercise`, Difficulty `intermediate`, Muscle_Groups `['quads', 'glutes', 'shoulders', 'core']`, `target: { reps: 10 }`, Coach_Asset `/assets/coach/coach_zombie_burpee.glb`, Still_Images `zombie_burpee_{front,side,back}.png`)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_

  - [x] 2.2 Append Grave_Diggers_Stretch to `src/catalog/exercises.ts`
    - Append one object literal to the end of `exerciseContent`, satisfying `ExerciseEntry` with Kind `stretch`: id/slug `grave-diggers-stretch`, Difficulty `beginner`, Muscle_Groups `['quads']`, `target: { seconds: 30 }`, Coach_Asset `/assets/coach/coach_stretch_quad_hold.glb`, Still_Images `stretch_quad_hold_{front,side,back}.png`
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [x]* 2.3 Write unit tests for the three new Exercise_Entries
    - In `tests/unit/catalog.test.ts`, extend the existing "shipped Catalog content passes validation" assertion's coverage (no edit needed, it already reads `catalogContent`) and add new example-based assertions reading the three new entries by id (`findEntryById`), checking slug, Kind, Difficulty, target unit and value, asset path and the three Still_Image paths against Requirements 1 and 2
    - In `tests/unit/catalog-partition.test.ts`, extend the two existing "in order" examples to list all 8 Exercise_Entries (5 existing + Crypt Crunch, Zombie Burpee) and all 3 Stretches (2 existing + Grave Digger's Stretch), in Catalog order
    - Run `npx vitest --run tests/unit/catalog.test.ts tests/unit/catalog-partition.test.ts tests/unit/strings.test.ts tests/unit/side-rule.test.ts` — the catalog-partition and strings/side-rule assertions must now pass with the new entries live; `catalog.test.ts`'s broader property test may still fail until task 3 lands the `routine-steps-empty` change, which is expected and tracked separately
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3_

- [x] 3. The relaxed `routine-steps-empty` rule
  - [x] 3.1 Narrow `routine-steps-empty` in `src/catalog/validate.ts`
    - In `routineRules`, replace the two independent `if` checks with the design's two-condition form: compute `stepsEmpty` and `coolDownEmpty` once, push `routine-steps-empty` only when both are true, and push `routine-cool-down-empty` whenever `coolDownEmpty` is true (unchanged condition, same effect as today)
    - Update the doc comment above `routineRules` to state the new condition
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

  - [x] 3.2 Update the `routine-steps-empty` example and extend the validation-completeness property in `tests/unit/catalog.test.ts`
    - Add one new `RuleExample` for `routine-steps-empty` whose Routine draft has both `steps: []` and `coolDown: []`, expecting both a `routine-steps-empty` and a `routine-cool-down-empty` violation on the same subject (Requirement 7.3); keep the existing `routine-steps-empty` example (`steps: []` with a valid non-empty `coolDown`) but confirm it now expects **no** violation, since that shape is now valid (Requirement 7.2) — move that fixture, or an equivalent one, out of `ruleExamples` (which asserts exactly one violation per case) and into a new small `it` block asserting `validateCatalog` returns `[]` for it, since it no longer breaks any rule
    - Extend `RoutineSeed`'s generation (`routineSeed`, `applyRoutineBreakage`) so a generated case can apply a `routine-steps-empty`-shaped breakage and a `routine-cool-down-empty`-shaped breakage to the same Routine in the same run, and update the property's expected-violations computation so it predicts exactly the new two-condition rule (`routine-steps-empty` iff both lists end up empty; `routine-cool-down-empty` iff `coolDown` ends up empty) instead of the old independent one
    - _Property 1: Empty steps violation requires an empty Cool-down_
    - _Validates: Requirements 7.1, 7.2, 7.3, 7.4_

  - [x] 3.3 Run the Catalog validation tests
    - Run `npx vitest --run tests/unit/catalog.test.ts` and confirm the shipped-content test, every `RuleExample` (including the new one), the new "steps-empty-but-coolDown-non-empty passes" example, and the extended property test (200 runs) all pass
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

- [x] 4. The two new Routine_Entries
  - [x] 4.1 Append Witching_Hour and Moonlight_Stretch to `src/catalog/routines.ts`
    - Append the two object literals from the design's "Catalog: two new Routine_Entries" section to the end of `routineContent`, each satisfying `RoutineEntry`: Witching_Hour (`steps` naming all five Exercise_Entries of Kind `exercise` in Catalog order at 2 Sets each with 30 s Rest, `coolDown` naming all three Exercise_Entries of Kind `stretch` in Catalog order at 1 Set each with 10 s Rest) and Moonlight_Stretch (`steps: []`, `coolDown` naming all three Exercise_Entries of Kind `stretch` in Catalog order at 2 Sets each with 10 s Rest)
    - Every Routine_Step's target unit matches its named entry's target unit (reps in `steps`, seconds in `coolDown`)
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 5.1, 5.2, 5.3_

  - [x]* 4.2 Write unit tests for the two new Routine_Entries' content and length estimate
    - In `tests/unit/catalog.test.ts`, add example-based assertions reading `findRoutine('witching-hour')` and `findRoutine('moonlight-stretch')`, checking their exact `steps`/`coolDown` entryIds, Sets, targets and restSeconds against Requirements 4 and 5, and confirm `validateCatalog(catalogContent)` is still `[]` with both new Routines present (Requirement 7.5)
    - In `tests/unit/routine-length.test.ts`, add two example-based `it` blocks checking `routineSeconds`/`routineMinutes` for Witching_Hour (768 s, rounding to 13 minutes) and Moonlight_Stretch (240 s, rounding to 4 minutes), matching the design's "Witching Hour timing" research; also assert both are positive (Requirement 6.1)
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 5.1, 5.2, 5.3, 6.1, 7.5_

  - [x]* 4.3 Write unit tests for the Workout_Engine over the two new Routines
    - In `tests/unit/workout-slots.test.ts`, add two example-based `it` blocks mirroring the existing "Graveyard Shift has 9 Set_Slots" test: Witching_Hour's full ordered `entryId` list from `buildSetSlots` (5 Exercises × 2 Sets + 3 Stretches × 1 Set = 13 slots), and Moonlight_Stretch's ordered list (3 Stretches × 2 Sets = 6 slots, starting on the first Cool-down Stretch's first Set)
    - In `tests/unit/workout-engine.test.ts` (or `workout-outcome.test.ts`, whichever already holds Graveyard-Shift-specific completion examples), add one example-based `it` block that starts a Workout of Moonlight_Stretch, confirms every one of its Set_Slots in order, and checks the Workout outcome is `completed` with the Candy total equal to `candyFor(6, 6)` (6 confirmed Sets plus the Completion_Bonus)
    - _Requirements: 6.2, 6.3, 6.4_

  - [x] 4.4 Run the Catalog and Workout_Engine tests
    - Run `npx vitest --run tests/unit/catalog.test.ts tests/unit/routine-length.test.ts tests/unit/workout-slots.test.ts tests/unit/workout-engine.test.ts tests/unit/workout-outcome.test.ts` and confirm every new and existing assertion passes
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 5.1, 5.2, 5.3, 6.1, 6.2, 6.3, 6.4, 7.5_

- [x] 5. Checkpoint - Catalog and Workout_Engine content
  - Run `npx tsc --noEmit` and `npx vitest --run`. Both must exit 0. The three new Exercise_Entries, the two new Routine_Entries and the relaxed `routine-steps-empty` rule must all be reflected in a passing Unit_Suite, including every property test. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 1.1-1.6, 2.1-2.4, 3.1-3.3, 4.1-4.4, 5.1-5.3, 6.1-6.4, 7.1-7.5_

- [x] 6. The Routine_Detail_Screen's conditional Exercises block
  - [x] 6.1 Add a pure predicate and update `RoutineDetailScreen.tsx`
    - In `src/ui/routines/labels.ts`, add `showsStepsHeading(routine: RoutineEntry): boolean` returning `routine.steps.length > 0`, with a doc comment
    - In `src/ui/routines/RoutineDetailScreen.tsx`, wrap the "Exercises" `<h2>` and its `StepList` in a guard on `showsStepsHeading(routine)`, rendering `null` when false; leave the Cool-down heading and list unconditional
    - _Requirements: 6.6, 6.7_

  - [x]* 6.2 Write a property test for `showsStepsHeading` and an example test for Moonlight_Stretch's rendered output
    - In `tests/unit/routine-labels.test.ts`, add a property test generated over `fc.constantFrom(...routines)` (the shipped Routines, now 3) asserting `showsStepsHeading(routine) === (routine.steps.length > 0)` for every one of them
    - Add one example-based test (in the same file, or a small new rendering test next to `RoutineDetailScreen` using the existing React Server Component rendering approach already used elsewhere for this screen, if any) confirming that rendering `RoutineDetailScreen` for Moonlight_Stretch specifically shows no "Exercises" heading and no Exercise list, and still shows the Cool-down heading and its Stretch list; and that rendering it for Graveyard Shift (non-empty `steps`) still shows both blocks as before
    - _Property 2: The Routine_Detail_Screen shows the Exercises block exactly when `steps` is non-empty_
    - _Validates: Requirements 6.6, 6.7_

  - [x] 6.3 Run the UI and type-check
    - Run `npx tsc --noEmit` and `npx vitest --run tests/unit/routine-labels.test.ts` and confirm the new property test (200 runs) and the new example test pass
    - _Requirements: 6.6, 6.7_

- [x] 7. Documentation: ADR 0006, CONTEXT.md and steering
  - [x] 7.1 Write `docs/adr/0006-routine-may-be-stretch-only.md`
    - One `# ` title line and one paragraph, following the shape of ADRs 0001–0005, stating the context (the product wants a stretch-only Routine, "Moonlight Stretch", but the Catalog's `routine-steps-empty` rule rejected any empty `steps` list) and the decision (a Routine's `steps` list may be empty only when its `coolDown` list is non-empty; every Routine still ends in a Cool-down, enforced by the unchanged `routine-cool-down-empty` rule)
    - No Avoid word
    - _Requirements: 8.1_

  - [x] 7.2 Update the CONTEXT.md **Routine** glossary entry
    - Insert "A Routine may hold only the Cool-down." after the existing "...ending in a Cool-down." sentence and before "The only way to earn Candy.", keeping the existing wording otherwise unchanged
    - _Requirements: 8.2_

  - [x] 7.3 Update `.kiro/steering/structure.md`
    - Add one history sentence for ticket `15-nice-to-have-content` before "Tracked files in the Repository:", naming Crypt Crunch, Zombie Burpee, Grave Digger's Stretch, Witching Hour, Moonlight Stretch and ADR 0006
    - Change the `docs/adr/` comment in the tree from "Architecture decision records 0001–0005" to "Architecture decision records 0001–0006"
    - _Requirements: 8.4_

  - [x]* 7.4 Write a shape check for ADR 0006
    - Add a small `it` block (in `tests/unit/repository-rules.test.ts`, alongside the existing ADR-counting test, reusing `golden-path-rules.test.ts`'s existing `adrFacts` helper by importing it rather than duplicating its logic) confirming `docs/adr/0006-routine-may-be-stretch-only.md` exists with exactly one `# ` title line and at least one non-empty paragraph
    - _Requirements: 8.1_

- [x] 8. Update the existing count and range checks
  - [x] 8.1 Update `tests/unit/coach-assets.test.ts`
    - Change the three hard-coded expectations from `toHaveLength(5)`, `toHaveLength(15)`, `toHaveLength(20)` to `toHaveLength(8)`, `toHaveLength(24)`, `toHaveLength(32)`
    - Run `npx vitest --run tests/unit/coach-assets.test.ts` and confirm every test in the file passes, including the per-entry glTF and Still_Image budget checks now covering all 8 Exercise_Entries
    - _Requirements: 9.1, 9.2_

  - [x] 8.2 Update the ADR-counting rule in `tests/unit/repository-rules.test.ts`
    - Change the regex from `/^docs\/adr\/000[1-4]-.+\.md$/` to `/^docs\/adr\/000[1-6]-.+\.md$/` and the expectation from `toHaveLength(4)` to `toHaveLength(6)`
    - _Requirements: 8.3_

  - [x] 8.3 Update the structure-steering range check in `tests/unit/golden-path-rules.test.ts`
    - Change the regex `/[├└]── adr\/\s+#[^\n]*0001–0005/` to `/[├└]── adr\/\s+#[^\n]*0001–0006/` in the existing "the structure steering lists the CI_Workflow, the Smoke_Test and ADRs..." test
    - _Requirements: 8.4_

  - [x] 8.4 Run the full documentation and count checks
    - Run `npx vitest --run tests/unit/repository-rules.test.ts tests/unit/golden-path-rules.test.ts tests/unit/coach-assets.test.ts` and confirm every test in all three files passes
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 9.1, 9.2_

- [x] 9. Final checkpoint - full verification
  - Run `npx tsc --noEmit`, `npx vitest --run` and `npm run build`. Never run `npm run dev`. All three must exit 0 with no test skipped and no `.only`, `.skip` or `.fixme` in any test file. Fix every failure without loosening a check. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: all_

- [ ] 10. Commit locally
  - [-] 10.1 Ask the user, then commit
    - Ask the user for permission before committing. Run `git status --short` and show the list. Stage each file of this ticket by its exact path: `src/ui/strings.ts`, `src/catalog/exercises.ts`, `src/catalog/routines.ts`, `src/catalog/validate.ts`, `src/ui/routines/labels.ts`, `src/ui/routines/RoutineDetailScreen.tsx`, `tests/unit/catalog.test.ts`, `tests/unit/catalog-partition.test.ts`, `tests/unit/routine-length.test.ts`, `tests/unit/workout-slots.test.ts`, `tests/unit/workout-engine.test.ts` or `tests/unit/workout-outcome.test.ts` (whichever was edited in task 4.3), `tests/unit/routine-labels.test.ts`, `tests/unit/coach-assets.test.ts`, `tests/unit/repository-rules.test.ts`, `tests/unit/golden-path-rules.test.ts`, `docs/adr/0006-routine-may-be-stretch-only.md`, `CONTEXT.md`, `.kiro/steering/structure.md`, and the files of `.kiro/specs/nice-to-have-content/`; never `git add -A` or `git add .`; flag any file that looks unexpected (for example a change under `public/assets/` or `assets/`, which this ticket must never touch). Commit locally with a short message such as `Add Crypt Crunch, Zombie Burpee, a third Stretch and two Routines (ticket 15)`. Never push and never amend
    - _Requirements: all_

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster path to a playable demo; the two Routines are already playable and Catalog-valid once tasks 1–4 and the documentation/count tasks (7–8) land, since the Workout_Engine and length estimate need no code change (design decision: "Workout_Engine code change: None").
- Task 3.2's property-test extension is the one task that touches shared Catalog-validation test infrastructure (`routineSeed`, `applyRoutineBreakage`) rather than adding isolated new content; it is sequenced before the two new Routines (task 4) land, so the broader validation property is correct before any stretch-only content is added to the shipped Catalog.
- No E2E spec file is added or changed, per the design: `tests/e2e/routines.spec.ts` and `tests/e2e/workout.spec.ts` already iterate the Catalog generically.
- Each task references specific requirements for traceability. Checkpoints ensure incremental validation.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["2.3", "3.1"] },
    { "id": 3, "tasks": ["3.2"] },
    { "id": 4, "tasks": ["3.3", "4.1"] },
    { "id": 5, "tasks": ["4.2", "4.3"] },
    { "id": 6, "tasks": ["4.4"] },
    { "id": 7, "tasks": ["6.1"] },
    { "id": 8, "tasks": ["6.2"] },
    { "id": 9, "tasks": ["6.3", "7.1", "7.2", "7.3"] },
    { "id": 10, "tasks": ["7.4", "8.1", "8.2", "8.3"] },
    { "id": 11, "tasks": ["8.4"] },
    { "id": 12, "tasks": ["10.1"] }
  ]
}
```
