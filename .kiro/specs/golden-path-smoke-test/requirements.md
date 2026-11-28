# Requirements Document

## Introduction

This spec covers ticket `14-golden-path-smoke-test` of the Spooky Coach MVP (`.scratch/spooky-coach-mvp/issues/14-golden-path-smoke-test.md`). It builds on every committed spec up to `accessibility-pass`. The ticket asks for one Playwright test that proves the demo works end to end in a real browser: a fresh visitor receives the Welcome gift, finishes "Graveyard Shift" confirming every Set, sees the summary say completed with the bonus, sees the Candy balance rise, and Unlocks the witch hat in the Crypt. The test runs in CI on every push.

Earlier specs already check each step on its own, often from seeded storage. This ticket adds no app behaviour. It adds the one Smoke_Test that walks the whole path as one visitor, starting from empty browser storage and moving between screens through the Site's own links, plus the CI_Workflow that runs it on every push.

Constraints from the ADRs and steering:

- ADR 0001: a website, phone-first, also good on a laptop. The Smoke_Test runs in both existing Playwright projects, at the Phone_Viewport and the Laptop_Viewport. **No ADR conflict.**
- ADR 0002: no backend, no secrets, no env vars. The CI_Workflow is new infrastructure, but it is not part of the Site: it builds and tests the Site on a GitHub-hosted runner and serves nothing to visitors. It uses no secret, defines no environment variable, and asks for read-only access to the Repository. The Site still makes no request to any host other than its own. **No ADR conflict**, but the choice of CI provider is a new architectural decision and is recorded as ADR 0005 (Requirement 10).
- ADR 0003: no 3D asset changes. The Smoke_Test reads the delivered GLBs as the Site does and checks nothing about how the Coach looks; the Viewer is checked by eye. **No ADR conflict.**
- ADR 0004: test and CI code is built through this spec. **No ADR conflict.**
- Product steering: Welcome gift 15 Candy, exactly once; 1 Candy per confirmed Set, Stretches included; +5 only when every Set, Cool-down included, is confirmed; witch hat Price 15; Unlocks are permanent; sound is off by default. The steering's Playwright smoke test is exactly this path: open site → receive Welcome gift → start "Graveyard Shift" → confirm every Set → summary shows completed with bonus → Candy balance increases → Unlock witch hat.
- Tech steering: E2E tests use Playwright; tests check external behaviour through public interfaces and are named after the rule they protect; the agent never runs the dev server; Shell is PowerShell on Windows; the public GitHub repo is MIT licensed and Vercel deploys from `main`.
- The glossary terms Coach, Routine, Cool-down, Workout, Set, Workout outcome, Candy, Welcome gift, Unlock, Accessory and Crypt are used exactly. The Avoid words (points, coins, score, XP, session, status, result, buy, purchase, item, cosmetic, skin, avatar, trainer, model, character, program, plan, playlist, move, pose, activity, training) never appear in test names, identifiers, comments, workflow step names or the ADR.

### Scope

In scope: the Smoke_Test file; any small additions to the shared E2E helpers in `tests/e2e/support/` that the Smoke_Test needs; an npm script that runs the Smoke_Test; the CI_Workflow under `.github/workflows/`; ADR 0005; the steering and readme lines this ticket changes.

Out of scope, with the ticket that owns it (checked against `.scratch/spooky-coach-mvp/issues/`):

- Any change to app code under `src/`. The Smoke_Test drives the Site only through its screens, and the Fast_Clock replaces any test hook.
- New content such as Crypt Crunch, Zombie Burpee, "Witching Hour" or "Moonlight Stretch" (ticket 15). The Smoke_Test reads the Set_Slots of "Graveyard Shift" from the Catalog, so a content change to that Routine changes the expected numbers without a spec edit.
- The submission package, demo video and setup instructions for judges (ticket 16). This ticket adds only the readme line that names the CI_Workflow.
- Running the whole E2E_Suite in CI, other browsers than Chromium, deploy previews, branch protection rules and status badges. See open decisions in the Interpretations.
- Checking the Coach's look, the Candy_Burst animation or sound. Sound stays off by default, so the path has no sound step.

### Repository state at spec time

Read from the working tree when this spec was written:

