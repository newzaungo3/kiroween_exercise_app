# Design Document: Candy Burst and Sound

## Overview

This design covers ticket `12-candy-burst-and-sound`. It makes every confirmed Set pay out visibly and, when the user wants it, audibly:

1. **Pure rules** (`src/ui/workout/`): the Burst_Rule `burstOf(previous, next)` decides from two consecutive Workout_Views whether one Set was just confirmed. The Bonus_Rule `bonusOf(summary)` returns the Completion_Bonus for a Summary_View with `bonusIncluded`. A pure Celebration reducer holds the showing Candy_Burst and the Candy_Note for the Workout_Live_Region, outside the run state of `runReducer`.
2. **Candy_Burst, Reduced_Motion_Burst and Bonus_Moment** (UI components): a jack-o'-lantern drawn as inline SVG with token colours, Candy pieces animated with `transform` and `opacity` only, and the text `+1`. The Burst_Layer sits on the heading line of the current panel, takes no pointer input and never changes layout. The Bonus_Moment replaces the `summary.bonus` line on the Summary_Panel.
3. **Progress_Store Schema_Version 4**: a `settings: { soundOn }` member, migration from versions 1, 2 and 3 with sound off, repair of a damaged `settings` member to sound off, and the operation `setSoundOn(on)` that returns a `SoundSettingChange`.
4. **Sound**: the Sound_Toggle next to the Routine heading on the Workout_Screen, and the Sound_Player over an injected Audio_Backend (the browser one wraps `HTMLAudioElement`). Nothing is requested or created until sound is turned on. The Set_Confirmed_Sound plays with each Candy_Burst; the Candy_Pop_Sound plays with the Bonus_Moment after the Bonus_Delay.
5. **Sound_Clips**: two CC0 MP3 files that the Builder delivers under `public/assets/sounds/`, listed in `assets/sounds/README.md` (the Sound_Sources file), with Unit_Suite checks on files, entries, licence, size and duration.

**ADR check.** No conflict with ADR 0001 (website, phone-first; the Burst_Layer and the Sound_Toggle are laid out for the Phone_Viewport and the Laptop_Viewport). No conflict with ADR 0002: the Sound_Setting joins the one existing `localStorage` key as a new member; nothing else is stored and nothing is sent. No conflict with ADR 0003: the Candy_Burst is DOM and SVG outside the 3D scene, so the 3D budget, the no-shadow and no-post-processing rules are untouched; the sound files are CC0, which ADR 0003 already names as the allowed fallback licence, and they are not 3D assets. No conflict with ADR 0004: the Builder delivers the sound files as consumed files, like the GLBs; app code never authors them.

**Earlier rules this ticket changes, stated openly:**

- **"The live region carries only the panel"** (tickets 06 and 07). After a confirm the Workout_Live_Region now starts with the Candy gained (and, at the summary of a completed Workout, the Completion_Bonus), followed by the same panel text as before. It still changes only when the panel changes and still carries no timer.
- **The `summary.bonus` line** (ticket 06) is replaced by the Bonus_Moment. The string `summary.bonus` is removed; `summary.noBonus` stays.
- **Schema_Version 3** (ticket 11) becomes 4. Tests that assert version 3 in stored text or seed version 4 as the newer case change as Requirement 14 criterion 6 allows.
- **The Workout_Screen header**: the `h1` and the new Sound_Toggle now sit in one header row. The Workout_Screen also shows `progress.unavailable` when the Persistent_Flag is false, which it did not before.

### Design decisions at a glance

| Decision | Choice | Main reason |
|---|---|---|
| What triggers a burst | `burstOf(previous, next)`: the Confirmed_Count grows by exactly one | Covers every path out of a confirm (Rest, Rest of 0, summary) and nothing else (Requirement 1) |
| Where the previous view comes from | The Celebration state keeps `lastView`; updated during render with the "store information from previous renders" pattern | The burst and the new panel appear in the same render (Requirement 2.1) |
| Restored Workout | `lastView` starts `null`; the restored view is the first view | No burst for old Sets (Requirement 1.2) |
| Where burst state lives | `useCelebration` in the Workout_Screen, a `useState` over the pure `celebrationReducer`; never in `runReducer` | Bursts can never change the Workout (Requirement 6) |
| Burst_Layer position | Absolutely positioned in a `flow-root` Panel_Area wrapper, over the inline-end part of the panel's first line (the `h2` heading), clipped with `overflow: hidden` | Every panel starts with a text-only heading, so the layer covers no control, and it sits where the user's eyes go after a confirm |
| Several bursts | One at a time, keyed by a burst id; a new event replaces the old one and restarts the 1,200 ms timer | Requirement 2.3; React remounts the keyed element, so CSS animation restarts |
| Ending a burst | Panel key changes, page hidden, or the 1,200 ms UI timer | Requirement 2.5, 2.10; the timer is `setTimeout`, never the Workout_Clock |
| Reduced motion | `useReducedMotion()` in `src/ui/motion/`; the form (`animated` or `still`) is fixed when a burst starts; CSS `prefers-reduced-motion` also turns animation off | Requirement 3.4, 3.5 |
| Live region | A Candy_Note `{ panelKey, candy, bonus }` that lives until the panel key changes; prefixes the panel text | Announced once with the panel, never on its own, never again after pause and resume (Requirement 4) |
| Bonus_Moment timing | `useBonusMoment`: stage `waiting` → (600 ms) `animating` → (1,200 ms) `still`; `still` at once with reduced motion or on page hidden | Requirement 5.3, 3.3, 6.5 |
| Stored setting | `settings: { soundOn: boolean }` in Schema_Version 4 | Later settings join the same member (Requirement 7) |
| `setSoundOn` return | `SoundSettingChange`: `{ changed: true, soundOn }` or `{ changed: false, reason: 'unchanged' \| 'invalid' }` | Same shape as `EquipResult`; the name avoids the Avoid word "result" |
| Who calls `setSoundOn` | Only the Recording_Bridge, through a `sound` prop of the Workout_Screen | `src/ui/workout/` keeps importing no Progress code |
| Sound_Toggle name | Button text "Sound effects" (the accessible name) plus a visible state word "on"/"off" marked `aria-hidden`; `aria-pressed` carries the state | One stable name (Requirement 9.2), the state in text (9.3), and the visible text starts with the accessible name (WCAG label in name) |
| Sound_Player | `createSoundPlayer(backend)` with `setEnabled`, `setPageHidden`, `play`, `playAfter`, `cancelPending`, `dispose` | Pure enough to test with a recording fake and Vitest fake timers (Requirement 10) |
| Loading clips | On the first `setEnabled(true)`; kept for the rest of the mount; released on unmount | Zero requests while off (10.2), one load per clip (10.3) |
| Which clip when | Set_Confirmed_Sound with each burst start; Candy_Pop_Sound `playAfter(600)` when a Bonus_Moment starts with sound on | The ticket's two sounds never play at the same instant |
| Sound files | Delivered by the Builder; the Unit_Suite fails until both files and their Sound_Sources entries exist | The agent cannot fetch binary files; the ticket cannot close without them |

### Research findings

