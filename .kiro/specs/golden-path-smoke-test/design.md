# Design Document: Golden-Path Smoke Test

## Overview

This design covers ticket `14-golden-path-smoke-test`. It adds no app behaviour and changes nothing under `src/`. It adds:

1. **The Smoke_Test** `tests/e2e/golden-path.spec.ts`: one `test(...)` that walks the Golden_Path as one new visitor in one browser context, grouped into six named `test.step` blocks (Requirements 2 to 7). Playwright runs it once in the `phone` project and once in the `laptop` project.
2. **Two new Shared_Helper modules and three small helper additions** in `tests/e2e/support/`: `navigation.ts` (links on the Home_Screen, the Routine_List_Screen and the Routine_Detail_Screen), `page-guard.ts` (records uncaught page errors and off-origin requests), `readCandyBalance` in `progress.ts` and `summaryPanel` in `workout.ts`.
3. **The Smoke_Script** `"test:smoke": "playwright test tests/e2e/golden-path.spec.ts"` in `package.json`.
4. **The CI_Workflow** `.github/workflows/ci.yml`: one job on the `ubuntu-24.04` image, on every push to every branch, that turns off Next.js build telemetry, runs the Type_Check, the Unit_Suite and the Smoke_Script, and keeps the Playwright traces for 7 days when the Smoke_Script fails. A workflow-level `concurrency` group cancels an older CI_Run of the same branch when a newer push arrives.
5. **ADR 0005** `docs/adr/0005-ci-on-github-actions.md`.
6. **Static guard tests** `tests/unit/golden-path-rules.test.ts` over the Smoke_Test file, the Smoke_Script, the CI_Workflow and ADR 0005, plus example tests of the page guard's pure judging function.
7. **Docs**: the structure and tech steering and one `readme.md` line.

**ADR check.** No conflict with ADR 0001: the Smoke_Test runs at the Phone_Viewport and the Laptop_Viewport. No conflict with ADR 0002: the CI_Workflow runs on a GitHub-hosted runner, serves nothing to visitors, reads no secret, defines no `env` entry and asks only for `contents: read`; every CI_Run also proves the Site sends no request to another origin along the Golden_Path. No conflict with ADR 0003: no asset changes, and the Smoke_Test does not judge the Coach's look. No conflict with ADR 0004: test and CI code is built through this spec. The CI provider is a new architectural decision, recorded as ADR 0005.

**Decisions the user accepted before this design** (proposed defaults in the requirements): GitHub Actions; CI runs the Type_Check, the Unit_Suite and the Smoke_Test in both projects on every push to every branch, and the whole E2E_Suite stays a Builder step; the Reduced_Motion_Preference is on; the 90 s per-test timeout of `playwright.config.ts` stays; this ticket may fix unrelated Linux-only breakage in tests or imports, but never the rule a test protects; the Crypt reload check and the off-origin request check stay.

**Decisions the user accepted at design review** ("yes to all three"; Requirements 10.11–10.13): keep the runner pinned to `ubuntu-24.04`; add a step `npx next telemetry disable` before the Type_Check, with no `env` entry (the no-`env` rule stays); add a workflow-level `concurrency` group `${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true`.

### Design decisions at a glance