- No CI configuration exists: there is no `.github/` folder and no other CI file. The Repository's `origin` is `https://github.com/newzaungo3/kiroween_exercise_app.git` and the current branch is `main`.
- `package.json` pins every dependency to an exact version, sets `engines.node` to `24.x`, and has the scripts `build`, `start`, `typecheck` (`tsc --noEmit`), `test` (`vitest --run`) and `test:e2e` (`playwright test`). `package-lock.json` is the only lockfile.
- `playwright.config.ts` runs every `tests/e2e/**/*.spec.ts` in two Chromium projects, `phone` (360 × 640, touch, scale 2) and `laptop` (1440 × 900), both with software WebGL (`--use-angle=swiftshader`). It uses 4 workers, a 90 s per-test timeout, `forbidOnly: true`, no retries and `trace: 'retain-on-failure'`. Its `webServer` runs `npm run build && npm run start -- --port 3100` with `reuseExistingServer: false`. It reads no environment variable.
- `tests/e2e/support/workout.ts` has `openPreparing`, `startWorkout`, `confirmCurrentSet` and `completeWorkout(page, routine)`. `completeWorkout` reads the Routine's Set_Slots with `buildSetSlots`, waits out each seconds target and each Rest with `page.clock.fastForward`, confirms every Set and waits for the Summary_Panel heading. It requires `page.clock.install()` before the first `page.goto`.
- `tests/e2e/support/progress.ts` has `homeBalance`, `readProgress` and `readProgressText`. `tests/e2e/support/crypt.ts` has `cryptBalance`, `unlockButton`, `equipToggle`, `findOption` and `unlockOption` (clicks Unlock, then waits for the `crypt.announce.unlocked` text in the live region). `tests/e2e/support/screens.ts` holds the shared screen list.
- `tests/e2e/candy-and-history.spec.ts` already checks, as separate tests, the Welcome gift for a new visitor and a completed "Graveyard Shift" that raises the balance from the Welcome gift. It opens the Workout_Screen by URL. `tests/e2e/the-crypt.spec.ts` already checks the witch hat Unlock with the Welcome gift on a fresh visit. No test runs the Welcome gift, a full Workout and an Unlock as one visitor, and no test reaches the Workout_Screen through the Routine screens' links.
- Amounts live in code: `welcomeGiftCandy` (15) in `src/progress-store/types.ts`; `candyPerSet` (1) and `completionBonus` (5) in `src/workout-engine/candy.ts`; the witch hat's Price (15) in the Crypt_Content of the Catalog. "Graveyard Shift" has 9 Set_Slots, so a completed Workout earns 14 Candy and the balance goes from 15 to 29, then to 14 after the witch hat Unlock.
- The Summary_Panel shows `summary.outcome` with `summary.outcome.completed`, `summary.candy`, `summary.balance`, the Bonus_Moment text `summary.bonusMoment` (marked `data-bonus-moment`) and a `common.backHome` link. The Home_Screen shows `home.candy.welcome` only on the first visit and `home.candy.balance` always. The Routine_Detail_Screen has a `routine.detail.start` link to the Workout_Screen.
- The fonts are self-hosted with `next/font/local`, so the Build fetches nothing from the network. The delivered GLBs, Still_Images and Sound_Clips are tracked under `public/assets/`.
- The Unit_Suite and the E2E_Suite have so far run only on the Builder's Windows machine.

### Interpretations made

