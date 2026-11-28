# Design Document: Nice-to-Have Content

## Overview

This design covers ticket `15-nice-to-have-content`. It adds no new screen, no new module and no new 3D asset. It is a content and rule change inside the existing Catalog, Strings_Module, Workout_Engine and Routine screens:

1. **Three new Exercise_Entries** in `src/catalog/exercises.ts`: Crypt_Crunch and Zombie_Burpee (Kind `exercise`), Grave_Diggers_Stretch (Kind `stretch`), each referencing its already-delivered Coach_Asset and three Still_Images.
2. **Strings_Module additions** in `src/ui/strings.ts`: one `.name`, `.realName`, `.step1`–`.step4`, `.cue1`–`.cue3` and `.safety1`–`.safety2` block per new entry, plus two Routine name strings.
3. **Two new Routine_Entries** in `src/catalog/routines.ts`: Witching_Hour (all five Exercises, Cool-down of all three Stretches) and Moonlight_Stretch (empty `steps`, Cool-down of all three Stretches).
4. **A relaxed Catalog rule**: `routine-steps-empty` in `src/catalog/validate.ts` fires only when `steps` is empty or undefined AND `coolDown` is also empty or undefined. `routine-cool-down-empty` is unchanged.
5. **A Routine_Detail_Screen change**: the "Exercises" heading and its list render only when `routine.steps.length > 0`.
6. **Updated counts** in `tests/unit/coach-assets.test.ts` (8 Coach_Assets, 24 Still_Images, 32 total) and in the Catalog property tests' fixtures that assumed non-empty `steps`.
7. **ADR 0006**, a CONTEXT.md glossary edit, and a `docs/adr/` range bump from `0001–0005` to `0001–0006` in the two places that count it.

**ADR check.** No conflict with ADR 0001 (website, phone-first): no screen changes layout. No conflict with ADR 0002 (no backend): everything added is static Catalog content, strings and a pure validation-function change; nothing touches storage or network. No conflict with ADR 0003 (original 3D assets): the three GLBs and nine Still_Images are already delivered under the repo's MIT license by the 🎨 assets step of this same ticket; this spec only references their existing paths. No conflict with ADR 0004 (Kiro builds app code; Claude Code + Blender MCP builds 3D assets): no task here creates, edits or renders a GLB, `.blend` file or Still_Image. The relaxation of `routine-steps-empty` is a new architectural decision about an existing Catalog invariant, recorded as **ADR 0006**.

### Design decisions at a glance

| Decision | Choice | Main reason |
|---|---|---|
| Spooky_Name for the quad-hold Stretch | "Grave Digger's Stretch" | The delivered file name `coach_stretch_quad_hold.glb` is descriptive, not themed, unlike `coach_stretch_side_reach.glb` → "Gravestone Lean" and `coach_stretch_forward_fold.glb` → "Bat Hang"; a themed name keeps the Stretch list consistent (Requirement 2.1) |
| Targets | Crypt_Crunch 10 reps, Zombie_Burpee 10 reps, Grave_Diggers_Stretch 30 s | Tunable content (Requirement 1.3, 2.2); chosen so Witching Hour's `routineSeconds` lands near 15 minutes (see "Witching Hour timing" below) |
| Relaxed rule shape | `routine-steps-empty` fires only when `steps` is empty/undefined **and** `coolDown` is also empty/undefined; `routine-cool-down-empty` fires independently whenever `coolDown` is empty/undefined | Requirement 7.1–7.3: a Routine can never have both lists empty, and the existing Cool-down rule needs no new condition |
| Type-level constraint | None added: `RoutineEntry.steps` and `RoutineDraft.steps` stay `readonly RoutineStep[]` | TypeScript cannot express "non-empty unless the other field is non-empty" as a single field's type; the rule is enforced only by `validateCatalog` (Requirement 7) |
| Workout_Engine code change | None | `buildSetSlots` and `routineSeconds` already iterate `[...routine.steps, ...routine.coolDown]`; an empty `steps` array contributes nothing to the spread, so both already behave correctly (Requirement 6.1–6.4) |
| Routine_Detail_Screen change | Render the "Exercises" `<h2>` and its `<ol>` only `if (routine.steps.length > 0)` | Requirement 6.6–6.7: an empty, unexplained list under "Exercises" would read as broken; omitting the whole block for a stretch-only Routine is the smallest change |
| Routine_List_Screen change | None | `countLabel('exercises', 0)` already reads "0 Exercises" through the existing `.other` plural string; no special case needed |
| Property test fixtures | `tests/unit/support/workout.ts`'s `routineArbitrary` keeps `minLength: 1` for `steps` | This arbitrary is reused by every existing Workout_Engine property test (Set_Slots, Candy, checkpoint, pause, skip); it is not required to generate the new stretch-only shape, and widening it to `minLength: 0` would silently change what every one of those existing properties has tested since ticket 06. A new, separate arbitrary is out of scope: this ticket's own Catalog-level validation test already covers the stretch-only shape directly (Requirement 7.2) via a new concrete example and a reflected property |
| `docs/adr/` range in two static checks | Both `tests/unit/repository-rules.test.ts`'s pattern (`000[1-4]` → `000[1-6]`) and `tests/unit/golden-path-rules.test.ts`'s structure-steering text match (`0001–0005` → `0001–0006`) are updated | Requirement 8.3, 8.4: both checks count ADRs by a fixed endpoint; adding ADR 0006 without updating them would fail the Unit_Suite |
| Coach-assets counts | 8 Coach_Assets, 24 Still_Images, 32 total | Requirement 9.1: `entries.length` grows from 5 to 8; `stillViews.length` (3) is unchanged |