- **`HTMLMediaElement.play()`** returns a promise that rejects with `NotAllowedError` when the browser does not allow script-started playback, and sites must handle that ([MDN: HTMLMediaElement.play()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/play)). The browser Audio_Backend therefore catches every `play()` rejection and drops the play (Requirement 10.8). Content was rephrased for compliance with licensing restrictions.
- **Autoplay policy.** Chrome allows sound once the user has interacted with the page ([Chrome autoplay policy](https://developer.chrome.com/blog/autoplay)). Every Sound_Clip play here follows a user action: the Set_Confirmed_Sound starts in the effect that runs right after the confirm click; the Candy_Pop_Sound starts 600 ms later. Safari on iOS is stricter about plays that are not inside the gesture handler; if it blocks the delayed Candy_Pop_Sound, the play is dropped silently. This is listed as an eye check on a real iPhone.
- **Setting `src` starts a fetch.** An `Audio` element with `preload="auto"` and a `src` requests the file. The backend creates elements only inside `load()`, which the Sound_Player calls only after sound is turned on, so a user who never turns sound on downloads nothing (Requirement 10.2, 13.6).
- **Stopping and releasing.** `pause()` plus `currentTime = 0` stops a clip and rewinds it; removing the `src` attribute and calling `load()` releases the media resource. Restarting a clip that is still playing is `currentTime = 0` then `play()`, so at most one copy of each clip is audible (Requirement 10.13).
- **React render-phase update.** React supports updating a component's own state during render to store information from the previous render ([React: useState, "Storing information from previous renders"](https://react.dev/reference/react/useState#storing-information-from-previous-renders)). `useCelebration` uses it so the burst and the new panel commit in one render. Content was rephrased for compliance with licensing restrictions.
- **No DOM test environment.** `vitest.config.mts` runs `environment: 'node'`, and `package.json` has no jsdom or Testing Library. Unit tests therefore cover the pure rules, the Celebration reducer, the Bonus stage rule and the Sound_Player (fake backend, fake timers); rendering and layout are checked in Playwright.
- **Existing helpers.** `tests/unit/support/workout.ts` has `commandScriptArbitrary` and `playScript` (confirm, skip Set, skip Rest, pause, Auto_Pause, resume, quit, advance with clock values), which the new properties reuse through `runReducer` and `workoutView`. `tests/unit/support/progress.ts` has the in-memory, spy and throwing adapters and the Progress_Data arbitraries that the Schema_Version 4 properties extend.
- **Panel layout.** Every panel in `Panels.module.css` is a `section.panel` (column flex, `margin-block: 1rem`) whose first child is the `h2.heading` (`font-size: 1.75rem`, `line-height: 1.2`, text only). The Rest_Panel's timer is the second child. The Burst_Layer covers only the heading line, so it never reaches the timer or a button.
- **Earlier tests this ticket changes** (Requirement 14.6): `tests/unit/progress-codec.test.ts`, `progress-store.test.ts`, `progress-rules.test.ts`, `progress-modes.test.ts`, `progress-crypt.test.ts` and `tests/unit/support/progress.ts` (version 3 as current, version 4 as newer, data without `settings`); `tests/unit/strings-format.test.ts` (the `summary.bonus` row); `tests/e2e/candy-and-history.spec.ts` (`toBe(3)`, full-text seeds); `tests/e2e/resume-after-refresh.spec.ts` (`toBe(3)` after the first change); `tests/e2e/the-crypt.spec.ts` (the stored version after the first change); `tests/e2e/support/progress.ts` (version 3 seeds); `tests/e2e/workout.spec.ts` (the `summary.bonus` line and the live region texts after a confirm); `tests/e2e/workout-controls.spec.ts` (the `summary.bonus` count and the summary announcement after a confirm of the final Set).

Not verified here: how loud the clips are on a phone speaker next to the user's own music, and whether iOS Safari plays the delayed Candy_Pop_Sound. Both are eye and ear checks at the end of this document.

## Architecture

### Module view

```mermaid
flowchart LR
  subgraph Engine["src/workout-engine/ (unchanged)"]
    CY[candy.ts: candyPerSet, completionBonus]
    WT[types.ts: WorkoutView, SummaryView]
  end
  subgraph Store["src/progress-store/"]
    T4[types.ts v4: SettingsData, SoundSettingChange] --> R4[rules.ts: withSoundOn]
    T4 --> C4[codec.ts: 1,2,3 to 4]
    R4 --> S4[store.ts: setSoundOn]
    C4 --> S4
  end
  subgraph PUI["src/ui/progress/"]
    UP[useProgress.ts: setSoundOn]
    RB[RecordedWorkoutScreen.tsx: sound prop]
  end
  subgraph Workout["src/ui/workout/"]
    BR[burst-rule.ts: burstOf]
    BO[bonus-rule.ts: bonusOf]
    CE[celebration.ts: celebrationReducer]
    UC[useCelebration.ts]
    UB[useBonusMoment.ts]
    CB[CandyBurst.tsx + JackOLantern.tsx]
    BM[BonusMoment.tsx]
    ST[SoundToggle.tsx]
    WS[WorkoutScreen.tsx]
    SP[SummaryPanel.tsx]
    RR[run.ts: runReducer, unchanged]
  end
  subgraph Motion["src/ui/motion/"]
    RM[useReducedMotion.ts]
  end
  subgraph Sound["src/ui/sound/"]
    CL[clips.ts: soundClipPaths]
    PL[sound-player.ts: createSoundPlayer]
    BA[browser-audio.ts: createBrowserAudioBackend]
    US[useSoundPlayer.ts]
  end
  CY --> BR
  CY --> BO
  WT --> BR
  BR --> CE --> UC --> WS
  BO --> CE
  BO --> UB --> WS
  RM --> UC
  RM --> UB
  CL --> PL
  BA --> US
  PL --> US --> WS
  S4 --> UP --> RB --> WS
  WS --> CB
  WS --> ST
  WS --> SP --> BM
  WS --> RR
```

Rules that hold unchanged: the Workout_Engine imports no React, Three.js, storage or UI and gains nothing; `runReducer` keeps its actions and outputs; the Progress_Store imports no Catalog, UI, React or Three.js and only types from the engine; only `src/ui/progress/` and `src/progress-store/` import `@/progress-store`; `src/ui/workout/` imports no Progress code; the UI reaches the Viewer only through `@/viewer/ViewerIsland`; only `tokens.ts` holds colour literals; all user-facing text comes from `src/ui/strings.ts`. New: `src/ui/sound/` and `src/ui/motion/` import nothing from the engine, the Progress_Store or the Viewer; the Read_Only_Bridge names no `setSoundOn`.

### Files after this ticket

```
src/progress-store/
  types.ts            # schemaVersion 4; SettingsData; ProgressData.settings; ProgressSnapshot.soundOn;
                      # SoundSettingChange; ProgressStore.setSoundOn
  rules.ts            # defaultSettings; withSoundOn; carry/emptyProgress/snapshotOf carry settings
  codec.ts            # version table 1 -> 4, 2 -> 4, 3 -> 4, 4 read; parseSettings
  store.ts            # + setSoundOn; sameView compares soundOn
  index.ts            # exports SettingsData, SoundSettingChange
src/ui/progress/
  useProgress.ts      # + setSoundOn
  RecordedWorkoutScreen.tsx  # passes sound = { on, persistent, onChange } to WorkoutScreen
src/ui/motion/
  useReducedMotion.ts # NEW: matchMedia('(prefers-reduced-motion: reduce)'), SSR value false
src/ui/sound/
  clips.ts            # NEW: SoundClipId, soundClipPaths (the one constant)
  sound-player.ts     # NEW: AudioBackend, AudioClipHandle, SoundPlayer, createSoundPlayer
  browser-audio.ts    # NEW: createBrowserAudioBackend (HTMLAudioElement)
  useSoundPlayer.ts   # NEW: one player per Workout_Screen mount
src/ui/workout/
  burst-rule.ts       # NEW: BurstEvent, confirmedCount, burstOf
  bonus-rule.ts       # NEW: bonusOf
  celebration.ts      # NEW: burstDurationMs, bonusDelayMs, CelebrationState, celebrationReducer,
                      #      candyAnnouncement, BonusStage, nextBonusStage
  useCelebration.ts   # NEW: render-phase update, expiry timer, page-hidden end, Set_Confirmed_Sound
  useBonusMoment.ts   # NEW: Bonus stages, Candy_Pop_Sound scheduling
  JackOLantern.tsx    # NEW: inline SVG, aria-hidden, token colours
  CandyBurst.tsx      # NEW: BurstLayer and CandyBurst (both forms)
  BonusMoment.tsx     # NEW
  SoundToggle.tsx     # NEW
  Celebration.module.css  # NEW: layer, burst, pieces, keyframes, reduced-motion query
  WorkoutScreen.tsx   # + header row, Panel_Area, Burst_Layer, Candy_Note, sound prop, unavailable line
  WorkoutScreen.module.css  # + .header, .panelArea
  SummaryPanel.tsx    # bonusOf instead of outcome check; BonusMoment replaces summary.bonus
src/ui/strings.ts     # additions; summary.bonus removed
public/assets/sounds/
  set_confirmed.mp3   # DELIVERED by the Builder (CC0, <= 50 KB, <= 2.0 s)
  candy_pop.mp3       # DELIVERED by the Builder
assets/sounds/README.md  # Sound_Sources: one entry per Sound_Clip
readme.md             # + "Sound effects" credits section linking assets/sounds/README.md
.kiro/steering/structure.md  # ticket 12 in "Current state"; public/assets/sounds/ and assets/sounds/README.md in the tree
```

### A confirmed Set

```mermaid
sequenceDiagram
  participant U as User
  participant SP as Set_Panel
  participant R as useWorkoutRun (runReducer)
  participant C as useCelebration
  participant L as Burst_Layer
  participant LR as Workout_Live_Region
  participant P as Sound_Player
  U->>SP: Confirm Set
  SP->>R: dispatch confirm(now)
  R-->>C: next WorkoutView (same render)
  C->>C: burstOf(lastView, view) = { candy: 1, position }
  C->>C: burst = { id, form, panelKey }; note = { panelKey, candy, bonus }
  C-->>L: CandyBurst (key = id), aria-hidden
  C-->>LR: "1 Candy earned. Rest. Next: ..." (one text with the panel)
  C->>P: effect on burst id: play('setConfirmed') (no-op while off or hidden)
  Note over C: setTimeout(1,200 ms) -> expire(id)
  alt panel changes, pause, Auto_Pause or page hidden first
    C->>C: burst = null at once (note stays until the panel key changes)
  end
```

### The summary of a completed Workout

```mermaid
sequenceDiagram
  participant W as WorkoutScreen
  participant C as useCelebration
  participant B as useBonusMoment
  participant S as Summary_Panel
  participant P as Sound_Player
  W->>C: summary view after the final confirm
  C-->>W: final Set burst on the summary heading line; note with bonus 5
  W->>B: bonusOf(view) = 5, reducedMotion
  B-->>S: stage 'waiting' ('still' with reduced motion); Bonus_Moment text present now
  B->>P: playAfter('candyPop', 600) if sound is on now
  Note over B: 600 ms
  B-->>S: stage 'animating' (motion only)
  P->>P: play candy_pop.mp3 (unless off, hidden or cancelled)
  Note over B: 1,200 ms
  B-->>S: stage 'still' (no replay on re-render or balance change)
```

## Components and Interfaces

### Burst_Rule (`src/ui/workout/burst-rule.ts`, pure)

```ts
import { candyPerSet } from '@/workout-engine';
import type { WorkoutView } from '@/workout-engine';

/** One confirmed Set: the Candy gained and its 1-based position in the Workout. */
export interface BurstEvent {
  readonly candy: number;    // candyPerSet
  readonly position: number; // 1-based Set_Slot index
}

/** Number of Set_Results equal to 'confirmed'. */
export function confirmedCount(view: WorkoutView): number;

/** Burst_Rule. Null for no previous view, equal or lower counts, a jump of more than one,
 *  or a different number of Set_Slots. Reads nothing else and mutates nothing. */
export function burstOf(previous: WorkoutView | null, next: WorkoutView): BurstEvent | null;
```

Algorithm: `previous === null` → null; `previous.results.length !== next.results.length` → null; `confirmedCount(next) - confirmedCount(previous) !== 1` → null; `i` = the first index where `previous.results[i] !== 'confirmed'` and `next.results[i] === 'confirmed'`; none → null; else `{ candy: candyPerSet, position: i + 1 }`. It reads `results` only, so a paused, summary or restored view needs no special case.

### Bonus_Rule (`src/ui/workout/bonus-rule.ts`, pure)

```ts
import { completionBonus } from '@/workout-engine';
import type { SummaryView } from '@/workout-engine';

/** The Completion_Bonus for a Summary_View with bonusIncluded; null otherwise. */
export function bonusOf(view: SummaryView): number | null; // view.bonusIncluded ? completionBonus : null
```

### Celebration state (`src/ui/workout/celebration.ts`, pure)

```ts
export const burstDurationMs = 1_200;
export const bonusDelayMs = 600;

export type BurstForm = 'animated' | 'still';

export interface ShownBurst {
  readonly id: number;          // increases by one per Burst_Event; the React key
  readonly event: BurstEvent;
  readonly form: BurstForm;     // fixed at start (Requirement 3.4)
  readonly panelKey: string;    // the panel the confirm produced
}

/** What the Workout_Live_Region adds to the panel text, until the panel key changes. */
export interface CandyNote {
  readonly panelKey: string;
  readonly candy: number;
  readonly bonus: number | null; // the Completion_Bonus at a completed summary
}

export interface CelebrationState {
  readonly lastView: WorkoutView | null;
  readonly burst: ShownBurst | null;
  readonly note: CandyNote | null;
  readonly nextId: number;
}

export type CelebrationAction =
  | { readonly type: 'view'; readonly view: WorkoutView | null; readonly panelKey: string; readonly reducedMotion: boolean }
  | { readonly type: 'expire'; readonly id: number }
  | { readonly type: 'end' }; // page hidden, or the Workout_Screen leaves the panel

export const initialCelebration: CelebrationState; // { lastView: null, burst: null, note: null, nextId: 1 }

export function celebrationReducer(state: CelebrationState, action: CelebrationAction): CelebrationState;

/** The live-region text: the panel text, prefixed with the Candy_Note when it belongs to this panel. */
export function candyAnnouncement(note: CandyNote | null, panelKey: string, panelText: string): string;

export type BonusStage = 'waiting' | 'animating' | 'still';
export type BonusEvent = 'delayEnded' | 'animationEnded' | 'hidden';
export function firstBonusStage(reducedMotion: boolean): BonusStage; // reduced ? 'still' : 'waiting'
export function nextBonusStage(stage: BonusStage, event: BonusEvent): BonusStage;
```

`celebrationReducer`:

- `view`: when `action.view === state.lastView`, return `state` (same object). Otherwise compute `event = action.view === null ? null : burstOf(state.lastView, action.view)`.
  - With an event: `burst = { id: nextId, event, form: reducedMotion ? 'still' : 'animated', panelKey }`, `note = { panelKey, candy: event.candy, bonus: view.phase === 'summary' ? bonusOf(view) : null }`, `nextId + 1`.
  - Without one: keep `burst` only if `burst.panelKey === panelKey`, keep `note` only if `note.panelKey === panelKey`.
  - Always set `lastView = action.view`.
- `expire`: `burst = null` only if `burst?.id === action.id` (a stale timer never ends a newer burst).
- `end`: `burst = null`; `note` and `lastView` unchanged.

`candyAnnouncement`: when `note?.panelKey !== panelKey`, returns `panelText`; with `bonus === null`, `format('workout.announce.candy', { candy, next: panelText })`; otherwise `format('workout.announce.candyBonus', { candy, bonus, next: panelText })`.

`nextBonusStage`: `waiting` + `delayEnded` → `animating`; `animating` + `animationEnded` → `still`; any stage + `hidden` → `still`; anything else unchanged. `still` is final.

The Workout_Screen computes `panelKey(view)` as today (`preparing`, `set-N`, `rest-N`, `paused`, `summary`). A pause, an Auto_Pause, a skip Set, a skip Rest, the end of a Rest and a quit all change the key, so they end a burst through the `view` action; a tick keeps the key, so a burst survives ticks.

### Hooks

`src/ui/motion/useReducedMotion.ts`:

```ts
/** The Reduced_Motion_Preference; false on the server and during hydration. */
export function useReducedMotion(): boolean;
// useSyncExternalStore over matchMedia('(prefers-reduced-motion: reduce)') 'change'; false when matchMedia is missing
```

`src/ui/workout/useCelebration.ts`:

```ts
export interface Celebration {
  readonly burst: ShownBurst | null;
  readonly note: CandyNote | null;
}
export function useCelebration(
  view: WorkoutView | null,
  panelKey: string,
  sound: SoundPlayer | null,
): Celebration;
```

- `const [state, setState] = useState(initialCelebration)`. During render, if `state.lastView !== view`, compute `next = celebrationReducer(state, { type: 'view', view, panelKey, reducedMotion })`, call `setState(next)` and use `next` for this render (the documented render-phase pattern; React re-renders before commit).
- Effect keyed on `burst?.id`: `setTimeout(burstDurationMs)` dispatches `expire(id)`; cleanup clears it. The effect also calls `sound?.play('setConfirmed')` once per new burst id. A Sound_Setting that turns on after the burst started never re-runs this effect (Requirement 10.12).
- `useOnPageHidden(() => setState(s => celebrationReducer(s, { type: 'end' })), burst !== null)` ends a showing burst on Page_Hidden.

`src/ui/workout/useBonusMoment.ts`:

```ts
export interface BonusMomentView { readonly bonus: number; readonly stage: BonusStage }
export function useBonusMoment(
  view: WorkoutView | null,
  sound: SoundPlayer | null,
  soundOn: boolean,
): BonusMomentView | null;
```

- Active when `view?.phase === 'summary'` and `bonusOf(view) !== null`. On entering it, the hook fixes `stage = firstBonusStage(reducedMotion)` and, if `soundOn` is true at that moment, calls `sound?.playAfter('candyPop', bonusDelayMs)`.
- Timers: `bonusDelayMs` → `delayEnded`; `bonusDelayMs + burstDurationMs` → `animationEnded`. Under reduced motion the stage is already `still` and no visual timer runs, but the Candy_Pop_Sound still waits for the Bonus_Delay (Requirement 10.5).
- `useOnPageHidden(..., stage !== 'still')` applies `hidden`. Leaving the summary (unmount) clears the timers and calls `sound?.cancelPending()`.
- The stage lives in hook state created once per summary, so a re-render or a Candy_Balance change never replays the animation.

### Sound_Player (`src/ui/sound/`)

`clips.ts`:

```ts
export type SoundClipId = 'setConfirmed' | 'candyPop';
/** The one place that names the served Sound_Clip paths. */
export const soundClipPaths: { readonly [K in SoundClipId]: string } = {
  setConfirmed: '/assets/sounds/set_confirmed.mp3',
  candyPop: '/assets/sounds/candy_pop.mp3',
};
```

`sound-player.ts`:

```ts
/** One loaded clip. Every method is safe to call after a load failure. */
export interface AudioClipHandle {
  /** Starts from position 0; restarts if already playing. Resolves or rejects; never throws. */
  play(): Promise<void>;
  /** Stops and rewinds. */
  stop(): void;
  /** Stops and frees the media resource. */
  release(): void;
}

export interface AudioBackend {
  /** Creates one audio object for a same-origin path and starts loading it. */
  load(path: string): AudioClipHandle;
}

export interface SoundPlayer {
  /** true: loads both clips on the first call, then reuses them. false: stops every clip and cancels pending plays. */
  setEnabled(on: boolean): void;
  /** true: stops every clip and cancels pending plays; plays are dropped while hidden. */
  setPageHidden(hidden: boolean): void;
  /** Plays at once from position 0, only while enabled and visible. */
  play(clip: SoundClipId): void;
  /** Plays after delayMs, unless disabled, hidden, cancelled or disposed first. */
  playAfter(clip: SoundClipId, delayMs: number): void;
  cancelPending(): void;
  /** Stops, cancels and releases everything; later calls do nothing. */
  dispose(): void;
}

export function createSoundPlayer(backend: AudioBackend): SoundPlayer;
```

Rules inside `createSoundPlayer`: clips are `null` until the first `setEnabled(true)`, which calls `backend.load` once per path from `soundClipPaths`. `play` checks `enabled && !hidden && !disposed`, then calls `handle.play()` and attaches a `catch` that drops the error. A `play` call that throws synchronously is caught too. `playAfter` uses `setTimeout` (global timers, so Vitest fake timers drive them) and keeps the ids for cancellation. The player plays only the two ids of `SoundClipId`; it has no loop option and no other entry point.

`browser-audio.ts`:

```ts
export function createBrowserAudioBackend(): AudioBackend;
// load(path): const audio = new Audio(); audio.preload = 'auto'; audio.loop = false; audio.src = path;
// play(): audio.currentTime = 0; return audio.play().catch(() => undefined)
//         (a synchronous throw is caught and turned into a resolved promise)
// stop(): audio.pause(); audio.currentTime = 0
// release(): stop(); audio.removeAttribute('src'); audio.load()
```

`useSoundPlayer.ts`:

```ts
/** One Sound_Player for the mounted Workout_Screen; null during server rendering. */
export function useSoundPlayer(soundOn: boolean): SoundPlayer | null;
```

It creates the player in an effect on mount (no audio object is created until `setEnabled(true)`), disposes it on unmount, calls `setEnabled(soundOn)` whenever `soundOn` changes and `setPageHidden` on `visibilitychange`. No other screen calls it, so no other screen requests or plays a Sound_Clip (Requirement 10.10).

### Candy_Burst, Burst_Layer and Bonus_Moment

`JackOLantern.tsx`: an inline `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">` with a pumpkin body in `var(--color-orange)`, a stem in `var(--color-purple)`, and eyes and mouth in `var(--color-bg)`. Fill colours are set through CSS classes in `Celebration.module.css`, never as literals.

`CandyBurst.tsx`:

```tsx
/** Always rendered inside the Panel_Area; empty when no burst shows. */
export function BurstLayer({ burst }: { readonly burst: ShownBurst | null }): JSX.Element;
// <div className={styles.layer} aria-hidden="true" data-burst-layer>
//   {burst ? <CandyBurst key={burst.id} burst={burst} /> : null}
// </div>

function CandyBurst({ burst }: { readonly burst: ShownBurst }): JSX.Element;
// <div className={styles.burst} data-candy-burst data-burst-form={burst.form}>
//   <JackOLantern className={styles.lantern} />
//   {burst.form === 'animated' ? six <span className={styles.piece} data-piece={i} /> : null}
//   <span className={styles.gain}>{format('workout.burst.candy', { candy: String(burst.event.candy) })}</span>
// </div>
```

`BonusMoment.tsx`:

```tsx
export function BonusMoment({ bonus, stage }: BonusMomentView): JSX.Element;
// <div className={styles.bonus} data-bonus-moment data-bonus-stage={stage}>
//   <div className={styles.bonusArt} aria-hidden="true">
//     <JackOLantern />
//     {stage === 'animating' ? six pieces : null}
//   </div>
//   <p className={panelStyles.text}>{format('summary.bonusMoment', { bonus: String(bonus) })}</p>
// </div>
```

`Celebration.module.css` (tokens only, rem sizes):

- `.layer`: `position: absolute; inset-block-start: 1rem` (the panel's `margin-block`); `inset-inline-end: 0`; `inline-size: min(9rem, 45%)`; `block-size: calc(1.75rem * 1.2)` (the heading's line box); `overflow: hidden`; `pointer-events: none`; `z-index: 1`.
- `.burst`: `position: absolute; inset: 0; display: flex; align-items: center; justify-content: flex-end; gap: 0.25rem`. Being absolute, it adds no size to any box.
- `.lantern`: `block-size: 100%; inline-size: auto`. `.gain`: display font, `var(--color-orange)`, `font-size: 1.5rem; line-height: 1`.
- `[data-burst-form='animated'] .lantern`: keyframes `lanternPop` (`transform: scale(.6)` → `scale(1.15)` → `scale(1)`; `opacity`), 1,200 ms, `forwards`.
- `.piece`: `position: absolute`, a 0.5rem round dot with `background: var(--color-purple)`, `var(--color-orange)` or `var(--color-text)` by `data-piece`; keyframes `pieceFly` move it with `transform: translate(var(--dx), var(--dy))` and fade with `opacity`, inside the clipped layer. `--dx`/`--dy` are set per `data-piece` in CSS (no inline style needed).
- `[data-burst-form='still'] *`: `animation: none; transition: none`.
- `.bonus`: `display: grid; grid-template-columns: auto 1fr; gap: 0.75rem; align-items: center`. `.bonusArt`: `position: relative; inline-size: 3rem; block-size: 3rem; overflow: hidden; pointer-events: none` (fixed size from the first render, so the animation shifts nothing). Pieces animate only while `data-bonus-stage='animating'`.
- `@media (prefers-reduced-motion: reduce) { .burst *, .bonus * { animation: none !important; transition: none !important; } .piece { display: none; } }` (Requirement 3.5).

Only `transform` and `opacity` appear in any keyframe (Requirement 2.8).

### Sound_Toggle (`src/ui/workout/SoundToggle.tsx`)

```tsx
export interface SoundToggleProps {
  readonly on: boolean;
  readonly onChange: (on: boolean) => void;
}
export function SoundToggle({ on, onChange }: SoundToggleProps): JSX.Element;
// <button type="button" className={styles.soundToggle} aria-pressed={on} onClick={() => onChange(!on)}>
//   <span>{t('workout.sound.name')}</span>
//   <span aria-hidden="true" className={styles.soundState}>{t(on ? 'workout.sound.on' : 'workout.sound.off')}</span>
// </button>
```

A native button handles pointer, touch, Enter and Space with one `click` each (Requirement 9.4). The accessible name is "Sound effects" in both states; the state word is visible and `aria-pressed` carries it for assistive technology. Styles: `min-block-size: 3rem; min-inline-size: 3rem`, `flex-wrap: wrap` so the label wraps at 200% text size, token colours, no transition. Clicking it keeps focus (React keeps the same button element; nothing moves focus), plays nothing and dispatches no `runReducer` action.

### Workout_Screen changes (`src/ui/workout/WorkoutScreen.tsx`)

New prop:

```ts
export interface WorkoutSound {
  readonly on: boolean;
  /** False when the Progress_Store works in memory only. */
  readonly persistent: boolean;
  readonly onChange: (on: boolean) => void;
}
// WorkoutScreenProps gains: readonly sound?: WorkoutSound;
```

Render order:

```tsx
<header className={styles.header}>            {/* grid: 1fr auto; wraps under large text */}
  <h1 className={styles.title}>{routineName(routine)}</h1>
  {sound ? <SoundToggle on={sound.on} onChange={sound.onChange} /> : null}
</header>
{sound && !sound.persistent ? <p className={styles.unavailable}>{t('progress.unavailable')}</p> : null}
<div role="status" className={styles.visuallyHidden}>{candyAnnouncement(note, key, announcement)}</div>
{viewer}
<div className={styles.panelArea}>             {/* display: flow-root; position: relative */}
  {panel}
  <BurstLayer burst={burst} />
</div>
{dialog}
```

- `const player = useSoundPlayer(sound?.on ?? false)`; `const { burst, note } = useCelebration(view, key, player)`; `const bonusMoment = useBonusMoment(view, player, sound?.on ?? false)`; `SummaryPanel` receives `bonusMoment`.
- The header is the same element in every panel, so the Sound_Toggle keeps its position and focus across panel changes (Requirement 9.1). While a Confirm_Dialog is open, `showModal()` makes the header inert with the rest of the page (Requirement 9.10).
- The existing focus-to-heading effect, the dialog logic, the Viewer and `useWorkoutRun` are unchanged.

### Summary_Panel changes

`SummaryPanelProps` gains `readonly bonusMoment?: BonusMomentView | null`. The `summary.bonus` paragraph becomes `{bonusOf(view) !== null ? <BonusMoment bonus={…} stage={bonusMoment?.stage ?? 'still'} /> : <p>{format('summary.noBonus', { bonus })}</p>}`. The text of the Bonus_Moment is in the DOM from the first summary render (Requirement 5.6). Candy earned, the balance line and the recording are untouched (Requirement 5.11).

### Progress_Store (Schema_Version 4)

`types.ts`:

```ts
export const schemaVersion = 4;

export interface SettingsData {
  readonly soundOn: boolean;
}

export interface ProgressData {
  readonly schemaVersion: 4;
  /* candy, welcomeGiftGranted, history, checkpoint, unlocks, coach: unchanged */
  readonly settings: SettingsData;
}

export interface ProgressSnapshot {
  /* existing members, plus: */
  readonly soundOn: boolean;
}

export type SoundSettingChange =
  | { readonly changed: true; readonly soundOn: boolean }
  | { readonly changed: false; readonly reason: 'unchanged' | 'invalid' };

export interface ProgressStore {
  /* existing members, plus: */
  /** Stores the Sound_Setting. Never throws; a non-boolean is 'invalid'. */
  setSoundOn(on: boolean): SoundSettingChange;
}
```

`rules.ts`:

```ts
export const defaultSettings: SettingsData = { soundOn: false };
/** New data with the Sound_Setting, or 'unchanged', or 'invalid' for a non-boolean. */
export function withSoundOn(data: ProgressData, on: unknown): ProgressData | 'unchanged' | 'invalid';
```

- `emptyProgress` gains `settings: defaultSettings`. `carry`, `unlock`, `equipColor`, `setAccessoryEquipped` and `setCoachName` all spread `...data`, so `settings` is carried; `carry` copies it (`{ ...data.settings }`) so a new object never shares it with its input.
- `snapshotOf` adds `soundOn: data.settings.soundOn`.

`codec.ts` version table (the header comment becomes this table):

| Stored version | Outcome |
|---|---|
| not an integer, or `< 1` | none |
| `> 4` | newer (decided before any shape check) |
| `1` | core → (`checkpoint: null`, `unlocks: []`, default Coach) → v4 with `settings: { soundOn: false }` |
| `2` | core + checkpoint rule → v4 with no Unlocks, default Coach, sound off |
| `3` | core + checkpoint rule + `unlocks` rule + `coach` rule (missing → none; members repaired) → v4 with sound off |
| `4` | the version 3 rules + `settings`: missing → none; present but not a plain object, or `soundOn` missing or not a boolean → `{ soundOn: false }` with every other member kept |

```ts
function parseSettings(value: unknown): SettingsData;
// plain object with boolean soundOn -> { soundOn }; anything else -> { soundOn: false }
```

The version 3 branch and the version 4 branch share one `parseV3Members(object, core)` helper so the version 3 rules are written once (Requirement 7.10). `serialiseProgress` is unchanged (`JSON.stringify`), and the key order of `ProgressData` puts `settings` last.

`store.ts`:

```ts
setSoundOn(on: boolean): SoundSettingChange {
  const next = withSoundOn(load(), on);       // load() re-reads storage first (Requirement 8.7)
  if (next === 'unchanged' || next === 'invalid') {
    if (refresh()) notify();                   // publishes only if another tab changed the view
    return { changed: false, reason: next };
  }
  commit(next);                                // one setItem, or none in memory-only mode; throw -> memory only
  return { changed: true, soundOn: next.settings.soundOn };
}
```

`sameView` also compares `snapshot.soundOn === data.settings.soundOn`, so an `unchanged` call returns the same snapshot object (Requirement 8.5) and a change in another tab is picked up. The memory-only paths (throwing adapter, newer version) work as for the other operations (Requirement 8.8, 8.9).

`index.ts` exports `SettingsData` and `SoundSettingChange`.

### Recording_Bridge and `useProgress`

`useProgress()` gains `setSoundOn: (on: boolean) => SoundSettingChange`, delegating to the page store. `RecordedWorkoutScreen` builds, from its snapshot, `sound = { on: snapshot?.soundOn ?? false, persistent: snapshot?.persistent ?? true, onChange: (on) => { setSoundOn(on); } }` (memoised on the two values) and passes it to both `WorkoutScreen` renders. The Workout_Screen renders only after the gate has read the snapshot, so the Sound_Toggle shows the stored Sound_Setting from its first render (Requirement 9.6) and the server HTML holds no toggle state, burst or Bonus_Moment (Requirement 3.6, 13.2).

The Read_Only_Bridge files, the Browsing_Screens and the Home_Screen do not use `setSoundOn`; the Read_Only_Bridge scan adds it to `writeOperationNames` (Requirement 14.8).

### Strings_Module additions and changes

English first draft; wording may change as long as the string tests pass.

| Identifier | English text | Placeholders |
|---|---|---|
| `workout.burst.candy` | `+{candy}` | `candy` |
| `workout.announce.candy` | `{candy} Candy earned. {next}` | `candy`, `next` |
| `workout.announce.candyBonus` | `{candy} Candy earned. Every Set confirmed, Cool-down included: {bonus} Candy bonus earned. {next}` | `candy`, `bonus`, `next` |
| `summary.bonusMoment` | `You confirmed every Set, Cool-down included, and earned the {bonus} Candy bonus.` | `bonus` |
| `workout.sound.name` | Sound effects | |
| `workout.sound.on` | on | |
| `workout.sound.off` | off | |

Removed: `summary.bonus`. The new templates join `tests/unit/strings-format.test.ts`; the `summary.bonus` row leaves it. `{candy}` is filled from `candyPerSet` (through the Burst_Event) and `{bonus}` from `completionBonus` (through the Bonus_Rule), so no digit is written in any of these strings. None of them uses an Avoid word, a form claim, "saved", "kept", "stored" or "balance" (the `workout.` and `summary.` prefix rule of `strings.test.ts`).

Glossary gap to flag: CONTEXT.md has no entry for "jack-o'-lantern" or "sound effect". This design uses the requirements' terms and does not coin synonyms.

## Data Models

The persisted value under `spooky-coach:progress`, Schema_Version 4:

```json
{
  "schemaVersion": 4,
  "candy": 7,
  "welcomeGiftGranted": true,
  "history": [
    { "id": "graveyard-shift:1795000000000", "routineId": "graveyard-shift", "finishedAt": 1795000000000, "outcome": "completed", "candyEarned": 22 }
  ],
  "checkpoint": null,
  "unlocks": [
    { "id": "witch-hat", "kind": "accessory", "candySpent": 15 },
    { "id": "ember", "kind": "color", "candySpent": 5 },
    { "id": "glowing-eyes", "kind": "accessory", "candySpent": 10 }
  ],
  "coach": { "name": null, "color": "ember", "accessories": ["witch-hat"] },
  "settings": { "soundOn": true }
}
```

- `settings` holds exactly `soundOn`. Missing in version 4 text means no data; damaged means `{ "soundOn": false }`.
- Versions 1, 2 and 3 are read as version 4 in memory with `soundOn: false` and stay on disk unchanged until the first change (Requirement 7.5).
- The Candy invariant of the `the-crypt` spec is unchanged: `candy` (7) = 15 (gift) + 22 (earned) − 30 (spent).

Runtime state, none persisted:

| State | Owner | Lifetime |
|---|---|---|
| `CelebrationState` (`lastView`, `burst`, `note`, `nextId`) | `useCelebration` in the Workout_Screen | One Workout_Screen mount |
| `BonusStage` | `useBonusMoment` | One Summary_Panel |
| Sound_Player clips, pending timers, enabled and hidden flags | `useSoundPlayer` | One Workout_Screen mount; released on unmount |
| Reduced_Motion_Preference | `useReducedMotion` (browser media query) | Live |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

PBT applies to the Burst_Rule and the Bonus_Rule (pure functions over long, generated command scripts), to the separation of the celebration and sound layers from the Workout (a metamorphic comparison of whole runs), and to the codec and the Progress_Store's `setSoundOn` (stored texts and operation sequences over an in-memory adapter). PBT does not apply to the Candy_Burst rendering, the Burst_Layer geometry, the Sound_Toggle, the browser Audio_Backend, the Sound_Clip files and the strings; those are example tests, repository checks, Playwright checks and eye checks.

Consolidated during prework reflection, so that exactly the six properties of Requirement 14 criterion 3 remain: the burst clauses (1.1, 1.3, 1.4, the purity part of 1.5, and the first-view case of 1.2) are one property over whole command scripts with 1.6; the bonus clauses (5.1, 5.4, 5.8) are one; every "never changes the Workout" clause (2.11, 5.11, 6.5, 6.6, 6.8) is one metamorphic property; the migration clauses (7.2, 7.3, 7.5, 7.12) are one; the round-trip clauses (7.1, 7.4, 7.13) are one; and every `setSoundOn` sequence clause (8.2 to 8.6, 8.10, 8.11, 8.12) is one. The crafted-view cases of 1.7, the damaged `settings` values of 7.9 and the memory-only paths of 7.7, 8.8 and 8.9 stay example tests.

Generators: a Routine from `fc.constantFrom(...routines)` (every shipped Routine in the Catalog); a start clock 0 to 1,000,000; a Screen_Script of up to 200 steps, each a kind drawn from confirm (with actual reps 0 to 200), skip Set, skip Rest, pause, Auto_Pause, resume, quit and tick, with a wait of 0 to 700,000 ms (extending `commandScriptArbitrary` of `tests/unit/support/workout.ts`); a Screen_Driver that turns each step into one `runReducer` action with its clock value and records `workoutView` after each step; for the store, valid Schema_Version 1, 2, 3 and 4 Progress_Data from `tests/unit/support/progress.ts` extended with `settings`, and operation sequences of up to 50 steps mixing `setSoundOn(fc.boolean())`, `setSoundOn(fc.anything())`, the other change operations of the `the-crypt` spec and `reload`.

### Property 1: One burst per confirmed Set

*For any* Routine in the Catalog and *for any* Screen_Script of up to 200 steps, feeding each consecutive pair of Workout_Views (the first paired with no previous view) to `burstOf` gives exactly as many Burst_Events as the Confirmed_Count of the final Workout_View; each Burst_Event carries `candyPerSet` and the 1-based position of a Set_Slot whose Set_Result became `confirmed` in that step; no two Burst_Events share a position; the sum of their Candy equals the final `candyEarned` minus `completionBonus` when `bonusIncluded` is true and the final `candyEarned` otherwise; and `burstOf` leaves both (deep-frozen) input views unchanged.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6**

### Property 2: The bonus shows exactly for a completed Workout

*For any* Routine in the Catalog and *for any* Screen_Script that reaches the `summary` phase (scripts that end before the summary are completed by confirming or skipping the remaining Sets), `bonusOf` of the Summary_View returns `completionBonus` exactly when the Workout outcome is `completed`, and returns null when it is `partial` or `abandoned`.

**Validates: Requirements 5.1, 5.4, 5.8**

### Property 3: Celebrations and sound never change the Workout

*For any* Routine in the Catalog and *for any* Screen_Script with its clock values, running the Screen_Driver in each of the four combinations of Candy_Bursts fed or not fed (every view also goes through `celebrationReducer`, including `expire` and `end` actions interleaved at random) and Sound_Setting on or off (a Sound_Player over a recording fake Audio_Backend whose plays succeed or reject at random receives every `play` and `playAfter` the hooks would send) gives the same sequence of Workout_Views, the same final Candy earned, the same Workout outcome and the same Active_Time.

**Validates: Requirements 2.11, 5.11, 6.5, 6.6, 6.8**

### Property 4: Older progress migrates with sound off

*For any* valid Schema_Version 1, 2 or 3 Progress_Data, parsing its serialised text gives Schema_Version 4 data whose `candy`, `welcomeGiftGranted`, `history` (same order), `checkpoint`, `unlocks` and `coach` equal what the version 3 rules give for that text (version 1: `checkpoint` null; versions 1 and 2: no Unlocks and the default Coach_Customisation) and whose `settings` equals `{ soundOn: false }`; and a Progress_Store created over that text reports `soundOn` false and makes no `setItem` call.

**Validates: Requirements 7.2, 7.3, 7.5, 7.12**

### Property 5: Version 4 progress round-trips

*For any* valid Schema_Version 4 Progress_Data, with `soundOn` true or false, parsing the text that `serialiseProgress` produced gives data deep-equal to the original; the text carries `schemaVersion` 4 and a `settings` object whose only key is `soundOn`; and a Progress_Store created over that text reports `soundOn` equal to the stored value.

**Validates: Requirements 7.1, 7.4, 7.13**

### Property 6: The Sound_Setting follows the last accepted setSoundOn

*For any* starting Progress_Data and *for any* sequence of up to 50 operations mixing `setSoundOn` with boolean and non-boolean arguments, the other change operations and reloads (a new Progress_Store over the same spy adapter), after every step: the Candy invariant of the `the-crypt` spec holds; `soundOn` equals the argument of the last accepted `setSoundOn`, or false when there was none; an accepted change made exactly one `setItem` call, called each listener once and left Candy, history, Stored_Checkpoint, Unlocks and Coach_Customisation equal to their values before; an `unchanged` or `invalid` call made no `setItem` call, called no listener and returned the same snapshot object; no call threw; and a new Progress_Store over the same adapter reports a Progress_Snapshot equal in value to the current one.

**Validates: Requirements 8.2, 8.3, 8.4, 8.5, 8.6, 8.10, 8.11, 8.12**

## Error Handling

| Situation | Behaviour |
|---|---|
| Two Sets confirmed between two views (cannot happen with one dispatch per input; a defensive case) | `burstOf` returns null; no burst, no Candy_Note; the Workout is unaffected |
| Views with different numbers of Set_Slots | `burstOf` returns null |
| A burst timer fires after a newer burst started | `expire` with the old id is ignored |
| A burst is showing when the panel changes, the user pauses, an Auto_Pause happens or the page is hidden | The burst ends at once and never comes back; the Workout_View is exactly what the command made it |
| The Reduced_Motion_Preference changes while a burst shows | The showing burst keeps its form; the next one uses the new value |
| `matchMedia` is missing | `useReducedMotion` reports false; the CSS media query still turns animation off when the browser reports reduced motion |
| Sound turned on while a burst or Bonus_Moment is already showing | Nothing plays for that moment; the next moment plays |
| A Sound_Clip 404s, fails to decode or `play()` rejects (autoplay block, `NotAllowedError`) | The play is dropped silently; the next play is tried; no error text; the Sound_Toggle keeps the stored choice |
| `new Audio()` or `play()` throws synchronously | Caught in the backend and in the player; same as a failed play |
| The page is hidden while a clip plays or a Candy_Pop_Sound waits | The clip stops; the pending play is cancelled; nothing replays on return |
| The Workout_Screen unmounts (navigation) | Every clip stops, pending plays are cancelled, every audio object is released |
| Stored version 4 text without `settings` | No data, as for a missing `coach` |
| Stored `settings` that is not a plain object, or `soundOn` missing or not a boolean | Sound off; every other member kept |
| Stored version greater than 4 | Memory only; nothing written; Persistent_Flag false; sound off until toggled for the visit |
| Storage throws on read or on the `setItem` of `setSoundOn` | Memory only for the rest of the page; the toggle still works for the page; `progress.unavailable` shows on the Workout_Screen; sound off after a reload |
| `setSoundOn` called with a non-boolean (a bug in a caller) | `{ changed: false, reason: 'invalid' }`; nothing changes; never throws |
| A Sound_Clip or the Sound_Sources file is missing, or an entry is incomplete | The Unit_Suite fails with the file or entry and the check named |

## Testing Strategy

**Dual approach.** Six property tests, example tests for the rest of the pure logic, repository checks for the sound files, Playwright for rendering, layout and the browser audio path, and eye and ear checks on real devices. The agent never runs the dev server.

**Property tests** use `fast-check` (already a devDependency) with `numRuns: 200`, one `fc.assert` per property, and the tag comment `// Feature: candy-burst-and-sound, Property N: <property name>` with N from 1 to 6 as listed above, followed by `// **Validates: Requirements …**`. No property reads real time: the Screen_Driver passes clock values to `runReducer`, and the Sound_Player in Property 3 runs under `vi.useFakeTimers()`. Store properties use the in-memory, spy and throwing adapters of `tests/unit/support/progress.ts`.

| File | Covers |
|---|---|
| `tests/unit/support/celebration.ts` (new) | `screenScriptArbitrary` (up to 200 steps), `driveScreen(routine, startAt, script, { celebrate, soundOn })` over `runReducer` and `workoutView`, a recording fake Audio_Backend (`loads`, `plays`, `stops`, `releases`, optional failing plays) |
| `tests/unit/burst-rule.test.ts` (new) | Property 1; examples: "a confirmed Set bursts once with +1"; "a skipped Set bursts nothing"; "a restored Workout bursts nothing for earlier Sets" (restore from a checkpoint with confirmed Sets; first view gives null); "a Stretch of the Cool-down bursts like any Set"; "a confirm with a Rest of 0 bursts once"; "the final confirm bursts at the summary"; "a lower count, a jump of two or a different Set count bursts nothing" |
| `tests/unit/bonus-rule.test.ts` (new) | Property 2; examples: "the Bonus_Moment shows only when every Set including the Cool-down was confirmed" (Graveyard Shift with every Set confirmed gives 5; one skipped Cool-down Stretch gives null; a quit gives null) |
| `tests/unit/celebration.test.ts` (new) | Property 3; examples: "a burst ends when the panel changes"; "a pause ends a burst and resume does not bring it back"; "page hidden ends a burst"; "a stale expiry never ends a newer burst"; "a new burst replaces the showing one"; "the burst form is fixed when it starts"; "the Candy gained is announced once with the next panel"; "a pause and resume during the Rest does not repeat the Candy gained"; "a partial summary announces the Candy gained without a bonus"; "a completed summary announces the Candy gained and the bonus"; "an expiry keeps the live region text"; Bonus stages: `waiting → animating → still`, `hidden` gives `still`, reduced motion starts `still`; "bursts and sound never change Workout time" (one concrete Graveyard Shift run) |
| `tests/unit/sound-player.test.ts` (new) | Recording fake backend and fake timers: "no Sound_Clip is loaded or played while the Sound_Setting is off"; "turning sound on loads each clip once"; "turning sound off and on again loads nothing more"; "a burst with sound on plays the Set_Confirmed_Sound from the start"; "the Candy_Pop_Sound waits 600 ms"; "leaving, hiding or turning sound off cancels a waiting Candy_Pop_Sound"; "turning sound off stops a playing clip"; "a failed play is dropped and the next one is tried"; "a clip asked to play while playing restarts"; "hidden pages play nothing and nothing replays"; "dispose stops, cancels and releases everything"; "only the two clips can play" |
| `tests/unit/progress-codec.test.ts` (changed) | Properties 4 and 5 (replace the version 3 migration and round-trip properties, keeping their rules); examples: version 4 without `settings` is no data; damaged `settings` values (`null`, `[]`, `1`, `'on'`, `{}`, `{ soundOn: 'true' }`, `{ soundOn: null }`) give sound off and keep every other member; a version 4 text breaking each version 3 member rule gives the version 3 outcome; versions 5 and above are newer; the stored text carries version 4 |
| `tests/unit/progress-sound.test.ts` (new) | Property 6; examples named after the rules: "the Sound_Setting is off for a brand-new user"; "the Sound_Setting persists across a new store over the same storage"; "version 1, 2 and 3 data each migrate to version 4 with sound off and every other member kept"; "a damaged settings member is repaired to sound off and Candy, history, checkpoint, Unlocks and Coach are kept"; "an unchanged setSoundOn writes nothing and keeps the snapshot"; "a non-boolean setSoundOn is invalid and changes nothing"; "setSoundOn sees a change made by another store"; "setSoundOn works in memory when storage throws"; "setSoundOn in a newer-version store writes nothing" |
| `tests/unit/progress-store.test.ts`, `progress-rules.test.ts`, `progress-modes.test.ts`, `progress-crypt.test.ts`, `support/progress.ts` (changed) | Version 4 as current, version 5 and above as newer, data arbitraries with `settings`; every other assertion unchanged |
| `tests/unit/progress-boundaries.test.ts` (changed) | `setSoundOn` joins `writeOperationNames`; a new fixture that calls `setSoundOn` in a Read_Only_Bridge file must be flagged |
| `tests/unit/celebration-boundaries.test.ts` (new) | `src/ui/sound/` and `src/ui/motion/` import nothing from `@/workout-engine`, `@/progress-store` or `@/viewer`; `burst-rule.ts` imports from the engine only types and `candyPerSet`, `bonus-rule.ts` only types and `completionBonus`; `celebration.ts`, `useCelebration.ts`, `useBonusMoment.ts`, `CandyBurst.tsx`, `BonusMoment.tsx`, `SoundToggle.tsx` and `src/ui/sound/` name no `performance`, no `dispatch` and no engine command; the served paths appear only in `src/ui/sound/clips.ts`; `run.ts` keeps exactly the ten `RunAction` types (a compile-time list); keyframes in `Celebration.module.css` use only `transform` and `opacity`; the file has a `prefers-reduced-motion: reduce` block; fixtures flagged and passed |
| `tests/unit/sound-assets.test.ts` (new) | Requirement 11: exactly the two Sound_Clips under `public/` and `src/` among tracked and untracked-unignored files (extensions compared case-insensitively); the Sound_Sources table parsed into entries, each with every field, `https://` URL, licence exactly `CC0-1.0`, duration a decimal in (0, 2.0], `none` or a change; one entry per clip and no file twice; each clip starts with `ID3` or an MP3 frame sync and is 1 to 51,200 bytes; the CC0 and no-music statements; `readme.md` links `assets/sounds/README.md`. Each failure message names the file or entry and the check |
| `tests/unit/strings.test.ts`, `strings-format.test.ts` (changed) | New ids are non-blank and pass the Avoid-word, form-claim, saved-claim and blame checks; `summary.bonus` is gone; the new templates and placeholders listed; no digit in `workout.burst.candy`, `workout.announce.candy`, `workout.announce.candyBonus` or `summary.bonusMoment` |
| `tests/unit/repository-rules.test.ts` | Unchanged; the steering tree check covers the new tree entries |

**Playwright** (new `tests/e2e/candy-burst-and-sound.spec.ts`, phone and laptop projects, production build, software WebGL, the clock helpers already used by `workout.spec.ts`):

- Burst: start Graveyard Shift, confirm the first Set; the `[data-candy-burst]` element shows `+1` with `data-burst-form="animated"` (`reducedMotion: 'no-preference'`) and is gone within 2,000 ms; the Workout_Live_Region text equals `format('workout.announce.candy', …)` of the Rest announcement. Skip a Set through the dialog: no `[data-candy-burst]` appears within 2,000 ms.
- Geometry: right after a confirm, the Burst_Layer's bounding box intersects no `button`, `input`, `a` or `[role="timer"]` box; the boxes of the panel's elements are equal (to the pixel) with the burst showing and after it ends; `elementFromPoint` at the layer's centre returns a panel element, not the layer (no pointer input). Checked on the Set, Rest and Summary panels at both viewports, and at 200% text size on the phone.
- Reduced motion (`reducedMotion: 'reduce'`): a confirm shows `data-burst-form="still"`, no Candy piece, and `element.getAnimations({ subtree: true })` is empty.
- Bonus: a `completed` Workout shows `[data-bonus-moment]` with the `summary.bonusMoment` text and the live region gives the Candy gained, the bonus and the summary text; a `partial` Workout (one skipped Set) shows no Bonus_Moment and the `summary.noBonus` text. The Summary_Panel links stay visible and clickable during the Bonus_Moment.
- Sound: the Sound_Toggle starts with `aria-pressed="false"` and the visible word "off"; no request to `/assets/sounds/` is made during a whole Workout while off. Turn it on, reload: `aria-pressed="true"` from the first render after the gate. With `HTMLMediaElement.prototype.play` stubbed in an init script (recording `this.currentSrc || this.src` and `performance.now()`), one confirmed Set records exactly one play of `/assets/sounds/set_confirmed.mp3`; the final confirm of a completed Workout records exactly one play of `/assets/sounds/candy_pop.mp3` no sooner than 600 ms after a `MutationObserver` saw the summary heading. Activating the toggle keeps focus on it, records no play and leaves the timer text and the live region unchanged. With a Confirm_Dialog open, the toggle is inert.
- Footprint: after a Workout with sound on, `localStorage` holds only the Storage_Key, `sessionStorage`, IndexedDB and cookies are empty, and every request to the origin is GET or HEAD; the audio requests go to the origin only. Browsing every Exercise and Stretch page makes no request under `/assets/sounds/`. No console message matches `/hydrat/i` on the Workout route with no storage, sound off, sound on and a Stored_Checkpoint.
- Persistent_Flag false (`localStorage.setItem` made to throw in an init script): the toggle turns on for the page, `progress.unavailable` shows, and after a reload the toggle is off.

**Earlier specs changed** (Requirement 14.6): `tests/e2e/workout.spec.ts` (the Bonus_Moment instead of the `summary.bonus` line; live region texts after a confirm carry the Candy gained); `tests/e2e/workout-controls.spec.ts` (Bonus_Moment count 0 instead of the `summary.bonus` count; the summary announcement after a final confirm carries the Candy gained); `tests/e2e/candy-and-history.spec.ts`, `resume-after-refresh.spec.ts`, `the-crypt.spec.ts` and `support/progress.ts` (version 4 after the first change; full version 4 seeds; the newer seed is `schemaVersion + 1`, now 5). `tests/e2e/viewing-earns-nothing.spec.ts` runs unchanged. Any other failing earlier test is fixed in app code (Requirement 14.7).

**Builder tasks (not app code):** choose two CC0 clips (for example from Kenney's CC0 audio packs), each at most 2.0 s and 50 KB as MP3; save them as `public/assets/sounds/set_confirmed.mp3` and `public/assets/sounds/candy_pop.mp3`; fill one Sound_Sources entry each in `assets/sounds/README.md`. The agent writes the README's fixed statements and table header; the Builder fills the rows. `tests/unit/sound-assets.test.ts` fails until this is done.

**Eye and ear checks on real devices:** on a real phone, the burst reads well on the Set, Rest and Summary panels and never covers a control; the reduced-motion "+1" with the phone's reduced-motion setting on; both clips at a comfortable volume next to the user's own music; the delayed Candy_Pop_Sound on iOS Safari (a dropped play there is accepted, but should be noted in the ticket); the Sound_Toggle at large text size.