- **One test, two projects.** "One Playwright test" is one `test(...)` in one spec file. Playwright runs it once in the `phone` project and once in the `laptop` project, as for every other spec. Both runs must pass.
- **Empty storage is Playwright's fresh context.** Every Playwright test starts in a new browser context with empty `localStorage`, `sessionStorage`, IndexedDB and cookies. The Smoke_Test seeds nothing and adds no init script that writes storage. It proves the start state by seeing the Welcome gift text, which the Site shows only to a brand-new visitor, and by reading that the stored Progress_Data holds no history and no Unlock right after the first load.
- **The fast clock is Playwright's clock, not a test hook.** The Smoke_Test calls `page.clock.install()` before its first `page.goto` and waits out seconds targets and Rests with `page.clock.fastForward`, through the existing `completeWorkout` helper. App code gets no test hook and no test-only branch.
- **The visitor moves through links.** A golden path proves that the screens connect. After the first `page.goto('/')`, the Smoke_Test reaches every screen by clicking the Site's own links and buttons: Home_Screen → Routine_List_Screen → Routine_Detail_Screen of "Graveyard Shift" → Workout_Screen → Summary_Panel → Home_Screen → Crypt_Screen. The one exception is a reload of the Crypt_Screen to prove the Unlock is kept.
- **Reduced motion keeps the test steady.** The Smoke_Test runs with the Reduced_Motion_Preference on, like the other Workout and Crypt specs. The Coach then starts paused, which keeps software WebGL cheap on a CI runner. The Candy rules, the Workout outcome and the Bonus_Moment text are the same either way.
- **The Coach's look is not checked.** The Smoke_Test does not wait for the 3D scene. It checks that the page raises no uncaught error on the path, which catches a Viewer that crashes, without depending on how fast software WebGL draws.
- **Expected numbers are computed, never written.** Every amount comes from `welcomeGiftCandy`, `candyPerSet`, `completionBonus`, the Set_Slots of "Graveyard Shift" and the witch hat's Price. Every visible text comes from the Strings_Module. The values 15, 5, 14 and 29 appear nowhere in the Smoke_Test.
- **CI provider: GitHub Actions (proposed default, open decision).** The Repository already lives on GitHub, GitHub Actions is free for public repositories, and it needs no secret. Vercel's own build checks only that the Site builds, not that tests pass.
- **What CI runs (proposed default, open decision).** On every push to any branch, the CI_Workflow runs the Type_Check, the Unit_Suite and the Smoke_Test in both projects. It does not run the whole E2E_Suite: about 35 spec files with software WebGL on a 4-vCPU runner would take long and add flaky failures to every push. The whole E2E_Suite stays a Builder step before merging to `main`.
- **Browsers in CI: Chromium only.** `playwright.config.ts` uses only Chromium, so the CI_Workflow installs only Chromium and its system libraries.
- **Pushes only.** The ticket asks for "every push". The CI_Workflow therefore triggers on `push` to every branch. Pull requests from forks are out of scope.
- **Decisions taken at design review.** The user accepted three additions to the CI_Workflow: the runner image is pinned to `ubuntu-24.04` (not `ubuntu-latest`); a step `npx next telemetry disable` turns off Next.js build telemetry before the Type_Check, with no `env` entry, so the no-`env` rule of criterion 10.3 stays; and a workflow-level `concurrency` group keyed on the workflow and the ref cancels an older CI_Run of the same branch when a newer push arrives. Next.js telemetry comes from the build tool on the runner, not from the Site, so ADR 0002 is not touched either way; turning it off keeps CI from sending anything it does not need to.
- **Linux is new ground.** CI runs on Linux, where file names are case-sensitive and paths use `/`. If the Unit_Suite or the Smoke_Test fails there for a reason that has nothing to do with the golden path, this ticket fixes the test or the import, not the rule the test protects.

## Glossary