### Witching Hour timing (research against the shipped model)

`routineSeconds` sums, over every step in `steps` then `coolDown`, `sets × (work + restSeconds)`, where `work` is `reps × secondsPerRep` (3 s/rep) for a reps target or `seconds` for a seconds target (`src/catalog/length.ts`). Using the existing Exercise targets (Grave Rise 10 reps, Skeleton Jacks 20 reps, Coffin Push 8 reps, Gravestone Lean 30 s, Bat Hang 30 s) plus this spec's new targets (Crypt Crunch 10 reps, Zombie Burpee 10 reps, Grave Digger's Stretch 30 s), 2 Sets per Exercise step and 1 Set per Cool-down step, with Rest 30 s for Exercise steps and 10 s for Cool-down steps (matching Graveyard Shift's Cool-down Rest):

- Grave Rise: 2 × (10×3 + 30) = 120 s
- Skeleton Jacks: 2 × (20×3 + 30) = 180 s
- Coffin Push: 2 × (8×3 + 30) = 108 s
- Crypt Crunch: 2 × (10×3 + 30) = 120 s
- Zombie Burpee: 2 × (10×3 + 30) = 120 s
- Gravestone Lean: 1 × (30 + 10) = 40 s
- Bat Hang: 1 × (30 + 10) = 40 s
- Grave Digger's Stretch: 1 × (30 + 10) = 40 s

Total 768 s = 12.8 min, rounding (`routineMinutes`) to **13 minutes**. This is within a reasonable reading of the ticket's "~15 min" and clear of Graveyard Shift's 578 s/10 min, so this design keeps the Rest values above; the exact numbers are written into the Catalog content tasks, and Requirement 6.1 only requires a positive estimate, so no test asserts a specific minute count for Witching Hour beyond the existing `routineMinutes` round-trip tests that already cover arbitrary Routines.

Moonlight Stretch: three Cool-down Stretches at 1 Set each, 30 s target, 10 s Rest: 3 × (30 + 10) = 120 s = 2 min, rounding to **2 minutes**, short of the ticket's "~5 min". To land nearer 5 minutes this design uses 2 Sets per Cool-down step instead of 1: 3 × 2 × (30 + 10) = 240 s = 4 min, rounding to **4 minutes** — within a reasonable reading of "~5 min" and clearly distinct from Witching Hour and Graveyard Shift.

## Architecture

### Module view

```mermaid
flowchart TB
  subgraph Catalog["src/catalog/ (changed)"]
    exercises["exercises.ts<br/>+ crypt-crunch, zombie-burpee,<br/>grave-diggers-stretch"]
    routines["routines.ts<br/>+ witching-hour, moonlight-stretch"]
    validate["validate.ts<br/>routine-steps-empty relaxed"]
    types["types.ts (unchanged types,<br/>updated doc comments only)"]
  end
  subgraph Strings["src/ui/strings.ts (changed)"]
    strings["+ exercise.cryptCrunch.*,<br/>exercise.zombieBurpee.*,<br/>exercise.graveDiggersStretch.*,<br/>routine.witchingHour.name,<br/>routine.moonlightStretch.name"]
  end
  subgraph UI["src/ui/routines/ (changed)"]
    detail["RoutineDetailScreen.tsx<br/>Exercises heading/list conditional"]
  end
  subgraph Unchanged["Unchanged (consume the new Catalog content as-is)"]
    slots["workout-engine/slots.ts"]
    length["catalog/length.ts"]
    list["ui/routines/RoutineListScreen.tsx"]
  end
  exercises --> validate
  routines --> validate
  exercises --> strings
  routines --> strings
  routines --> detail
  routines --> slots
  routines --> length
  routines --> list
```

### Files after this ticket

```
docs/adr/0006-routine-may-be-stretch-only.md  # new: ADR 0006
CONTEXT.md                                    # changed: Routine glossary entry
.kiro/steering/structure.md                   # changed: history sentence, ADR range, ticket name
src/catalog/
├── exercises.ts                              # changed: + 3 Exercise_Entries
├── routines.ts                               # changed: + 2 Routine_Entries
└── validate.ts                               # changed: routine-steps-empty relaxed
src/ui/
├── strings.ts                                # changed: + new identifiers
└── routines/
    └── RoutineDetailScreen.tsx                # changed: Exercises block conditional
tests/unit/
├── catalog.test.ts                           # changed: new rule examples + reflected property
├── coach-assets.test.ts                      # changed: updated counts
└── repository-rules.test.ts                  # changed: ADR pattern 0001-0006
tests/unit/golden-path-rules.test.ts          # changed: structure-steering ADR range text match
```

No file under `src/workout-engine/`, `src/viewer/`, `src/progress-store/`, `public/assets/` or `assets/` changes.

## Components and Interfaces

### Catalog: three new Exercise_Entries

Each follows the exact shape of the existing entries in `src/catalog/exercises.ts` (a plain object literal appended to the `exerciseContent` array, satisfying `ExerciseEntry`):

```ts
{
  id: 'crypt-crunch',
  slug: 'crypt-crunch',
  kind: 'exercise',
  nameId: 'exercise.cryptCrunch.name',
  realNameId: 'exercise.cryptCrunch.realName',
  difficulty: 'beginner',
  muscleGroups: ['core'],
  target: { reps: 10 },
  stepIds: [/* 4 identifiers */],
  cueIds: [/* 3 identifiers */],
  safetyNoteIds: [/* 2 identifiers */],
  coach: { asset: '/assets/coach/coach_crypt_crunch.glb', demoClip: 'demo_loop' },
  stills: {
    front: '/assets/coach/stills/crypt_crunch_front.png',
    side: '/assets/coach/stills/crypt_crunch_side.png',
    back: '/assets/coach/stills/crypt_crunch_back.png',
  },
}
```

Zombie_Burpee (`kind: 'exercise'`, `difficulty: 'intermediate'`, `muscleGroups: ['quads', 'glutes', 'shoulders', 'core']`, `target: { reps: 10 }`, asset `coach_zombie_burpee.glb`, stills `zombie_burpee_*`) and Grave_Diggers_Stretch (`kind: 'stretch'`, `difficulty: 'beginner'`, `muscleGroups: ['quads']`, `target: { seconds: 30 }`, asset `coach_stretch_quad_hold.glb`, stills `stretch_quad_hold_*`) follow the same shape, each satisfying the existing `ExerciseEntry` discriminated union with no type change.

Appending to the end of `exerciseContent` keeps the five existing entries' Catalog order and indices unchanged, which matters because several existing unit tests (`catalog-partition.test.ts`, `workout-slots.test.ts`) assert exact slug order for the first five entries by position within `entries`/`exercises`/`stretches`.

### Strings_Module additions

Following the existing per-entry key shape (`exercise.<camelCaseId>.name|realName|step1..N|cue1..3|safety1..2`):

- `exercise.cryptCrunch.name` = "Crypt Crunch"; `.realName` = "Reverse crunch"; four `.stepN` texts describing lying on the back, knees bent, feet flat, curling the shoulder blades up while the lower back stays down and the arms reach long toward the knees, holding, then lowering, matching the delivered clip's description; three `.cueN` texts (e.g. "Keep your lower back on the floor.", "Reach your fingers toward your knees.", "Exhale as you curl up."); two `.safetyN` texts (e.g. "Stop if your neck or lower back hurts.", "Keep the move small and controlled.").
- `exercise.zombieBurpee.name` = "Zombie Burpee"; `.realName` = "No-push-up burpee"; four `.stepN` texts describing the squat-to-floor, the hop back to a plank, the hop in, the stand with a small overhead jump, matching the delivered clip's "no-push-up burpee" description; three `.cueN` texts (e.g. "Keep your hands planted through each hop.", "Land softly on your feet.", "Pike your hips up so your knees clear the floor."); two `.safetyN` texts (e.g. "Stop if your wrists or knees hurt.", "Step instead of hopping if a jump feels like too much.").
- `exercise.graveDiggersStretch.name` = "Grave Digger's Stretch"; `.realName` = "Standing quad stretch"; four `.stepN` texts describing shifting onto the right leg, holding the left ankle behind with the left hand for the hold, lowering, then switching sides, matching the delivered clip's description, including the word "left" and "right" as the Side_Word rule requires (Requirement 3.3); three `.cueN` texts (e.g. "Keep your knee pointing down, not out to the side.", "Let your free arm float out for balance.", "Breathe slowly."); two `.safetyN` texts matching the existing Stretch pattern (a gentle-pull-and-stop-at-pain Safety_Note, per Requirement 2.3, plus a second about holding something steady if balance is hard).
- `routine.witchingHour.name` = "Witching Hour"; `routine.moonlightStretch.name` = "Moonlight Stretch".

Every new identifier is added to `src/ui/strings.ts`'s single `en` object (the one Locale that exists today), so `LocaleStrings`'s mapped type and `locales.en`'s `defineLocale` call pick them up with no separate change; `StringId` (`keyof typeof en`) widens automatically, and the Catalog entries referencing these new identifiers type-check because `ExerciseEntry`'s fields are typed `StringId`.

### Catalog: two new Routine_Entries

Appended to `routineContent` in `src/catalog/routines.ts`, after `graveyard-shift`:

```ts
{
  id: 'witching-hour',
  slug: 'witching-hour',
  nameId: 'routine.witchingHour.name',
  steps: [
    { entryId: 'grave-rise', sets: 2, target: { reps: 10 }, restSeconds: 30 },
    { entryId: 'skeleton-jacks', sets: 2, target: { reps: 20 }, restSeconds: 30 },
    { entryId: 'coffin-push', sets: 2, target: { reps: 8 }, restSeconds: 30 },
    { entryId: 'crypt-crunch', sets: 2, target: { reps: 10 }, restSeconds: 30 },
    { entryId: 'zombie-burpee', sets: 2, target: { reps: 10 }, restSeconds: 30 },
  ],
  coolDown: [
    { entryId: 'gravestone-lean', sets: 1, target: { seconds: 30 }, restSeconds: 10 },
    { entryId: 'bat-hang', sets: 1, target: { seconds: 30 }, restSeconds: 10 },
    { entryId: 'grave-diggers-stretch', sets: 1, target: { seconds: 30 }, restSeconds: 10 },
  ],
},
{
  id: 'moonlight-stretch',
  slug: 'moonlight-stretch',
  nameId: 'routine.moonlightStretch.name',
  steps: [],
  coolDown: [
    { entryId: 'gravestone-lean', sets: 2, target: { seconds: 30 }, restSeconds: 10 },
    { entryId: 'bat-hang', sets: 2, target: { seconds: 30 }, restSeconds: 10 },
    { entryId: 'grave-diggers-stretch', sets: 2, target: { seconds: 30 }, restSeconds: 10 },
  ],
},
```

`steps: []` on Moonlight_Stretch is the one new shape this ticket introduces at the content level; it type-checks today because `RoutineEntry.steps` is `readonly RoutineStep[]`, which already accepts an empty array — only `validateCatalog` currently rejects it (Requirement 7).

Each step's `entryId` names an Exercise_Entry that exists by this ticket's own additions (Requirement 1, 2) or already existed (`graveyard-shift`'s entries), and each step's target unit matches its entry's Kind (`exercise` entries in `steps` use reps where that entry targets reps; `stretch` entries in `coolDown` use seconds), so `step-entry-unknown`, `step-entry-kind` and `step-target-unit` all stay silent for both new Routines (Requirement 7.5).

### Catalog validation: `routine-steps-empty` relaxed

Current behavior in `src/catalog/validate.ts`'s `routineRules`:

```ts
if (routine.steps === undefined || routine.steps.length === 0) {
  rules.push('routine-steps-empty');
}
if (routine.coolDown === undefined || routine.coolDown.length === 0) {
  rules.push('routine-cool-down-empty');
}
```

New behavior:

```ts
const stepsEmpty = routine.steps === undefined || routine.steps.length === 0;
const coolDownEmpty = routine.coolDown === undefined || routine.coolDown.length === 0;
if (stepsEmpty && coolDownEmpty) {
  rules.push('routine-steps-empty');
}
if (coolDownEmpty) {
  rules.push('routine-cool-down-empty');
}
```

This keeps `routine-cool-down-empty` exactly as before (fires whenever `coolDown` is empty, regardless of `steps`) and narrows `routine-steps-empty` to fire only when *both* lists are empty — never when `steps` is empty but `coolDown` is not. `CatalogRule`, `CatalogViolation`, `RoutineDraft` and the public exports of `src/catalog/types.ts` need no change: `routine-steps-empty` stays a valid `CatalogRule` value, just reported under a narrower condition. The doc comment on `routineRules` and on the `routine-steps-empty` member of `CatalogRule` (currently implicit, inferred from the union's name) is updated to state the "only when both are empty" condition.

### UI: Routine_Detail_Screen's conditional Exercises block

Current `src/ui/routines/RoutineDetailScreen.tsx` renders unconditionally:

```tsx
<h2 className={styles.heading}>{t('routine.detail.steps.heading')}</h2>
<StepList steps={routine.steps} />
<h2 className={styles.heading}>{t('routine.detail.coolDown.heading')}</h2>
<StepList steps={routine.coolDown} />
```

New behavior wraps the first heading/list pair in a guard on `routine.steps.length > 0`, leaving the Cool-down block unconditional (every Routine has a non-empty Cool-down by Requirement 7):

```tsx
{routine.steps.length > 0 ? (
  <>
    <h2 className={styles.heading}>{t('routine.detail.steps.heading')}</h2>
    <StepList steps={routine.steps} />
  </>
) : null}
<h2 className={styles.heading}>{t('routine.detail.coolDown.heading')}</h2>
<StepList steps={routine.coolDown} />
```

This is the only `src/ui/` behavior change. `RoutineListScreen.tsx` needs no change: `countLabel('exercises', 0)` already resolves to `routine.count.exercises.other` ("{count} Exercises" → "0 Exercises"), which reads correctly with no special case.

### Documentation changes

- **ADR 0006** (`docs/adr/0006-routine-may-be-stretch-only.md`): one `# ` title line and one paragraph, following the shape of ADRs 0001–0005, stating the context (the product wants a stretch-only Routine, "Moonlight Stretch", but the Catalog's `routine-steps-empty` rule rejected any empty `steps` list) and the decision (a Routine's `steps` list may be empty only when its `coolDown` list is non-empty; every Routine still ends in a Cool-down, enforced by the unchanged `routine-cool-down-empty` rule).
- **CONTEXT.md**: the **Routine** glossary entry gains one sentence: "A Routine may hold only the Cool-down.", inserted after the existing "...ending in a Cool-down." sentence and before "The only way to earn Candy."
- **`.kiro/steering/structure.md`**: one new sentence in "Current state" naming ticket `15-nice-to-have-content` and what it added (Crypt Crunch, Zombie Burpee, Grave Digger's Stretch, Witching Hour, Moonlight Stretch, ADR 0006); the `docs/adr/` line in the tree changes from "Architecture decision records 0001–0005" to "0001–0006".

## Data Models

No new type is introduced. `ExerciseEntry`, `RoutineEntry`, `RoutineStep`, `CatalogContent`, `CatalogDraft`, `ExerciseDraft`, `RoutineDraft`, `RoutineStepDraft`, `CatalogRule` and `CatalogViolation` in `src/catalog/types.ts` are unchanged in shape; only the doc comment above `routine-steps-empty`'s definition and above `routineRules`'s `steps`/`coolDown` handling is updated to describe the new condition. `entries`, `exercises`, `stretches`, `routines`, `catalogContent` in `src/catalog/index.ts` grow in length (5→8 Exercise_Entries, 1→3 Routine_Entries) with no interface change.

## Correctness Properties

This ticket is primarily static content plus one narrowed pure-function rule inside an existing, already property-tested validation function (`validateCatalog`). PBT is appropriate here, narrowly: the one behavioral change — when `routine-steps-empty` fires — is a pure function of two boolean conditions over structured input, which is exactly the shape `tests/unit/catalog.test.ts`'s existing property test (`Catalog validation reports exactly the broken rules`) already covers through its `routineBreakage` arbitrary and `applyRoutineBreakage` function. The new content (Exercise_Entries, Routine_Entries, strings) is static data checked by one shipped-content validation call and targeted unit examples, not PBT, per the design's own "when NOT to use PBT" guidance for simple data additions.

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Acceptance criteria testing prework

1.1–1.6, 2.1–2.4 (Catalog entry content and asset paths): Not testable as properties — each is a single, specific piece of shipped content (one id, one slug, one asset path). Covered by example-based assertions against the shipped `entries` array (`catalog.test.ts`'s existing "shipped Catalog content passes validation" plus new targeted `it` blocks reading the three new entries by id), not PBT.

3.1 (every referenced string identifier is non-blank): Already covered, with no new code, by the existing property-agnostic test "every Exercise_Entry has Instruction_Steps, Cues and Safety_Notes from the Strings_Module" in `catalog.test.ts`, which iterates `entries` (now 8) and every Locale. No new test needed; existing test extends automatically.

3.2 (no Avoid word in new strings): Already covered, with no new code, by the existing `strings.test.ts` Avoid-word scan, which iterates every identifier in `locales.en`. No new test needed.

3.3 (Side_Word content matches the Side_Note rule): Already covered, with no new code, by the existing `side-rule.test.ts` test "the Side_Note is wanted for exactly the entries that have a Side_Word", which iterates `entries` (now 8) and asserts `mentionsSide` matches a direct regex scan. No new test needed; the one new Stretch (Grave_Diggers_Stretch, which names "left" and "right") is covered automatically once it is in `entries`.

4.1–4.4 (Witching_Hour content, step order, units, Sets/Rest bounds): Specific shipped content, not a universal property. Covered by example-based assertions reading `findRoutine('witching-hour')` and checking its `steps`/`coolDown` arrays against the exact lists in Requirement 4.

5.1–5.3 (Moonlight_Stretch content): Same as above, for `findRoutine('moonlight-stretch')`.

6.1 (positive length estimate for both new Routines): Testable as an example (a fixed, known input), not a property: `routineMinutes`'s general correctness over arbitrary Routines is already covered by `routine-length.test.ts`'s existing property test, which this ticket does not change; this requirement only needs the two *specific* new Routines checked once each.

6.2–6.3 (`buildSetSlots` ordering, including the empty-`steps` case): Testable as an example for the two specific new Routines (what the Set_Slot order of Witching_Hour and Moonlight_Stretch actually is), not a new property: the general ordering rule for arbitrary Routines is already covered by `workout-slots.test.ts`'s existing property test ("Set_Slots follow the Routine in order"), via `routineArbitrary`. That arbitrary is deliberately left at `minLength: 1` for `steps` (see "Design decisions at a glance"), so it does not itself generate the empty-`steps` shape; this criterion's coverage of that shape comes from the two concrete examples, not from widening the arbitrary.

6.4 (Candy and outcome on full confirmation, including the stretch-only case): Testable as an example for Moonlight_Stretch specifically (confirm every Set_Slot of a stretch-only Routine, check outcome `completed` and the Candy amount), using the existing, unchanged `candyFor`/`startWorkout`/`confirmSet` functions. The general Candy/outcome rule for arbitrary Routines is already covered by existing Workout_Engine property tests (e.g. `workout-candy.test.ts`, `workout-outcome.test.ts`), which this ticket does not change.

6.5 (Routine_List_Screen lists the two new Routines): UI rendering — not a property; covered by extending the existing `routines.spec.ts` E2E test, which already iterates `routines` by Catalog order with no literal count, so it covers 3 Routines automatically with no spec-file edit.

6.6–6.7 (Routine_Detail_Screen's conditional Exercises block): This *is* a genuine property, because the Routine_Detail_Screen's behavior varies meaningfully and testably with one structural input — whether `routine.steps` is empty — across *every* Routine_Entry the Catalog ships, not just the two this ticket adds. Classification: PROPERTY.

7.1–7.5 (the relaxed `routine-steps-empty` rule and its interaction with `routine-cool-down-empty` and every other existing rule): This is the core logic change of the ticket. `validateCatalog` is a pure function; `tests/unit/catalog.test.ts` already has a property test, `Catalog validation reports exactly the broken rules`, that constructs arbitrary broken Routines via `routineBreakage` and asserts the exact violation set. Classification: PROPERTY — this ticket extends that existing property's arbitrary and reflects it into the new two-condition rule rather than inventing a new property, since the existing one already is the general statement "validation reports exactly the broken rules" and the `routine-steps-empty`/`routine-cool-down-empty` interaction is one instance of that.

8.1–8.4, 9.1–9.2 (documentation and updated counts): Not testable as properties — specific file content and specific numbers. Covered by existing or lightly-updated example-based repository/docs tests (`repository-rules.test.ts`, `golden-path-rules.test.ts`, `coach-assets.test.ts`).

### Reflection on redundancy before finalizing properties

The initial pass above identifies two PROPERTY-classified items (6.6–6.7 and 7.1–7.5). Reviewing for redundancy:

- 7.1–7.5 are all one property about `validateCatalog`'s Routine-level rules; the existing `catalog.test.ts` property test is already general enough (its `routineBreakage` arbitrary generates `routine-steps-empty` and `routine-cool-down-empty` independently, each with `list: 'empty' | 'absent'`) that extending it to also exercise *both breakages applied together on the same Routine* covers 7.1, 7.2 and 7.3 as one property, while 7.4 (every other rule unaffected) is already what the existing property asserts for every other `RoutineBreakage` variant with no change needed. 7.5 (the two shipped Routines pass validation) is covered by the existing "shipped Catalog content passes validation" example test, not a new property. So 7.1–7.5 collapse to **one** property: extend the existing validation-completeness property so its generated Routines can carry *both* a `routine-steps-empty`-shaped breakage and a `routine-cool-down-empty`-shaped breakage at once, and assert the violation set still matches exactly what the narrowed two-condition rule predicts.
- 6.6–6.7 is one property about the Routine_Detail_Screen, independent of the Catalog-level property above (one is a pure function over Catalog drafts, the other is a rendering rule over the shipped `routines` array); it does not reduce further.

Two properties remain after reflection.

### Property 1: Empty steps violation requires an empty Cool-down

*For any* Routine draft where `steps` and `coolDown` are each independently chosen to be empty, non-empty, or (for `steps`) undefined, `validateCatalog` reports a `routine-steps-empty` violation for that Routine if and only if both `steps` and `coolDown` are empty (or undefined), and reports a `routine-cool-down-empty` violation for that Routine if and only if `coolDown` is empty (or undefined), independently of what `routine-steps-empty` reports.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4**

### Property 2: The Routine_Detail_Screen shows the Exercises block exactly when `steps` is non-empty

*For any* Routine_Entry the Catalog ships, the Routine_Detail_Screen renders the "Exercises" heading and its Exercise list if and only if that Routine_Entry's `steps` list is non-empty, and always renders the Cool-down heading and its Stretch list.

**Validates: Requirements 6.6, 6.7**

## Error Handling

No new error path. `validateCatalog` continues to return a list of violations rather than throw; a Routine with both lists empty still reports two violations (`routine-steps-empty` and `routine-cool-down-empty`), same as before this change for that specific input shape. `findRoutine`/`findEntryById` lookups used by the Routine screens and tests already throw a descriptive error when a referenced id is missing (existing behavior in `src/catalog/index.ts` and test helpers), which this ticket relies on unchanged if a new Routine_Step ever named an unknown entry — it does not, by construction (Requirement 7.5).

## Testing Strategy

**Dual approach.** Unit tests (Vitest) cover every acceptance criterion; property tests (fast-check, already a dependency) cover the two PROPERTY-classified items above at a minimum of 100 iterations each, tagged with the design property they implement. No E2E spec file is added or changed: `tests/e2e/routines.spec.ts` and `tests/e2e/workout.spec.ts` already iterate `routines` and `entries` from the Catalog with no literal count or id, so they exercise the two new Routines and three new Exercise_Entries once this ticket's Catalog content lands, with no edit.

**Unit tests** (new `it` blocks, added to existing files, no new test file except where noted):
- `tests/unit/catalog.test.ts`: shipped-content validation already asserts `validateCatalog(catalogContent)` is empty, which now also covers the 3 new entries and 2 new Routines; new example-based assertions reading `findRoutine('witching-hour')` and `findRoutine('moonlight-stretch')` for their exact `steps`/`coolDown` shape (Requirements 4, 5); one new `RuleExample` for `routine-steps-empty` with `coolDown` also empty (to show the criterion-7.3 "both empty" case still violates) alongside the existing "steps empty, coolDown non-empty passes" shown by the two shipped Routines passing validation.
- `tests/unit/routine-length.test.ts`: two new example-based `it` blocks for Witching Hour's and Moonlight Stretch's `routineSeconds`/`routineMinutes` (Requirement 6.1), using the exact numbers from the "Witching Hour timing" research above.
- `tests/unit/workout-slots.test.ts`: two new example-based `it` blocks mirroring the existing "Graveyard Shift has 9 Set_Slots" test, for Witching Hour's full slot list and Moonlight Stretch's slot list starting on the first Cool-down Set (Requirements 6.2, 6.3).
- A new `it` block (in `tests/unit/workout-engine.test.ts` or `workout-outcome.test.ts`, alongside the existing Graveyard-Shift-specific examples there) that confirms every Set_Slot of Moonlight_Stretch and checks the outcome is `completed` with the expected Candy total (Requirement 6.4).
- `tests/unit/catalog-partition.test.ts`: the existing "Exercises are X, Y, Z in order" and "Stretches are X, Y in order" examples extend to list all 8/3 entries in Catalog order, which also protects Requirement 1–2's ids/slugs.
- `tests/unit/coach-assets.test.ts`: the three hard-coded counts (5→8, 15→24, 20→32) are updated in place (Requirement 9.1); no other logic in that file changes (Requirement 9.2).
- `tests/unit/strings.test.ts` and `tests/unit/side-rule.test.ts`: no new test needed; both already iterate `entries`/`locales` generically and extend automatically, as noted in the prework (Requirements 3.1–3.3).
- `tests/unit/repository-rules.test.ts`: the `docs/adr/` regex in "domain docs are committed" changes from `/^docs\/adr\/000[1-4]-.+\.md$/` with `toHaveLength(4)` to `/^docs\/adr\/000[1-6]-.+\.md$/` with `toHaveLength(6)` (Requirement 8.3).
- `tests/unit/golden-path-rules.test.ts`: the structure-steering text-match test's `0001–0005` expectation becomes `0001–0006` (Requirement 8.4). This is the one existing test outside this ticket's own content that a correct implementation must touch, because it asserts a literal range string.
- A new, small test (in `tests/unit/catalog.test.ts` or a short new `tests/unit/adr-0006.test.ts` following no existing per-ADR test precedent, so placed alongside the repository-rules ADR check instead) confirming `docs/adr/0006-routine-may-be-stretch-only.md` exists with one `# ` title and at least one non-empty paragraph, mirroring the shape-check already used for ADR 0005 in `golden-path-rules.test.ts` (Requirement 8.1) — reusing that file's existing `adrFacts` helper rather than duplicating it.

**Property tests** (fast-check, `numRuns: 200`, each tagged `// Feature: nice-to-have-content, Property N: …`):
- Property 1 is implemented by widening `tests/unit/catalog.test.ts`'s existing `routineBreakage` arbitrary / `applyRoutineBreakage` reflection so that a generated Routine can carry a `routine-steps-empty`-style emptying of `steps` (`list: 'empty' | 'absent'`) together, in the same generated case, with a `routine-cool-down-empty`-style emptying of `coolDown`; the existing top-level property test (`Catalog validation reports exactly the broken rules`) already asserts the exact violation set matches what the rules predict, so extending its input space to cover "both empty at once" is sufficient — no new `it` block, no new arbitrary module.
- Property 2 is a new `it` block, most naturally in `tests/unit/routine-labels.test.ts` (already imports `@/catalog` and exercises Routine-facing pure logic) or as a small new rendering test next to `RoutineDetailScreen`; since `RoutineDetailScreen` is a Server Component, this design tests the *decision* (render-or-not) as a pure predicate extracted alongside the component — e.g. a small exported helper `showsStepsHeading(routine: RoutineEntry): boolean` returning `routine.steps.length > 0`, colocated in `src/ui/routines/labels.ts` next to the other pure Routine label helpers, with the property generated over `fc.constantFrom(...routines)` (the three shipped Routines) asserting `showsStepsHeading(routine) === (routine.steps.length > 0)` for every one of them, and a companion rendering check (example-based, not property) that `RoutineDetailScreen` of Moonlight_Stretch specifically omits the heading/list in its rendered output.

## Review and Approval

`requirements.md` exists at `.kiro/specs/nice-to-have-content/requirements.md` and is the basis for this design. No further research is outstanding: the two new timing estimates (13 min, 4 min) are derived directly from the shipped `routineSeconds`/`routineMinutes` functions with the content chosen above, with no external dependency.