| Decision | Choice | Main reason |
|---|---|---|
| Where the Smoke_Test lives | `tests/e2e/golden-path.spec.ts`, one `test(...)`, no `describe` | Requirement 1.1; `playwright.config.ts` already collects every `tests/e2e/**/*.spec.ts` in both projects (Requirement 1.2, 9.6) |
| How a failure names its step | Six `test.step` blocks, one per Requirement 2 to 7; each ends with the page-guard check | Requirement 9.1; a stray page error or request fails inside the step where it happened |
| Starting balance | Returned by the first `test.step` (`test.step` returns its body's value) and passed to later steps as a `const` | Requirement 2.3 with no `let` and no numeric placeholder (Requirement 8.3) |
| Expected amounts | Computed once at module level from `welcomeGiftCandy`, `candyPerSet`, `completionBonus`, `buildSetSlots(graveyardShift)` and `findOption('witch-hat').price` | Requirement 8.1, 8.3; a content change moves the numbers with no spec edit |
| "0 skipped Sets" | `const noSkippedPositions: readonly number[] = []`, passed to `completeWorkout` and read back as `.length` for `summary.setsSkipped` | The value 0 is tied to what the test did, not written as a literal (Requirement 8.3) |
| Page errors and off-origin requests | `guardPage(page, baseURL)` in `support/page-guard.ts` records both from before the first `goto`; `expect(guard.problems()).toEqual([])` at the end of every step | Requirements 9.2, 9.3; the module imports only Playwright types, so the Unit_Suite can test its pure judging function |
| Moving between screens | Clicks on the Site's own links: Home_Navigation → Routine_List_Screen link → `routine.detail.start` → Summary_Panel `common.backHome` → Home_Navigation | Requirement 1.7; `page.goto('/')` once, `page.reload()` once |
| New link locators | `support/navigation.ts`: `homeNavLink`, `routineListLink`, `routineStartLink`, `backHomeLink` | Requirement 8.5; `routines.spec.ts`, `navigation.spec.ts` and `no-backend.spec.ts` build the same locators inline today |
| Summary checks | Scoped to `summaryPanel(page)`, the `<section aria-labelledby="summary-heading">` region | The live region and the Summary_Panel can hold similar Candy texts; scoping keeps every check about the Summary_Panel |
| Reduced motion | `test.use({ reducedMotion: 'reduce' })` | Requirement 1.5; the Coach starts paused, which keeps software WebGL cheap on a CI runner |
| Smoke_Script | `playwright test tests/e2e/golden-path.spec.ts` | Requirement 10.7; the same command for the Builder and the CI_Run, both projects, no `--project` filter |
| CI runner image | `runs-on: ubuntu-24.04`, not `ubuntu-latest` | Requirement 10.11. `ubuntu-latest` moves to Ubuntu 26.04 in batches during Oct–Nov 2026 (see Research findings); `npx playwright install --with-deps` needs an OS that the pinned `@playwright/test` 1.65.0 knows. A fixed image keeps the first CI_Run on `main` predictable (Requirement 10.10) |
| Next.js build telemetry | A step `npx next telemetry disable` right after `npm ci`, before the Chromium install and the Type_Check | Requirement 10.12. The command stores the opt-out in the runner user's Next.js config, so the Build that the Smoke_Script's `webServer` starts later in the same job sends nothing. The `NEXT_TELEMETRY_DISABLED` variable would do the same but needs an `env` entry, which Requirement 10.3 forbids |
| Overlapping pushes | Workflow-level `concurrency: { group: ${{ github.workflow }}-${{ github.ref }}, cancel-in-progress: true }` | Requirement 10.13. A newer push to the same branch cancels the older CI_Run; different branches never cancel each other because `github.ref` differs |
| Action versions | `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7` | The newest released major tag of each at design time (Requirement 10.9) |
| Node.js version | `node-version: 24` with `cache: npm` | Major of `engines.node` (`24.x`) (Requirement 10.4); written out so the static rule can compare it with `package.json` |
| Trace upload | `if: failure() && steps.smoke.outcome == 'failure'`, path `test-results/`, `retention-days: 7` | Requirement 10.8; a failed Type_Check or Unit_Suite skips the Smoke_Script, and then nothing is uploaded |
| Static rules | `tests/unit/golden-path-rules.test.ts`, text and TypeScript-AST checks | The rules "one test", "one goto", "no seed", "no fixed wait", "no numeric literal", "no `env`", "no secret", "pinned majors" have no runtime interface |
| `docs/adr` rule | The existing "domain docs are committed" rule (`/^docs\/adr\/000[1-4]-.+\.md$/`, length 4) stays unchanged | ADR 0005 does not match the pattern, so the rule keeps passing (Requirement 11.5); the new static rules check ADR 0005 |

### Research findings

- **Action major tags.** `git ls-remote --tags --refs` on 2026-11 (design time) listed `v7` as the newest major tag of `actions/checkout` (v7.0.1), `actions/setup-node` (v7.1.0) and `actions/upload-artifact` (v7.0.2), with no `v8` tag. All three run on the `node24` action runtime.
- **`actions/setup-node@v7` inputs.** Its `action.yml` lists `node-version`, `cache` (values `npm`, `yarn`, `pnpm`), `cache-dependency-path` and `package-manager-cache`, and runs on `node24` ([setup-node action.yml](https://raw.githubusercontent.com/actions/setup-node/v7/action.yml)). Automatic caching turns on only when `package.json` names npm in `packageManager` or `devEngines.packageManager`; this `package.json` has neither, so `cache: npm` is written out. Content was rephrased for compliance with licensing restrictions.
- **Node 20 action runtime.** GitHub moved actions to the Node.js 24 runtime by default in June 2026 and removes Node.js 20 from runners in September 2026 ([an issue tracking the change](https://github.com/FlagBrew/local-gpss/issues/19)). The v7 majors avoid that warning. Content was rephrased for compliance with licensing restrictions.
- **`ubuntu-latest` moves to 26.04.** A public PR notes that `ubuntu-latest` moves to Ubuntu 26.04 in batches from 2026-10-19 to 2026-11-19 ([PR #105 in HicirTech/A-Better-Taiko-Hiroba](https://github.com/HicirTech/A-Better-Taiko-Hiroba/pull/105/changes)). Not verified against GitHub's own changelog. Pinning `ubuntu-24.04` removes the question. Content was rephrased for compliance with licensing restrictions.
- **Next.js telemetry opt-out.** The Next.js telemetry page says `next build` reports anonymous usage data (command, version, machine information including whether it ran in CI, build duration and page count) and that running `next telemetry disable` in the project root opts out; the `NEXT_TELEMETRY_DISABLED=1` environment variable is the other way ([Next.js telemetry](https://nextjs.org/telemetry)). This design uses the command, because the CI_Workflow defines no `env` entry. Content was rephrased for compliance with licensing restrictions.
- **Concurrency groups.** A workflow-level `concurrency` key with a `group` expression and `cancel-in-progress: true` lets at most one CI_Run per group run; a new run in the group cancels the running one. `github.workflow` is the workflow's `name` and `github.ref` is the pushed ref (`refs/heads/<branch>`), so the group is one per branch.
- **Platform packages in the lockfile.** `package-lock.json` already holds the Linux x64 entries that `npm ci` needs on the runner: `@next/swc-linux-x64-gnu` 16.4.5, `@rolldown/binding-linux-x64-gnu` 1.2.16, `lightningcss-linux-x64-gnu` 1.33.0 and `@img/sharp-linux-x64` 0.35.5.
- **Playwright behaviour used.** `test.step` returns the value of its body. `page.clock.install()` installs the Fast_Clock for the page and every later document in it, so the Crypt reload keeps it. `page.on('request')` reports only requests the page makes, not the browser's own background traffic. `page.on('pageerror')` reports uncaught exceptions in the page, not console messages. Every test starts in a new browser context with empty storage.
- **Repository facts read for this design.**
  - `completeWorkout(page, routine, skippedPositions = [])` waits for each Set's level-2 heading, moves the Fast_Clock by `target.seconds * 1000 + 1000` and waits for the confirm button to be enabled for a seconds target, clicks confirm, and after every Set but the last moves the Fast_Clock by `restSeconds * 1000 + 1000` once the Rest heading shows. It ends when the `summary.heading` heading is visible. It reads the Set_Slots only through `buildSetSlots`.
  - `startWorkout(page)` clicks the `workout.start` button. `openPreparing` calls `page.goto`, so the Smoke_Test does not use it.
  - `homeBalance(page)` matches `^Candy balance: \d+$` built from `home.candy.balance`. `readProgress(page)` parses the stored text under `storageKey`.
  - `cryptBalance(page)` is the `role="status"` line matching `crypt.balance`. `unlockButton(page, option)`, `equipToggle(page, option)` and `findOption(nameOrId)` take a `CryptOption` or a name or id. `unlockOption(page, optionName)` clicks Unlock and waits for the `crypt.announce.unlocked` text in `p[aria-live="polite"]`. An Unlock also equips the option.
  - `findRoutine(slug)` looks up by slug; the Smoke_Test looks Graveyard_Shift up by id with `routines.find`, as Requirement 8.1 asks.
  - The Routine_List_Screen link's accessible name begins with the Routine name and goes on with the length and counts, so the locator matches `^<name>`, as `routines.spec.ts` does.
  - The Summary_Panel is `<section aria-labelledby="summary-heading">`, so its role is `region` named by `summary.heading`. It shows `summary.outcome`, `summary.setsConfirmed`, `summary.setsSkipped`, `summary.candy`, the Bonus_Moment paragraph `summary.bonusMoment` and, once recorded, `summary.balance`.
  - The Preparing_Panel shows the Safety_Message and the `workout.start` button with no extra dialog, so nothing stands between the start link and `startWorkout`.
  - `home.candy.balance` and `crypt.balance` have the same English text ("Candy balance: {candy}"). Each check is scoped to its own screen, so this does not matter.
  - `candy-and-history.spec.ts` raises its timeout to 180 s for three Workouts in one test; the Smoke_Test has one Workout and keeps the 90 s default.

## Architecture

### Module view

```mermaid
flowchart TB
  subgraph Shipped["src/ (read only, unchanged)"]
    catalog["catalog<br/>routines, cryptContent"]
    engine["workout-engine<br/>buildSetSlots, candyPerSet, completionBonus"]
    store["progress-store<br/>welcomeGiftCandy, storageKey"]
    strings["ui/strings.ts<br/>locales.en, t, format"]
    labels["ui/routines/labels.ts, ui/sections.ts"]
  end
  subgraph Support["tests/e2e/support/ (Shared_Helpers)"]
    workout["workout.ts<br/>startWorkout, completeWorkout<br/>+ summaryPanel"]
    progress["progress.ts<br/>homeBalance, readProgress<br/>+ readCandyBalance"]
    crypt["crypt.ts<br/>cryptBalance, unlockButton, equipToggle,<br/>findOption, unlockOption"]
    nav["navigation.ts (new)<br/>homeNavLink, routineListLink,<br/>routineStartLink, backHomeLink"]
    guard["page-guard.ts (new)<br/>guardPage, foreignRequestUrl"]
  end
  spec["tests/e2e/golden-path.spec.ts<br/>Smoke_Test"]
  rules["tests/unit/golden-path-rules.test.ts<br/>static rules + guard examples"]
  ci[".github/workflows/ci.yml<br/>CI_Workflow"]
  script["package.json<br/>test:smoke"]
  spec --> workout & progress & crypt & nav & guard
  spec -. amounts .-> catalog & engine & store
  spec -. texts .-> strings & labels
  rules -. reads text .-> spec & ci & script
  rules --> guard
  ci --> script --> spec
```

Rules that hold unchanged: nothing under `src/` changes; no `data-` attribute, test hook or environment check is added to app code (Requirement 9.4); `playwright.config.ts` is unchanged and reads no environment variable; every existing spec keeps running in both projects.

### Files after this ticket

```
.github/
└── workflows/
    └── ci.yml                        # new: CI_Workflow
docs/adr/0005-ci-on-github-actions.md # new: ADR 0005
tests/
├── e2e/
│   ├── golden-path.spec.ts           # new: Smoke_Test
│   └── support/
│       ├── navigation.ts             # new: link locators
│       ├── page-guard.ts             # new: page errors and off-origin requests
│       ├── progress.ts               # changed: + readCandyBalance
│       └── workout.ts                # changed: + summaryPanel
└── unit/
    └── golden-path-rules.test.ts     # new: static rules and guard examples
package.json                          # changed: + "test:smoke"
readme.md                             # changed: one CI line
.kiro/steering/structure.md           # changed: history sentence and tree
.kiro/steering/tech.md                # changed: command and CI line
```

`package-lock.json` does not change: the Smoke_Script adds no dependency, and the lockfile's root entry records only dependencies, which the existing rule compares.

### The Golden_Path

```mermaid
sequenceDiagram
  participant T as Smoke_Test
  participant P as Page (Fast_Clock installed)
  participant S as localStorage
  T->>P: guardPage, clock.install, goto("/")
  rect rgba(128,128,128,0.1)
  Note over T,P: step 1 (Req 2): Welcome gift
  P->>S: Welcome gift granted
  T->>P: home.candy.welcome, home.candy.balance = welcomeGiftCandy
  T->>S: readProgress: candy, history [], unlocks [], soundOn false
  T->>T: startBalance = readCandyBalance(homeBalance)
  end
  rect rgba(128,128,128,0.1)
  Note over T,P: step 2 (Req 3): Routine screens
  T->>P: click Routines (Home_Navigation) → h1 Routines
  T->>P: click Graveyard Shift link → h1 Graveyard Shift
  T->>P: click routine.detail.start → Preparing_Panel, workout.start
  T->>P: startWorkout
  end
  rect rgba(128,128,128,0.1)
  Note over T,P: step 3 (Req 4): every Set
  T->>P: completeWorkout(routine, []) with clock.fastForward
  end
  rect rgba(128,128,128,0.1)
  Note over T,P: step 4 (Req 5): Summary_Panel
  T->>P: outcome completed, Bonus_Moment, Candy earned, Sets, balance
  end
  rect rgba(128,128,128,0.1)
  Note over T,P: step 5 (Req 6): Home_Screen
  T->>P: click common.backHome in the Summary_Panel
  T->>P: balance = startBalance + Full_Workout_Candy, > startBalance, no gift text
  end
  rect rgba(128,128,128,0.1)
  Note over T,P: step 6 (Req 7): Crypt
  T->>P: click Crypt (Home_Navigation) → crypt.balance
  T->>P: Unlock button enabled → unlockOption(witch-hat)
  T->>P: balance − Price, no Unlock button, Equip button
  T->>P: reload → same three checks
  end
```

Every step ends with `expect(guard.problems(), …).toEqual([])`.

### The CI_Run

```mermaid
flowchart LR
  push["push to any branch"] --> group{"concurrency group<br/>CI-refs/heads/&lt;branch&gt;"}
  group -- "older CI_Run of the same branch still running" --> cancel["older CI_Run cancelled"]
  group --> runner["ubuntu-24.04 runner"]
  runner --> co["Check out"] --> node["Node.js 24 + npm cache"] --> ci["npm ci"] --> tel["next telemetry disable"] --> pw["playwright install --with-deps chromium"]
  pw --> tc["Type_Check"] --> unit["Unit_Suite"] --> smoke["Smoke_Test<br/>(Build + server via webServer)"]
  smoke -- failure --> up["upload test-results/ (7 days)"]
  tc -- failure --> stop["CI_Run fails, later steps skipped"]
  unit -- failure --> stop
```

## Components and Interfaces

### The Smoke_Test (`tests/e2e/golden-path.spec.ts`)

The full shape of the file. The Builder may reword comments, but the structure, the imports and the absence of numeric literals are fixed.

```ts
/**
 * Smoke_Test: the Golden_Path as one new visitor in one browser context.
 *
 * Empty storage is Playwright's fresh context; nothing is seeded. The
 * Fast_Clock is installed before the only `page.goto`, so seconds targets and
 * Rests end through `page.clock.fastForward` inside `completeWorkout`. Every
 * amount comes from the code it protects and every text from the English
 * Locale. The page guard fails the step in which an uncaught page error or a
 * request to another origin happens (ADR 0002).
 */
import { expect, test } from '@playwright/test';

import { routines, type RoutineEntry } from '@/catalog';
import { welcomeGiftCandy } from '@/progress-store';
import { routineName } from '@/ui/routines/labels';
import { sectionName } from '@/ui/sections';
import { format, t } from '@/ui/strings';
import { buildSetSlots, candyPerSet, completionBonus } from '@/workout-engine';

import { cryptBalance, equipToggle, findOption, unlockButton, unlockOption } from './support/crypt';
import { backHomeLink, homeNavLink, routineListLink, routineStartLink } from './support/navigation';
import { guardPage } from './support/page-guard';
import { homeBalance, readCandyBalance, readProgress } from './support/progress';
import { completeWorkout, startWorkout, summaryPanel } from './support/workout';

const graveyardShiftId = 'graveyard-shift';

const graveyardShift: RoutineEntry = (() => {
  const found = routines.find((routine) => routine.id === graveyardShiftId);
  if (found === undefined) throw new Error(`The Catalog has no Routine "${graveyardShiftId}".`);
  return found;
})();

const slots = buildSetSlots(graveyardShift);
/** Every Set is confirmed: no position is skipped. */
const noSkippedPositions: readonly number[] = [];
/** Full_Workout_Candy: every Set confirmed, Cool-down included, plus the Completion_Bonus. */
const fullWorkoutCandy = slots.length * candyPerSet + completionBonus;
const witchHat = findOption('witch-hat');

const candy = (amount: number) => ({ candy: String(amount) });
const guardMessage = 'uncaught page errors and requests to another origin';

test.use({ reducedMotion: 'reduce' });

test('a new visitor receives the Welcome gift, completes Graveyard Shift with the bonus and Unlocks the witch hat', async ({
  page,
  baseURL,
}) => {
  const guard = guardPage(page, baseURL);
  await page.clock.install();
  await page.goto('/');

  const startBalance = await test.step('the home screen gives a new visitor the Welcome gift', async () => {
    await expect(page.getByText(format('home.candy.welcome', candy(welcomeGiftCandy)), { exact: true })).toBeVisible();
    await expect(homeBalance(page)).toHaveText(format('home.candy.balance', candy(welcomeGiftCandy)));
    expect(await readProgress(page)).toMatchObject({
      candy: welcomeGiftCandy,
      history: [],
      unlocks: [],
      settings: { soundOn: false },
    });
    const balance = await readCandyBalance(homeBalance(page));
    expect(guard.problems(), guardMessage).toEqual([]);
    return balance;
  });
  const afterWorkout = startBalance + fullWorkoutCandy;
  const afterUnlock = afterWorkout - witchHat.price;

  await test.step('the Routine screens lead to the Graveyard Shift Workout', async () => {
    await homeNavLink(page, 'routines').click();
    await expect(page.getByRole('heading', { level: 1, name: sectionName('routines'), exact: true })).toBeVisible();
    await routineListLink(page, graveyardShift).click();
    await expect(page.getByRole('heading', { level: 1, name: routineName(graveyardShift), exact: true })).toBeVisible();
    await routineStartLink(page).click();
    await expect(page.getByRole('button', { name: t('workout.start'), exact: true })).toBeVisible();
    await startWorkout(page);
    expect(guard.problems(), guardMessage).toEqual([]);
  });

  await test.step('every Set of Graveyard Shift is confirmed, Cool-down included', async () => {
    await completeWorkout(page, graveyardShift, noSkippedPositions);
    expect(guard.problems(), guardMessage).toEqual([]);
  });

  await test.step('the summary shows a completed Workout with the bonus', async () => {
    const summary = summaryPanel(page);
    const shows = (text: string) => expect(summary.getByText(text, { exact: true })).toBeVisible();
    await shows(format('summary.outcome', { outcome: t('summary.outcome.completed') }));
    await shows(format('summary.bonusMoment', { bonus: String(completionBonus) }));
    await shows(format('summary.candy', candy(fullWorkoutCandy)));
    await shows(format('summary.setsConfirmed', { count: String(slots.length) }));
    await shows(format('summary.setsSkipped', { count: String(noSkippedPositions.length) }));
    await shows(format('summary.balance', { balance: String(afterWorkout) }));
    expect(guard.problems(), guardMessage).toEqual([]);
  });

  await test.step('the home screen shows the raised Candy balance', async () => {
    await backHomeLink(summaryPanel(page)).click();
    await expect(page.getByRole('heading', { level: 1, name: t('app.name'), exact: true })).toBeVisible();
    await expect(homeBalance(page)).toHaveText(format('home.candy.balance', candy(afterWorkout)));
    expect(await readCandyBalance(homeBalance(page))).toBeGreaterThan(startBalance);
    await expect(page.getByText(format('home.candy.welcome', candy(welcomeGiftCandy)), { exact: true })).toHaveCount(0);
    expect(guard.problems(), guardMessage).toEqual([]);
  });

  await test.step('the witch hat is Unlocked in the Crypt and kept after a reload', async () => {
    await homeNavLink(page, 'crypt').click();
    await expect(cryptBalance(page)).toHaveText(format('crypt.balance', candy(afterWorkout)));
    await expect(unlockButton(page, witchHat)).toBeEnabled();
    await unlockOption(page, witchHat.id);

    const expectOwned = async () => {
      await expect(cryptBalance(page)).toHaveText(format('crypt.balance', candy(afterUnlock)));
      await expect(unlockButton(page, witchHat)).toHaveCount(0);
      await expect(equipToggle(page, witchHat)).toBeVisible();
    };
    await expectOwned();
    await page.reload();
    await expectOwned();
    expect(guard.problems(), guardMessage).toEqual([]);
  });
});
```

How the file meets the requirements:

| Requirement | How |
|---|---|
| 1.1, 1.2 | One `test(...)`, named after the rule in glossary terms; no `describe`, no project filter, no `skip` |
| 1.3 | No import of `seedProgress`, `seedCurrent`, `seedCheckpoint`, `seedVersion1`–`3`, `blockStorageWrites` or `progressText`; no `addInitScript`, no `storageState`. The guard and the Fast_Clock write no storage |
| 1.4 | `toMatchObject` on `readProgress`: `candy` equals `welcomeGiftCandy`; `history` and `unlocks` match `[]` exactly (arrays compare element by element, so length must be 0) |
| 1.5 | `test.use({ reducedMotion: 'reduce' })`; the Sound_Toggle is never pressed; `settings.soundOn` is read as `false` |
| 1.6 | `page.clock.install()` comes before `page.goto('/')` |
| 1.7 | `page.goto` once (`'/'`), `page.reload` once (Requirement 7.5); every other screen through a click |
| 2.1–2.3 | Step 1; the step returns the balance read from `homeBalance` |
| 3.1–3.4 | Step 2 |
| 4.1–4.6 | Step 3 through `completeWorkout`, which takes targets and Rests from `buildSetSlots` and waits only with `clock.fastForward` and `expect`; no `waitForTimeout`; no timeout override |
| 5.1–5.5 | Step 4, every text inside `summaryPanel(page)` |
| 6.1–6.4 | Step 5 |
| 7.1–7.5 | Step 6 |
| 8.1–8.3 | Module-level constants; `format`/`t` for every text; the file has no numeric literal at all |
| 8.4, 8.5 | Only Shared_Helpers; new locators live in `navigation.ts`, `progress.ts` and `workout.ts` |
| 9.1–9.3 | Six steps, each ending with the guard check |

The guard check also runs when an earlier `expect` in the same step fails first. In that case the earlier failure is the one reported, and the trace still holds the page error or request.

### Navigation helpers (`tests/e2e/support/navigation.ts`, new)

```ts
/**
 * Locators for the links a visitor uses to move between screens: the
 * Home_Navigation, the Routine_List_Screen, the Routine_Detail_Screen's start
 * link and the "back to the home screen" link. Names come from the English
 * Locale and the Catalog, never literals.
 */
import type { Locator, Page } from '@playwright/test';

import type { RoutineEntry } from '@/catalog';
import { routineName } from '@/ui/routines/labels';
import { sectionName, type SectionId } from '@/ui/sections';
import { t } from '@/ui/strings';

/** Escapes text for use inside a regular expression. */
function escapeRegExp(text: string): string;

/** The Navigation_Entry of a Section inside the Home_Screen's `home.nav.label` navigation. */
export function homeNavLink(page: Page, id: SectionId): Locator;
// page.getByRole('navigation', { name: t('home.nav.label'), exact: true })
//     .getByRole('link', { name: sectionName(id), exact: true })

/**
 * The Routine_List_Screen link of a Routine. Its accessible name starts with
 * the Routine name and goes on with the length and the counts.
 */
export function routineListLink(page: Page, routine: RoutineEntry): Locator;
// page.getByRole('link', { name: new RegExp(`^${escapeRegExp(routineName(routine))}`) })

/** The Routine_Detail_Screen's `routine.detail.start` link to the Workout_Screen. */
export function routineStartLink(page: Page): Locator;
// page.getByRole('link', { name: t('routine.detail.start'), exact: true })

/** The `common.backHome` link inside `scope` (a page or a panel). */
export function backHomeLink(scope: Page | Locator): Locator;
// scope.getByRole('link', { name: t('common.backHome'), exact: true })
```

`escapeRegExp` is copied locally, as in `progress.ts` and `crypt.ts`, so no new shared module is needed for one line. Existing specs keep their inline locators; this ticket does not refactor them.

### Page guard (`tests/e2e/support/page-guard.ts`, new)

```ts
/**
 * Records, from the moment it is created, every uncaught page error and every
 * network request to an origin other than the Site's own. Create it before the
 * first `page.goto`. It imports only Playwright types, so the Unit_Suite can
 * test `foreignRequestUrl` without a browser.
 */
import type { Page } from '@playwright/test';

/**
 * Whether `url` is a network request to an origin other than `siteOrigin`.
 * `data:` and `blob:` URLs are resolved inside the browser and send nothing,
 * so they are never foreign. A URL that does not parse counts as foreign.
 */
export function isForeignRequest(url: string, siteOrigin: string): boolean;

export interface PageGuard {
  /**
   * One line per problem since the guard started, oldest first:
   * `uncaught page error: <message>` or `request to another origin: <METHOD> <url>`.
   */
  problems(): readonly string[];
}

/** Starts recording on `page`. Throws when `baseURL` is undefined. */
export function guardPage(page: Page, baseURL: string | undefined): PageGuard;
```

Algorithm of `isForeignRequest`: parse `url` with `new URL`; on a parse error return `true`. Return `false` when the protocol is `data:` or `blob:`. Otherwise return `parsed.origin !== siteOrigin`.

`guardPage` computes `siteOrigin = new URL(baseURL).origin`, then adds `page.on('pageerror', (error) => …)` and `page.on('request', (request) => …)`. A request is recorded when `isForeignRequest(request.url(), siteOrigin)` holds, with `request.method()` and `request.url()` (Requirement 9.3). A page error is recorded with `error.message` (Requirement 9.2). `problems()` returns a copy.

The guard sees requests made by the page in every document of the tab, including the reload, because Playwright keeps `page` listeners across navigations.

### `readCandyBalance` (`tests/e2e/support/progress.ts`, added)

```ts
/**
 * Reads the whole-number Candy amount shown in a balance line such as
 * `homeBalance(page)` or `cryptBalance(page)`. Waits for the line to be
 * visible. Throws, naming the text, when the line holds no whole number.
 */
export async function readCandyBalance(line: Locator): Promise<number>;
```

It waits with `expect(line).toBeVisible()`, reads `textContent`, takes the first `\d+` match and returns `Number(match)`. `progress.ts` already imports `Locator` as a type; it gains `expect` from `@playwright/test`.

### `summaryPanel` (`tests/e2e/support/workout.ts`, added)

```ts
/** The Summary_Panel: the region named by its `summary.heading` heading. */
export function summaryPanel(page: Page): Locator;
// page.getByRole('region', { name: en['summary.heading'], exact: true })
```

The Smoke_Test reaches the Summary_Panel only for a completed Workout, whose heading is `summary.heading`. An abandoned Workout uses `summary.heading.ended`; this helper does not cover it, and its doc comment says so.

### Smoke_Script (`package.json`)

```json
"scripts": {
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "typecheck": "tsc --noEmit",
  "test": "vitest --run",
  "test:e2e": "playwright test",
  "test:smoke": "playwright test tests/e2e/golden-path.spec.ts"
}
```

Playwright treats the path argument as a filter over the collected spec files, so the same text works in PowerShell and on Linux. With no `--project` filter, the Smoke_Test runs in `phone` and `laptop` (Requirement 10.7). The existing `webServer` builds the Site and starts it on port 3100 for this run, as for the whole E2E_Suite. The existing rule "npm scripts build and serve the Site with Next.js defaults" checks only `dev`, `build` and `start`, so it keeps passing.

### CI_Workflow (`.github/workflows/ci.yml`, exact content)

```yaml
# CI_Workflow (ADR 0005). On every push to every branch, one Ubuntu job runs
# the Type_Check, the Unit_Suite and the golden-path Smoke_Test in the phone
# and laptop projects. The whole E2E_Suite stays a Builder step before main.
# No secret and no environment variable is used; the job only reads the
# Repository.
name: CI

on:
  push:
    branches:
      - '**'

permissions:
  contents: read

# A newer push to the same branch cancels the older CI_Run of that branch.
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  check:
    name: Type_Check, Unit_Suite and Smoke_Test
    runs-on: ubuntu-24.04
    timeout-minutes: 30
    steps:
      - name: Check out the Repository
        uses: actions/checkout@v7

      - name: Set up Node.js 24 with the npm cache
        uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm

      - name: Install dependencies from package-lock.json
        run: npm ci

      - name: Turn off Next.js build telemetry
        run: npx next telemetry disable

      - name: Install Chromium and its system libraries for Playwright
        run: npx playwright install --with-deps chromium

      - name: Type_Check
        run: npm run typecheck

      - name: Unit_Suite
        run: npm test

      - name: Smoke_Test in the phone and laptop projects
        id: smoke
        run: npm run test:smoke

      - name: Keep the Playwright traces of a failed Smoke_Test
        if: failure() && steps.smoke.outcome == 'failure'
        uses: actions/upload-artifact@v7
        with:
          name: smoke-test-traces
          path: test-results/
          retention-days: 7
```

Notes on the content:

- `branches: ['**']` matches every branch, including names with `/`, and leaves out tag pushes (Requirement 10.1).
- `permissions` at workflow level replaces every default token permission with `contents: read` only (Requirement 10.3). The file has no `env:` key and no `secrets.` expression. `actions/checkout` uses the default `github.token` with that read-only scope.
- `runs-on: ubuntu-24.04` names a fixed image, not a moving label (Requirement 10.11).
- `concurrency` sits at workflow level, between `permissions` and `jobs`. Its group is `CI-refs/heads/<branch>` for a branch push, so a newer push cancels only an older CI_Run of the same branch (Requirement 10.13). A cancelled CI_Run is neither a pass nor a failure; Requirement 10.10 therefore names the first CI_Run on `main` that is not cancelled.
- `npx next telemetry disable` runs the `next` binary from `node_modules`, so it comes after `npm ci`. It writes the opt-out to the runner user's Next.js config, and the Build that the Smoke_Script's `webServer` starts reads it (Requirement 10.12). It adds no `env` entry, so Requirement 10.3 holds.
- Steps run in order; a failed step fails the CI_Run and skips every later step that has no `if` (Requirement 10.6).
- `npx playwright install --with-deps chromium` uses the `playwright` binary of the installed `@playwright/test` 1.65.0, so the browser matches the pinned version (Requirement 10.5). The runner's passwordless `sudo` installs the system libraries.
- The upload runs only when the Smoke_Script step itself failed. `test-results/` is Playwright's default `outputDir`, where `trace: 'retain-on-failure'` keeps one trace folder per failed project run (Requirement 10.8). If the server failed to start, the folder may be missing; `upload-artifact` then logs a warning and the CI_Run is still marked failed by the Smoke_Test step.
- The only `${{ … }}` expressions in the file are `github.workflow`, `github.ref` (the concurrency group), `failure()` and `steps.smoke.outcome`. None reads a secret.
- The job's 30-minute limit covers `npm ci`, the telemetry step, the Chromium install, the Type_Check, the Unit_Suite and the Build plus server start inside the Smoke_Script (Requirement 10.2).
- No step name, job name or comment holds an Avoid word. The path `test-results/` holds the word "results", but it is a Playwright folder name, not a name, step name or comment (Requirement 8.6), and the static rule scans only names and comments.

### ADR 0005 (`docs/adr/0005-ci-on-github-actions.md`, exact content)

```markdown
# CI on GitHub Actions: type check, unit tests and the golden-path smoke test on every push

The Repository is public on GitHub under the MIT licence, the Site has no backend and uses no secrets or environment variables (ADR 0002), and Vercel's build from `main` proves only that the Site builds. Until now the type check, the unit tests and the Playwright tests ran only on the Builder's Windows machine. We run CI on GitHub Actions, which is free for public repositories and needs no secret: on every push to every branch, one job on the fixed Ubuntu 24.04 image with read-only access to the Repository turns off Next.js build telemetry and runs the type check, the unit tests and the golden-path smoke test (a new visitor receives the Welcome gift, completes "Graveyard Shift" with every Set confirmed, and Unlocks the witch hat) in Chromium at the phone and laptop sizes, and keeps the Playwright traces for 7 days when the smoke test fails; a newer push to the same branch cancels the older run. The whole Playwright suite, about 35 spec files with software WebGL, stays a Builder step before merging to `main`, so a push is not slowed down or failed by timing on a shared runner.
```

One title and one paragraph, like ADRs 0001–0004.

### Steering and readme updates

**`.kiro/steering/structure.md`**

- History paragraph: before "Tracked files in the Repository:", add: "Ticket `14-golden-path-smoke-test` added the golden-path Smoke_Test at `tests/e2e/golden-path.spec.ts` with the `navigation.ts` and `page-guard.ts` helpers in `tests/e2e/support/`, the `test:smoke` script, the CI_Workflow at `.github/workflows/ci.yml` that runs the Type_Check, the Unit_Suite and the Smoke_Test on every push, and ADR 0005."
- Tree: a `.github/` entry before `.kiro/`, `docs/adr/` described as 0001–0005, and the Smoke_Test under `tests/e2e/`:

```
├── .github/
│   └── workflows/
│       └── ci.yml          # CI_Workflow: Type_Check, Unit_Suite and Smoke_Test on every push (ADR 0005)
├── .kiro/                  # (unchanged)
…
│   ├── adr/                # Architecture decision records 0001–0005
…
├── tests/
│   ├── e2e/                # Playwright specs (phone and laptop projects), support/ helpers
│   │   └── golden-path.spec.ts  # Smoke_Test: the Golden_Path as one new visitor
│   └── unit/               # Vitest tests, support/ helpers, type-check fixtures
```

Each new line fits the tree parser of the rule "the structure steering lists only paths that exist" (`│   ` or four-space columns, then `├── ` or `└── `, one name, optional `# comment`). The steering edit must land after the listed files exist, or that rule fails.

**`.kiro/steering/tech.md`**

- Commands block: add `npm run test:smoke     # golden-path Smoke_Test, phone and laptop projects` after the `npx playwright test` line.
- Testing list: after the "Playwright smoke test (golden path)" bullet, add: "**CI (ADR 0005):** GitHub Actions (`.github/workflows/ci.yml`) runs the type check, the unit tests and the Smoke_Test (`npm run test:smoke`) on every push to every branch. The whole E2E suite (`npx playwright test`) is a Builder step before merging to `main`."

**`readme.md`**: a new section at the end:

```markdown
## Continuous integration

Every push runs the type check, the unit tests and the golden-path smoke test on GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)); run the smoke test locally with `npm run test:smoke`.
```

The existing readme rules (`](docs/accessibility-check.md)` and the `assets/sounds/README.md` link) keep passing.

## Data Models

No stored data, type or schema changes. The Smoke_Test computes these values once per run:

| Name in the spec | Source | Value with today's content |
|---|---|---|
| `graveyardShift` | `routines.find((routine) => routine.id === 'graveyard-shift')` | the Routine "Graveyard Shift" |
| `slots` | `buildSetSlots(graveyardShift)` | 9 Set_Slots, Cool-down included |
| `fullWorkoutCandy` | `slots.length * candyPerSet + completionBonus` | 9 × 1 + 5 = 14 |
| `witchHat` | `findOption('witch-hat')` (Crypt_Content) | Price 15 |
| `noSkippedPositions` | `[]` | length 0 |
| `startBalance` | `readCandyBalance(homeBalance(page))` after it shows `welcomeGiftCandy` | 15 |
| `afterWorkout` | `startBalance + fullWorkoutCandy` | 29 |
| `afterUnlock` | `afterWorkout - witchHat.price` | 14 |

The right-hand column is for the reader only; none of these numbers appears in the spec file.

The stored Progress_Data read in step 1 is checked only on the members Requirement 1.4 names plus `settings.soundOn`: `candy`, `history`, `unlocks`, `settings`. `toMatchObject` ignores the other members (`schemaVersion`, `welcomeGiftGranted`, `checkpoint`, `coach`), whose rules are tested by the Progress_Store specs.

The CI_Workflow's data is the `test-results/` artifact: one folder per failed project run with `trace.zip`, kept 7 days.

## Error Handling

| Situation | What happens | Where it is reported |
|---|---|---|
| Graveyard_Shift missing from the Catalog | Module-level `throw` before any test runs | Playwright's collection error names the id |
| Witch_Hat missing from the Crypt_Content | `findOption` throws at module level | Collection error names the option |
| `baseURL` undefined | `guardPage` throws | The test fails before `goto` |
| Uncaught page error on the Golden_Path | Recorded by the guard | The current step fails with `uncaught page error: <message>` |
| Request to another origin | Recorded by the guard | The current step fails with `request to another origin: <METHOD> <url>` |
| A screen does not appear, a link is missing, a text differs | The `expect` or locator action times out (Playwright's default 5 s for `expect`, the test's 90 s overall) | The failing step's title, the locator and the expected text |
| A seconds Set's confirm button stays disabled | `completeWorkout`'s `toBeEnabled` fails | Step 3 |
| The balance line holds no number | `readCandyBalance` throws with the text it read | Step 1 or 5 |
| The Smoke_Test exceeds 90 s | Playwright fails the test with a timeout | The step running at that moment |
| Type_Check or Unit_Suite fails in CI | That step fails; the Smoke_Test is skipped; nothing is uploaded | The CI_Run log |
| Smoke_Test fails in CI | The step fails; `test-results/` is uploaded as `smoke-test-traces` for 7 days | The CI_Run log and the artifact |
| A newer push to the same branch arrives during a CI_Run | The `concurrency` group cancels the older CI_Run; the newer one runs to the end. A cancelled CI_Run is not a failure, and the upload step does not run (`failure()` is false for a cancel) | The Actions list marks the older CI_Run cancelled |
| `npx next telemetry disable` fails | That step fails the CI_Run before the Type_Check; nothing is uploaded | The CI_Run log |
| A test fails only on Linux, for a reason unrelated to the Golden_Path | The Builder fixes the test mechanics or the import (path joining, file-name case, line endings), never the rule the test protects, and notes the fix under `## Comments` in the ticket | The CI_Run log |

## Linux risks found by reading the code

CI runs on Linux for the first time. Read from the code, not from a CI_Run:

- **File-name case.** Imports are checked by the Type_Check: TypeScript's `forceConsistentCasingInFileNames` is on by default, and it reports an import whose case differs from the file on disk even on Windows. Runtime paths are lower case and match the tracked names: the Catalog's `/assets/coach/*.glb` and Still_Image paths, the Sound_Clip paths, the font files in `src/ui/fonts.ts`, and `readme.md`, which the Unit_Suite reads as `readme.md`. Low risk.
- **`git` calls in the Unit_Suite.** `repository-rules.test.ts`, `coach-assets.test.ts` and `sound-assets.test.ts` call `git ls-files`, `git check-ignore --no-index --stdin -z` and `git status --ignored --porcelain`. `actions/checkout` leaves a `.git` folder (a shallow clone of one commit), and these commands need no history, so they work. The runner has no global excludes file, which the rules do not need. The rule "local planning files stay out of the Repository" checks `.scratch/…`, `CLAUDE.md` and `skills-lock.json` with `check-ignore --no-index`, which works on paths that do not exist in the checkout.
- **Line endings.** The Builder's git uses `core.autocrlf=true`, so the Builder's working tree has CRLF text files and the runner's has LF. Every text split in the Unit_Suite uses `'\n'` or `/\r?\n/`, and the trailing `\r` on Windows is already tolerated, so LF can only help. The secret scanner skips binary files by looking for a NUL byte, which does not depend on line endings.
- **Node modules on Linux.** `package-lock.json` holds the Linux x64 builds of SWC, Rolldown, Lightning CSS and sharp, so `npm ci` installs a working toolchain. The licence rule reads `node_modules/<name>/package.json`, which `npm ci` creates the same way on Linux.
- **Next.js type references.** `next-env.d.ts` is gitignored and absent before the Build, but `src/types/next.d.ts` is tracked with the same references, so the Type_Check resolves CSS module and image types on a clean checkout. The Type_Check runs before the Build, so `.next/types/**` is empty, which `tsconfig.json` allows.
- **Software WebGL and runner speed.** `--use-angle=swiftshader --enable-unsafe-swiftshader` works in headless Chromium on Linux. The runner has fewer cores than the Builder's 20-thread machine. The Smoke_Test is two tests (one per project) under `workers: 4`, and the Coach is paused under reduced motion, so this is the main timing risk, not a correctness risk. If the first CI_Run shows the Smoke_Test near 90 s, the user decides whether to raise the per-test timeout; the spec file does not raise it on its own (Requirement 4.5).
- **Runner image.** `ubuntu-latest` moves to Ubuntu 26.04 during Oct–Nov 2026. Pinning `ubuntu-24.04` (Requirement 10.11) avoids a `--with-deps` install on an OS that Playwright 1.65.0 may not list. When GitHub retires the 24.04 image, a later ticket moves the pin together with a Playwright upgrade.
- **Time zone and locale.** The runner uses UTC. `formatWorkoutDate` takes the time zone as an argument and its tests pass `'UTC'` and `'Asia/Bangkok'` explicitly; the E2E specs that show dates set `timezoneId: 'UTC'`. The Smoke_Test shows no date. Node 24 ships full ICU on Linux.
- **Not found by reading.** Nothing in `tests/` uses `process.platform`, Windows drive letters, `\\` path separators, `cmd`, or `shell: true`. File paths are built with `path.join`, `path.posix` or `fileURLToPath`.

## Testing Strategy

### Why no property-based tests

This ticket adds an end-to-end test, a CI configuration, docs and small locator helpers. None of them is a pure function over a large input space: the Smoke_Test follows one fixed path, the workflow is declarative configuration, and the helpers build locators. Property-based testing does not apply, so this design has no Correctness Properties section. The Candy rules the Smoke_Test touches already have properties in the Workout_Engine and Progress_Store suites (`workout-candy.test.ts`, `progress-rules.test.ts` and others). The only new pure function, `isForeignRequest`, has a handful of meaningful input classes and is covered by examples.

### The Smoke_Test itself (E2E_Suite)

- Runs in both projects with `npx playwright test tests/e2e/golden-path.spec.ts` (or `npm run test:smoke`).
- The Builder runs it three times in a row in both projects with `retries` at 0 (Requirement 9.5), then runs the whole E2E_Suite once to confirm the Smoke_Test is included and every existing spec still passes (Requirement 9.6). Both are Builder steps; the agent never starts the dev server, and Playwright's `webServer` uses the production Build.
- A deliberate-break check, by the Builder and not committed: temporarily change one expected value (for example, pass `[0]` as the skipped positions) and confirm the failure names step 4; then revert. This shows the step titles point at the right place.

### Static rules (`tests/unit/golden-path-rules.test.ts`, Unit_Suite)

These rules have no runtime interface, so they read file text, as `repository-rules.test.ts` and `source-rules.test.ts` do. The Smoke_Test checks use the TypeScript compiler API (`ts.createSourceFile`) so comments and strings are told apart from code. Each scanner has a fixture that it must flag, so a broken scanner cannot pass by finding nothing.

Smoke_Test file (`tests/e2e/golden-path.spec.ts`):

- exactly one call to `test(...)` and no `test.describe`, `test.only`, `test.skip`, `test.fixme` or `test.describe.configure` (Requirements 1.1, 1.2, 4.5);
- exactly six `test.step` calls (Requirement 9.1);
- exactly one `page.goto` call, with the string `'/'`, and exactly one `page.reload` call (Requirement 1.7);
- the first `page.clock.install` call comes before the `page.goto` call in source order (Requirement 1.6);
- no `waitForTimeout`, `setTimeout`, `test.setTimeout`, `addInitScript`, `storageState`, `localStorage`, `sessionStorage` or `indexedDB` in code (Requirements 1.3, 4.4);
- no import of `seedProgress`, `seedCurrent`, `seedCheckpoint`, `seedVersion1`, `seedVersion2`, `seedVersion3`, `blockStorageWrites` or `progressText` (Requirement 1.3);
- no numeric literal node anywhere in the file (Requirement 8.3);
- imports `welcomeGiftCandy`, `candyPerSet`, `completionBonus` and `buildSetSlots`, and calls `startWorkout`, `completeWorkout`, `homeBalance`, `readProgress`, `cryptBalance`, `unlockButton`, `equipToggle`, `findOption` and `unlockOption` (Requirements 8.1, 8.4);
- `test.use` sets `reducedMotion: 'reduce'` (Requirement 1.5);
- no Avoid word, as a whole word, in comments, identifiers, the test title or step titles, using `findAvoidWords` from `tests/unit/support/strings-checks.ts` (Requirement 8.6). The same check runs over `navigation.ts`, `page-guard.ts` and the added parts of `progress.ts` and `workout.ts` (their comments and identifiers).

Smoke_Script:

- `package.json` `scripts["test:smoke"]` equals `playwright test tests/e2e/golden-path.spec.ts` (Requirement 10.7).

CI_Workflow (`.github/workflows/ci.yml`), line-based checks on the exact text this design fixes:

- triggered by `push` with `branches` holding `'**'` (Requirement 10.1);
- `runs-on:` value equals `ubuntu-24.04` (Requirements 10.2, 10.11); `timeout-minutes:` is a whole number at most 30 (Requirement 10.2);
- a top-level (unindented) `concurrency:` key whose block holds exactly `group: ${{ github.workflow }}-${{ github.ref }}` and `cancel-in-progress: true` (Requirement 10.13);
- a named step runs `npx next telemetry disable`, after the step that runs `npm ci` and before the step that runs `npm run typecheck` (Requirement 10.12);
- the `permissions:` block holds exactly `contents: read`; no line has an `env:` key; no `secrets.` expression; every `${{ … }}` expression is one of `github.workflow`, `github.ref`, `failure()` and `steps.smoke.outcome` (Requirements 10.3, 10.12);
- `node-version:` equals the major of `engines.node` in `package.json`; `cache: npm`; a step runs `npm ci` (Requirement 10.4);
- a step runs `npx playwright install --with-deps chromium` (Requirement 10.5);
- the `run:` lines `npm run typecheck`, `npm test` and `npm run test:smoke` appear in that order, each in its own step with a `name:` (Requirement 10.6);
- the upload step's `if:` names the Smoke_Script step's failure, its `path:` is `test-results/` and `retention-days:` is 7 (Requirement 10.8);
- every `uses:` value matches `^[\w.-]+/[\w.-]+@v\d+$` (Requirement 10.9);
- no Avoid word in `name:` values or `#` comments (Requirement 8.6).

ADR 0005:

- `docs/adr/0005-ci-on-github-actions.md` exists, starts with one `# ` title line and has exactly one non-empty paragraph after it; the paragraph names GitHub Actions, "every push", the smoke test and the Builder step; no Avoid word (Requirements 11.1, 8.6).

Docs:

- `readme.md` contains `](.github/workflows/ci.yml)` and `npm run test:smoke` (Requirement 11.4).
- `.kiro/steering/tech.md` contains `npm run test:smoke` (Requirement 11.3).
- The structure steering is already checked by the existing rule "the structure steering lists only paths that exist". A new rule checks that its tree lists `.github/workflows/ci.yml` and `tests/e2e/golden-path.spec.ts`, that the `docs/adr/` line says `0001–0005`, and that the text names `14-golden-path-smoke-test` (Requirement 11.2).

Page guard examples (Requirement 9.3), on `isForeignRequest` with site origin `http://localhost:3100`:

- `http://localhost:3100/_next/static/chunk.js` → not foreign;
- `data:image/png;base64,AAAA` and `blob:http://localhost:3100/abc` → not foreign;
- `https://example.com/x`, `http://localhost:3000/` (other port) and `https://localhost:3100/` (other scheme) → foreign;
- `not a url` → foreign.

### Existing rules that must keep passing (Requirement 11.5)

- "build output, environment files and Playwright output are gitignored": no `.env` file is added; `test-results/` stays ignored.
- "tracked files contain no secrets": the workflow holds no token shapes; `${{ … }}` expressions are only `github.workflow`, `github.ref`, `failure()` and `steps.smoke.outcome`.
- "nothing in /.kiro is gitignored": this spec folder is committed.
- "the Site reads no environment variable except NODE_ENV": no file under `src/` changes.
- "domain docs are committed": its pattern covers ADRs 0001–0004 and still finds four.
- "`any` appears only with a comment explaining why": the new files use no `any`.
- "the structure steering lists only paths that exist": the steering edit lands after the files exist.

### CI verification (Builder steps)

- Push the branch; the CI_Run must pass. After merging to `main`, the first CI_Run on `main` that is not cancelled must pass, and the Builder records its run URL under `## Comments` in `.scratch/spooky-coach-mvp/issues/14-golden-path-smoke-test.md` (Requirement 10.10).
- If a Linux-only failure appears that is unrelated to the Golden_Path, fix it under the rule in Error Handling and record it in the same comment.

## Resolved questions

The user answered "yes to all three" at design review:

1. **Runner image.** Keep `runs-on: ubuntu-24.04` (Requirement 10.11).
2. **Next.js build telemetry on the runner.** Add the step `npx next telemetry disable` after `npm ci` and before the Type_Check, with no `env` entry (Requirement 10.12). This is the build tool on the runner, not the Site, so ADR 0002 is not touched.
3. **Concurrency.** Add the workflow-level group `${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true` (Requirement 10.13).