- **Site**, **Strings_Module**, **Locale** (this spec says "English Locale" for the `en` Locale), **Home_Screen**, **Phone_Viewport** (360 × 640 CSS px), **Laptop_Viewport** (1440 × 900 CSS px), **Build**, **Type_Check**, **Unit_Suite**, **E2E_Suite**, **Builder**, **Repository**: As defined in the `spooky-site-skeleton` spec.
- **Catalog**, **Viewer**, **Reduced_Motion_Preference**: As defined in the `exercise-page-3d-coach` and `catalog-and-stretches` specs.
- **Routine_List_Screen**, **Routine_Detail_Screen**, **Workout_Engine**, **Set_Slot**, **Completion_Bonus**, **Workout_Screen**, **Preparing_Panel**, **Set_Panel**, **Rest_Panel**, **Summary_Panel**: As defined in the `happy-path-workout` spec.
- **Progress_Store**, **Progress_Data**, **Storage_Key**, **Candy_Balance**: As defined in the `candy-and-history` spec.
- **Crypt_Screen**, **Crypt_Content**, **Price**, **Owned**, **Locked**: As defined in the `the-crypt` spec.
- **Bonus_Moment**, **Sound_Setting**: As defined in the `candy-burst-and-sound` spec.
- **Coach**, **Exercise**, **Stretch**, **Routine**, **Cool-down**, **Workout**, **Set**, **Workout outcome**, **Candy**, **Welcome gift**, **Unlock**, **Accessory**, **Crypt**: As defined in CONTEXT.md and the product steering.
- **Graveyard_Shift**: The Routine with the id `graveyard-shift` in the Catalog, named "Graveyard Shift".
- **Witch_Hat**: The Accessory with the id `witch-hat` in the Crypt_Content.
- **Smoke_Test**: The one Playwright test this ticket adds, in the file `tests/e2e/golden-path.spec.ts`, that walks the Golden_Path.
- **Golden_Path**: The steps the Smoke_Test takes as one visitor in one browser context: open the Home_Screen and receive the Welcome gift; go to Graveyard_Shift through the Routine screens; start the Workout and confirm every Set; read the Summary_Panel; return to the Home_Screen and read the raised Candy_Balance; open the Crypt_Screen and Unlock the Witch_Hat.
- **Fast_Clock**: Playwright's `page.clock`, installed before the first `page.goto` and moved forward with `page.clock.fastForward`, so that seconds targets and Rests end without waiting real time.
- **Full_Workout_Candy**: The number of Set_Slots of Graveyard_Shift times `candyPerSet`, plus `completionBonus`: the Candy a completed Workout of Graveyard_Shift earns.
- **Shared_Helpers**: The E2E helper modules in `tests/e2e/support/`, in particular `workout.ts`, `progress.ts`, `crypt.ts`, `screens.ts` and `webgl.ts`.
- **CI_Workflow**: The GitHub Actions workflow file `.github/workflows/ci.yml` that this ticket adds.
- **CI_Run**: One run of the CI_Workflow on a GitHub-hosted runner for one push.
- **Smoke_Script**: The npm script `test:smoke` in `package.json` that runs the Smoke_Test in both Playwright projects.

## Requirements

### Requirement 1: The Smoke_Test and its start state

**User Story:** As the Builder, I want one browser test that starts like a brand-new visitor, so that the demo is proven from the state a judge arrives in.

#### Acceptance Criteria

1. THE Repository SHALL contain the Smoke_Test as exactly one `test(...)` in the file `tests/e2e/golden-path.spec.ts`, named after the rule it protects in glossary terms, for example "a new visitor receives the Welcome gift, completes Graveyard Shift with the bonus and Unlocks the witch hat".
2. THE Smoke_Test SHALL run in both Playwright projects of `playwright.config.ts`, `phone` and `laptop`, without a project filter or skip inside the file.
3. THE Smoke_Test SHALL start in a new browser context with no seeded storage: the file SHALL call no seed helper from the Shared_Helpers, no `page.addInitScript` that writes `localStorage`, `sessionStorage`, IndexedDB or cookies, and no `storageState`.
4. WHEN the Smoke_Test has opened the Home_Screen for the first time, THE Smoke_Test SHALL check that the stored Progress_Data under the Storage_Key holds an empty history, no Unlock and the Candy_Balance equal to `welcomeGiftCandy`.
5. THE Smoke_Test SHALL run with the Reduced_Motion_Preference on (`reducedMotion: 'reduce'`) and SHALL leave the Sound_Setting at its default.
6. THE Smoke_Test SHALL call `page.clock.install()` before its first `page.goto`.
7. THE Smoke_Test SHALL call `page.goto` exactly once, for the path `/`, and SHALL reach every later screen through the Site's links and buttons, except for the one reload in Requirement 7 criterion 5.

### Requirement 2: The Welcome gift on the Home_Screen

**User Story:** As a judge opening the Site for the first time, I want to see that I received the Welcome gift, so that I can Unlock something straight away.

#### Acceptance Criteria

1. WHEN the Home_Screen has read the Progress_Store on the first visit, THE Smoke_Test SHALL check that the Home_Screen shows the `home.candy.welcome` text built with `welcomeGiftCandy`.
2. WHEN the Home_Screen has read the Progress_Store on the first visit, THE Smoke_Test SHALL check that the Home_Screen shows the `home.candy.balance` text built with `welcomeGiftCandy`.
3. THE Smoke_Test SHALL keep the Candy_Balance read on the Home_Screen as the starting balance that Requirement 6 compares against.

### Requirement 3: Reaching the Workout through the Routine screens

**User Story:** As a judge, I want to find "Graveyard Shift" from the home screen and start it, so that the demo shows the screens connect.

#### Acceptance Criteria

1. WHEN the Home_Screen shows the starting balance, THE Smoke_Test SHALL click the Routines link inside the `home.nav.label` navigation and SHALL check that the Routine_List_Screen shows its level-1 heading.
2. WHEN the Routine_List_Screen is shown, THE Smoke_Test SHALL click the link named with Graveyard_Shift's name from the Strings_Module and SHALL check that the Routine_Detail_Screen of Graveyard_Shift shows that name as its level-1 heading.
3. WHEN the Routine_Detail_Screen of Graveyard_Shift is shown, THE Smoke_Test SHALL click the `routine.detail.start` link and SHALL check that the Workout_Screen shows the Preparing_Panel with the `workout.start` button.
4. WHEN the Preparing_Panel is shown, THE Smoke_Test SHALL press the `workout.start` button through the `startWorkout` Shared_Helper.

### Requirement 4: Confirming every Set with the Fast_Clock

**User Story:** As the Builder, I want the test to confirm every Set of the Routine without waiting for real timers, so that the test proves a completed Workout and still runs in seconds.

#### Acceptance Criteria

1. WHEN the Workout has started, THE Smoke_Test SHALL confirm every Set_Slot of Graveyard_Shift in Routine order, Cool-down included, through the `completeWorkout` Shared_Helper with no skipped positions.
2. WHEN a Set_Slot has a seconds target, THE Smoke_Test SHALL end the countdown by moving the Fast_Clock forward by at least the target, and SHALL press the confirm button only once that button is enabled.
3. WHEN a Rest follows a confirmed Set, THE Smoke_Test SHALL end the Rest by moving the Fast_Clock forward by at least the Rest's seconds from the Catalog.
4. THE Smoke_Test SHALL call no fixed real-time wait (`page.waitForTimeout` or an equivalent sleep) anywhere on the Golden_Path.
5. THE Smoke_Test SHALL finish each project run within the 90 s per-test timeout of `playwright.config.ts`, without raising that timeout in the spec file.
6. THE Smoke_Test SHALL take the Set_Slots, their targets and their Rests only from the Catalog through `buildSetSlots`, so that a change to Graveyard_Shift's content needs no edit to the Smoke_Test.

### Requirement 5: The summary of a completed Workout

**User Story:** As a judge who confirmed every Set, I want the summary to say completed and show the bonus, so that I see the reward rules work.

#### Acceptance Criteria

1. WHEN the Summary_Panel is shown, THE Smoke_Test SHALL check that the Summary_Panel shows the `summary.outcome` text built with `summary.outcome.completed`.
2. WHEN the Summary_Panel is shown, THE Smoke_Test SHALL check that the Summary_Panel shows the Bonus_Moment text `summary.bonusMoment` built with `completionBonus`.
3. WHEN the Summary_Panel is shown, THE Smoke_Test SHALL check that the Summary_Panel shows the `summary.candy` text built with Full_Workout_Candy.
4. WHEN the Summary_Panel is shown, THE Smoke_Test SHALL check that the Summary_Panel shows the `summary.setsConfirmed` text built with the number of Set_Slots of Graveyard_Shift and the `summary.setsSkipped` text built with 0.
5. WHEN the Summary_Panel is shown, THE Smoke_Test SHALL check that the Summary_Panel shows the `summary.balance` text built with the starting balance plus Full_Workout_Candy.

### Requirement 6: The raised Candy_Balance on the Home_Screen

**User Story:** As a judge, I want the home screen to show more Candy after the Workout, so that I see the Candy was kept.

#### Acceptance Criteria

1. WHEN the Summary_Panel is shown, THE Smoke_Test SHALL click the Summary_Panel's `common.backHome` link and SHALL check that the Home_Screen is shown.
2. WHEN the Home_Screen is shown after the Workout, THE Smoke_Test SHALL check that the Home_Screen shows the `home.candy.balance` text built with the starting balance plus Full_Workout_Candy.
3. WHEN the Home_Screen is shown after the Workout, THE Smoke_Test SHALL check that the balance read there is greater than the starting balance.
4. WHEN the Home_Screen is shown after the Workout, THE Smoke_Test SHALL check that the Home_Screen no longer shows the `home.candy.welcome` text.

### Requirement 7: Unlocking the Witch_Hat in the Crypt

**User Story:** As a judge with Candy, I want to Unlock the witch hat in the Crypt, so that I see Candy turn into a lasting change to my Coach.

#### Acceptance Criteria

1. WHEN the Home_Screen shows the raised balance, THE Smoke_Test SHALL click the Crypt link inside the `home.nav.label` navigation and SHALL check that the Crypt_Screen shows the `crypt.balance` text built with the starting balance plus Full_Workout_Candy.
2. WHEN the Crypt_Screen is shown, THE Smoke_Test SHALL check that the Witch_Hat's Unlock button, named with the Witch_Hat's name and Price from the Crypt_Content, is enabled.
3. WHEN the Witch_Hat's Unlock button is enabled, THE Smoke_Test SHALL Unlock the Witch_Hat through the `unlockOption` Shared_Helper, which waits for the `crypt.announce.unlocked` text.
4. WHEN the Witch_Hat is Unlocked, THE Smoke_Test SHALL check that the Crypt_Screen shows the `crypt.balance` text built with the starting balance plus Full_Workout_Candy minus the Witch_Hat's Price, that the Witch_Hat's Unlock button is gone, and that the Witch_Hat's Equip button is shown.
5. WHEN the Witch_Hat is Unlocked, THE Smoke_Test SHALL reload the Crypt_Screen once and SHALL check that the Witch_Hat is still Owned, shown by its Equip button and no Unlock button, and that the `crypt.balance` text still shows the reduced balance.

### Requirement 8: Values, helpers and glossary

**User Story:** As the Builder, I want the test to read every amount and text from the code it protects, so that a tuned Price or bonus never breaks the test for the wrong reason.

#### Acceptance Criteria

1. THE Smoke_Test SHALL take the Welcome gift from `welcomeGiftCandy`, the per-Set Candy from `candyPerSet`, the Completion_Bonus from `completionBonus`, the Witch_Hat's Price from the Crypt_Content, and Graveyard_Shift from the Catalog by its id.
2. THE Smoke_Test SHALL build every visible text it checks from the English Locale of the Strings_Module with `format` or `t`, and SHALL contain no English sentence from the Site as a literal.
3. THE Smoke_Test SHALL contain no numeric literal for a Candy amount, a Price, a Set count, a seconds target or a Rest.
4. THE Smoke_Test SHALL use the existing Shared_Helpers (`startWorkout`, `completeWorkout`, `homeBalance`, `readProgress`, `cryptBalance`, `unlockButton`, `equipToggle`, `findOption`, `unlockOption`) and SHALL not copy their logic into the spec file.
5. WHERE the Smoke_Test needs a locator or step that no Shared_Helper has and that another spec could reuse, THE Builder SHALL add that helper to the matching Shared_Helper module with a doc comment, and the Smoke_Test SHALL import the helper.
6. THE Smoke_Test, every helper this ticket adds, the Smoke_Script, the CI_Workflow and ADR 0005 SHALL use the glossary terms exactly and SHALL contain no Avoid word in names, step names or comments.

### Requirement 9: A trustworthy failure

**User Story:** As the Builder, I want a failing Smoke_Test to say which step of the Golden_Path broke, so that a red CI_Run is quick to act on.

#### Acceptance Criteria

1. THE Smoke_Test SHALL group the Golden_Path into named `test.step` blocks, one for each of Requirements 2 to 7, each named in glossary terms.
2. IF the page raises an uncaught error (`pageerror`) at any point on the Golden_Path, THEN THE Smoke_Test SHALL fail and report the error message.
3. IF the page sends a network request (other than `data:` and `blob:` URLs) to any origin other than the Site's own `baseURL` origin at any point on the Golden_Path, THEN THE Smoke_Test SHALL fail and report the request's method and URL, so that every CI_Run also proves the Site has no backend (ADR 0002).
4. THE Smoke_Test SHALL add no test hook, test-only branch, `data-` attribute or environment check to app code under `src/`.
5. THE Smoke_Test SHALL pass three runs in a row in both projects on the Builder's machine with `npx playwright test tests/e2e/golden-path.spec.ts`, with `retries` left at 0.
6. WHEN the whole E2E_Suite runs with `npx playwright test`, THE E2E_Suite SHALL include the Smoke_Test and every existing spec SHALL keep passing.

### Requirement 10: CI on every push

**User Story:** As the Builder, I want the Smoke_Test to run in CI on every push, so that a broken demo is caught before a judge sees it.

#### Acceptance Criteria

1. THE Repository SHALL contain the CI_Workflow at `.github/workflows/ci.yml`, triggered on `push` to every branch.
2. THE CI_Workflow SHALL run on a GitHub-hosted Ubuntu runner, with a job timeout of at most 30 minutes.
3. THE CI_Workflow SHALL set `permissions` to `contents: read` only, SHALL reference no secret, and SHALL define no `env` entry at workflow, job or step level.
4. THE CI_Workflow SHALL install Node.js at the major version of `engines.node` in `package.json` with npm caching, and SHALL install dependencies with `npm ci` from `package-lock.json`.
5. THE CI_Workflow SHALL install only the Chromium browser of the pinned `@playwright/test` version, with its system dependencies, through `npx playwright install --with-deps chromium`.
6. THE CI_Workflow SHALL run, in this order and each as its own named step, the Type_Check (`npm run typecheck`), the Unit_Suite (`npm test`) and the Smoke_Script (`npm run test:smoke`), and SHALL fail the CI_Run when any of them fails.
7. THE `package.json` SHALL contain the Smoke_Script `test:smoke`, which runs `playwright test tests/e2e/golden-path.spec.ts` in both projects, so that the Builder and the CI_Run use the same command.
8. IF the Smoke_Script fails in a CI_Run, THEN THE CI_Workflow SHALL upload the Playwright `test-results/` folder, which holds the retained traces, as a workflow artifact kept for 7 days.
9. THE CI_Workflow SHALL pin every action it uses to a released major version tag of that action.
10. WHEN the CI_Workflow is pushed to the Repository, THE first CI_Run on `main` that is not cancelled under criterion 13 SHALL pass, and THE Builder SHALL record its run URL under `## Comments` in the ticket file.
11. THE CI_Workflow SHALL name the runner image `ubuntu-24.04` in its job's `runs-on` key.
12. THE CI_Workflow SHALL run `npx next telemetry disable` as its own named step after the `npm ci` step and before the Type_Check step, so that the Build inside the Smoke_Script sends no Next.js build telemetry, without adding an `env` entry.
13. THE CI_Workflow SHALL define a workflow-level `concurrency` group with the key `${{ github.workflow }}-${{ github.ref }}` and `cancel-in-progress: true`, so that a newer push to a branch cancels a CI_Run of the same branch that is still running.

### Requirement 11: Decision record and project docs

**User Story:** As a judge or future contributor, I want the CI choice written down and the docs current, so that the Repository explains itself.

#### Acceptance Criteria

1. THE Repository SHALL contain `docs/adr/0005-ci-on-github-actions.md` with a short title and one paragraph that gives the context (a public MIT repo on GitHub, no backend, no secrets) and the decision (GitHub Actions runs the Type_Check, the Unit_Suite and the Smoke_Test on every push; the whole E2E_Suite stays a Builder step).
2. THE structure steering (`.kiro/steering/structure.md`) SHALL list `.github/workflows/ci.yml`, `tests/e2e/golden-path.spec.ts` and ADRs 0001–0005 in its "Current state" tree and SHALL name ticket `14-golden-path-smoke-test` in its history.
3. THE tech steering (`.kiro/steering/tech.md`) SHALL list `npm run test:smoke` among its commands and SHALL state that CI runs the Type_Check, the Unit_Suite and the Smoke_Test on every push.
4. THE `readme.md` SHALL state in one line what the CI_Workflow runs and how to run the Smoke_Test locally.
5. THE Unit_Suite's existing Repository rules SHALL keep passing with the new files, including the rule that no environment file is tracked and the rule that `/.kiro` is committed.
