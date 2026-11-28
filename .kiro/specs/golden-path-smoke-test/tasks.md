# Implementation Plan: Golden-Path Smoke Test

## Overview

This plan builds ticket `14-golden-path-smoke-test` as described in `design.md`, in TypeScript strict mode. Nothing under `src/` changes. Work goes bottom-up: first the Shared_Helpers the Smoke_Test needs (`navigation.ts`, `page-guard.ts`, `readCandyBalance`, `summaryPanel`), then the Unit_Suite file `tests/unit/golden-path-rules.test.ts` with the `isForeignRequest` examples and the static rules, then the Smoke_Script, the Smoke_Test with three runs in both projects, the CI_Workflow, ADR 0005 and the readme line. The steering updates come only after every path they list exists. A unit checkpoint and a final checkpoint follow, then a local commit that waits for the user, and last the Builder's push and first CI_Run on `main`.

Ground rules for every task:

- Use the glossary terms exactly in file names, identifiers, test names, step titles, workflow step names, comments and the ADR: Coach, Exercise, Stretch, Routine, Cool-down, Workout, Set, Workout outcome, Candy, Welcome gift, Unlock, Accessory, Crypt, and the spec's terms Smoke_Test, Golden_Path, Fast_Clock, Shared_Helpers, CI_Workflow, CI_Run, Smoke_Script. Never use an Avoid word (points, coins, score, XP, session, status, result, buy, purchase, item, cosmetic, skin, avatar, trainer, model, character, program, plan, playlist, move, pose, activity, training) in those places. If a needed concept has no glossary term, flag the gap instead of coining a synonym.
- Read, write and search files only with the file tools; delete files with the delete tool. Use the terminal only for npm, npx, node, uvx and git. The shell is PowerShell on Windows.
- Never run `npm run dev` or `npm run start`. The agent may run `npx tsc --noEmit`, `npx vitest --run`, `npm run build`, `npx playwright test` and `npm run test:smoke`; Playwright's `webServer` builds and serves the production Site on its own. Give whole-suite Playwright runs a long timeout (up to 1,800,000 ms).
- Never loosen a check. Do not raise the 90 s per-test timeout, add `retries`, add `.skip`, `.only` or `.fixme`, add a project filter, exclude a file or weaken an assertion to make a test pass. When a check fails, fix the code under test or the test mechanics. On a Linux-only failure unrelated to the Golden_Path, fix the test mechanics or the import (path joining, file-name case, line endings), never the rule the test protects, and note the fix under `## Comments` in the ticket.
- No app code changes: no file under `src/` is edited, and no test hook, test-only branch, `data-` attribute or environment check is added (Requirement 9.4). `playwright.config.ts` stays unchanged. No new dependency; `package-lock.json` does not change.
- ADR 0002: the CI_Workflow references no secret, defines no `env` entry at any level and asks only for `contents: read`. ADR 0003 and 0004: no task creates or edits a GLB, Still_Image or Sound_Clip.
- Every amount in the Smoke_Test comes from `welcomeGiftCandy`, `candyPerSet`, `completionBonus`, `buildSetSlots(graveyardShift)` and the Witch_Hat's Price; every visible text from the English Locale with `format` or `t`. The Smoke_Test file contains no numeric literal at all.
- Ask the user before every commit. Stage files by exact path, never with `git add -A` or `git add .`. Never push and never amend.

## Tasks

- [x] 1. Shared_Helpers for the Smoke_Test
  - [x] 1.1 Create `tests/e2e/support/navigation.ts`
    - Export `homeNavLink(page, id: SectionId)`, `routineListLink(page, routine: RoutineEntry)`, `routineStartLink(page)` and `backHomeLink(scope: Page | Locator)` exactly as the design's "Navigation helpers" section, with a local `escapeRegExp`
    - Names come from `t('home.nav.label')`, `sectionName`, `routineName`, `t('routine.detail.start')` and `t('common.backHome')`; no literal English text; a module doc comment and one doc comment per export
    - Existing specs keep their inline locators; do not refactor them
    - _Requirements: 3.1, 3.2, 3.3, 6.1, 7.1, 8.2, 8.5, 8.6_

  - [x] 1.2 Create `tests/e2e/support/page-guard.ts`
    - Export `isForeignRequest(url, siteOrigin)` (parse with `new URL`; a parse error is foreign; `data:` and `blob:` are never foreign; otherwise compare `origin`), the `PageGuard` interface with `problems(): readonly string[]` returning a copy, and `guardPage(page, baseURL)` that throws when `baseURL` is undefined and records `uncaught page error: <message>` from `pageerror` and `request to another origin: <METHOD> <url>` from `request`
    - Import only types from `@playwright/test`, so the Unit_Suite can import the module in `environment: 'node'`
    - _Requirements: 9.2, 9.3, 8.5, 8.6_

  - [x] 1.3 Add `readCandyBalance` to `tests/e2e/support/progress.ts`
    - `readCandyBalance(line: Locator): Promise<number>` waits with `expect(line).toBeVisible()`, reads `textContent`, returns the first whole number, and throws naming the text when none is found; add `expect` to the `@playwright/test` import; doc comment as in the design
    - No existing helper in the file changes
    - _Requirements: 2.3, 6.3, 8.5, 8.6_

  - [x] 1.4 Add `summaryPanel` to `tests/e2e/support/workout.ts`
    - `summaryPanel(page)` returns `page.getByRole('region', { name: en['summary.heading'], exact: true })`; its doc comment says it covers the completed-Workout heading only, not `summary.heading.ended`
    - No existing helper in the file changes
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 6.1, 8.5, 8.6_

- [x] 2. Unit_Suite tests in `tests/unit/golden-path-rules.test.ts`
  - [x] 2.1 Write the page guard examples for `isForeignRequest`
    - Create the file. With site origin `http://localhost:3100`: `http://localhost:3100/_next/static/chunk.js`, `data:image/png;base64,AAAA` and `blob:http://localhost:3100/abc` are not foreign; `https://example.com/x`, `http://localhost:3000/` (other port), `https://localhost:3100/` (other scheme) and `not a url` are foreign
    - Test names such as "a request to the Site's own origin is not a request to another origin" and "a URL that does not parse counts as a request to another origin"
    - Run `npx vitest --run tests/unit/golden-path-rules.test.ts`; these examples must pass
    - _Requirements: 9.3_

  - [x] 2.2 Write the static rules for the Smoke_Test file and the new helpers
    - Parse `tests/e2e/golden-path.spec.ts` with `ts.createSourceFile` and check every Smoke_Test rule in the design's "Static rules" list: one `test(...)` and no `describe`, `only`, `skip`, `fixme` or `describe.configure`; six `test.step` calls; one `page.goto('/')` and one `page.reload`; `page.clock.install` before `page.goto`; no `waitForTimeout`, `setTimeout`, `test.setTimeout`, `addInitScript`, `storageState`, `localStorage`, `sessionStorage` or `indexedDB` in code; no seed helper import; no numeric literal node; the required imports and helper calls; `test.use` with `reducedMotion: 'reduce'`
    - Run `findAvoidWords` from `tests/unit/support/strings-checks.ts` over comments, identifiers, the test title and step titles of the Smoke_Test, and over the comments and identifiers of `navigation.ts`, `page-guard.ts` and the parts of `progress.ts` and `workout.ts` this ticket adds
    - Give each scanner an inline fixture it must flag (for example a source text with a numeric literal, two `page.goto` calls, `waitForTimeout` and an Avoid word in a comment), so a broken scanner cannot pass by finding nothing
    - The Smoke_Test rules fail until task 4.1 lands; leave them red, do not skip them
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 1.7, 4.4, 4.5, 8.1, 8.3, 8.4, 8.6, 9.1_

  - [x] 2.3 Write the static rules for the Smoke_Script, the CI_Workflow, ADR 0005 and the docs
    - Smoke_Script: `scripts["test:smoke"]` equals `playwright test tests/e2e/golden-path.spec.ts`
    - CI_Workflow, line-based over `.github/workflows/ci.yml`: `push` with `branches` holding `'**'`; `runs-on: ubuntu-24.04`; `timeout-minutes` a whole number at most 30; a top-level `concurrency:` block with exactly `group: ${{ github.workflow }}-${{ github.ref }}` and `cancel-in-progress: true`; `permissions` exactly `contents: read`; no `env:` key; no `secrets.` expression; every `${{ … }}` expression one of `github.workflow`, `github.ref`, `failure()`, `steps.smoke.outcome`; `node-version` equals the major of `engines.node`; `cache: npm`; `npm ci`; a named step running `npx next telemetry disable` after `npm ci` and before `npm run typecheck`; `npx playwright install --with-deps chromium`; named steps running `npm run typecheck`, `npm test` and `npm run test:smoke` in that order; the upload step's `if` naming the Smoke_Script step's failure, `path: test-results/`, `retention-days: 7`; every `uses:` matching `^[\w.-]+/[\w.-]+@v\d+$`; no Avoid word in `name:` values or `#` comments
    - ADR 0005: `docs/adr/0005-ci-on-github-actions.md` exists, has one `# ` title line and exactly one non-empty paragraph naming GitHub Actions, "every push", the smoke test and the Builder step; no Avoid word
    - Docs: `readme.md` contains `](.github/workflows/ci.yml)` and `npm run test:smoke`; `.kiro/steering/tech.md` contains `npm run test:smoke`; the structure steering tree lists `.github/workflows/ci.yml` and `tests/e2e/golden-path.spec.ts`, its `docs/adr/` line says `0001–0005`, and its text names `14-golden-path-smoke-test`
    - Fixtures the CI_Workflow scanner must flag: an `env:` key, a `secrets.` expression, `runs-on: ubuntu-latest`, a missing telemetry step, a missing `concurrency` block and an unpinned `uses:`
    - Each rule fails until its file lands in tasks 3 to 7; leave them red, do not skip them
    - _Requirements: 8.6, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.11, 10.12, 10.13, 11.1, 11.2, 11.3, 11.4_

- [x] 3. The Smoke_Script
  - [x] 3.1 Add `test:smoke` to `package.json`
    - Add `"test:smoke": "playwright test tests/e2e/golden-path.spec.ts"` after `test:e2e`; change no other script, dependency or field; run `npx vitest --run tests/unit/golden-path-rules.test.ts` and confirm the Smoke_Script rule passes and the existing rule "npm scripts build and serve the Site with Next.js defaults" still passes in `npx vitest --run tests/unit/repository-rules.test.ts`
    - _Requirements: 10.7, 11.5_

- [x] 4. The Smoke_Test
  - [x] 4.1 Write `tests/e2e/golden-path.spec.ts`
    - Write the file in the shape the design fixes: module-level `graveyardShift` found by id, `slots`, `noSkippedPositions`, `fullWorkoutCandy`, `witchHat`; `test.use({ reducedMotion: 'reduce' })`; one `test(...)` named "a new visitor receives the Welcome gift, completes Graveyard Shift with the bonus and Unlocks the witch hat"; `guardPage` and `page.clock.install()` before the only `page.goto('/')`; six `test.step` blocks for Requirements 2 to 7, each ending with the guard check; the first step returns the starting balance; one `page.reload()` in the Crypt step
    - Use only the Shared_Helpers; copy none of their logic into the file
    - Run `npx vitest --run tests/unit/golden-path-rules.test.ts` and confirm every Smoke_Test rule from task 2.2 passes
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 5.1, 5.2, 5.3, 5.4, 5.5, 6.1, 6.2, 6.3, 6.4, 7.1, 7.2, 7.3, 7.4, 7.5, 8.1, 8.2, 8.3, 8.4, 8.6, 9.1, 9.2, 9.3, 9.4_

  - [x] 4.2 Run the Smoke_Test three times in both projects
    - Run `npx playwright test tests/e2e/golden-path.spec.ts` three times in a row, each run in both the `phone` and the `laptop` project, with `retries` at 0 and no project filter. All six project runs must pass within the 90 s per-test timeout
    - On a failure, read the failing step's title and the trace in `test-results/`, fix the helper or the Smoke_Test (never app code, never a loosened check) and start the three runs again from the first
    - _Requirements: 1.2, 4.5, 9.5_

- [x] 5. The CI_Workflow
  - [x] 5.1 Create `.github/workflows/ci.yml`
    - Write the exact content of the design's "CI_Workflow" section: `push` on `'**'`; `permissions: contents: read`; the workflow-level `concurrency` group `${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true`; one job on `ubuntu-24.04` with `timeout-minutes: 30`; `actions/checkout@v7`; `actions/setup-node@v7` with `node-version: 24` and `cache: npm`; `npm ci`; `npx next telemetry disable`; `npx playwright install --with-deps chromium`; Type_Check, Unit_Suite and Smoke_Script steps; the `actions/upload-artifact@v7` step for `test-results/` with `retention-days: 7` only when the Smoke_Script step failed
    - No `env:` key, no `secrets.` expression
    - Run `npx vitest --run tests/unit/golden-path-rules.test.ts` and confirm every CI_Workflow rule passes; run `npx vitest --run tests/unit/repository-rules.test.ts` and confirm "tracked files contain no secrets" still passes
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.8, 10.9, 10.11, 10.12, 10.13, 11.5_

- [x] 6. ADR 0005 and the readme
  - [x] 6.1 Write `docs/adr/0005-ci-on-github-actions.md`
    - The exact title and one paragraph from the design's "ADR 0005" section, naming the fixed Ubuntu 24.04 image, the telemetry opt-out and the cancelling of an older run of the same branch
    - Confirm the ADR 0005 rule passes and the existing rule "domain docs are committed" still finds exactly ADRs 0001–0004
    - _Requirements: 11.1, 11.5, 8.6_

  - [x] 6.2 Add the CI line to `readme.md`
    - Append the design's `## Continuous integration` section with its one line linking `.github/workflows/ci.yml` and naming `npm run test:smoke`; change nothing else in the readme
    - Confirm the readme rule passes and the existing readme link rules still pass
    - _Requirements: 11.4, 11.5_

- [x] 7. Steering updates (only after tasks 4.1, 5.1 and 6.1 have created every path the steering lists)
  - [x] 7.1 Update `.kiro/steering/structure.md`
    - Add the history sentence for ticket `14-golden-path-smoke-test` before "Tracked files in the Repository:"; add the `.github/workflows/ci.yml` entry before `.kiro/`, change the `docs/adr/` comment to `0001–0005`, and list `tests/e2e/golden-path.spec.ts` under `tests/e2e/`, in the tree format the design gives
    - List no path absent from the Repository: run `npx vitest --run tests/unit/repository-rules.test.ts` and confirm "the structure steering lists only paths that exist" passes, then confirm the structure steering rule in `tests/unit/golden-path-rules.test.ts` passes
    - _Requirements: 11.2, 11.5_

  - [x] 7.2 Update `.kiro/steering/tech.md`
    - Add `npm run test:smoke     # golden-path Smoke_Test, phone and laptop projects` after the `npx playwright test` line in the commands block, and the "**CI (ADR 0005):**" bullet from the design after the "Playwright smoke test (golden path)" bullet
    - Confirm the tech steering rule passes
    - _Requirements: 11.3_

- [x] 8. Checkpoint - Unit suite
  - Run `npx tsc --noEmit` and `npx vitest --run`. Both must exit 0 with no test skipped; every rule in `tests/unit/golden-path-rules.test.ts` and every existing Repository rule must pass. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 11.5_

- [x] 9. Checkpoint - Final verification
  - Run `npx tsc --noEmit`, `npx vitest --run`, `npm run build` and `npx playwright test` (the whole E2E_Suite, phone and laptop projects, long timeout). Never run `npm run dev`. All four must exit 0 with no test skipped and no `.only`, `.skip` or `.fixme` in any test file; the E2E_Suite must include the Smoke_Test, and every existing spec must keep passing. Fix every failure without loosening a check. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 9.5, 9.6, 11.5_

- [ ] 10. Commit locally
  - [-] 10.1 Ask the user, then commit
    - Ask the user for permission before committing. Run `git status --short` and show the list. Stage each file of this ticket by its exact path: `tests/e2e/golden-path.spec.ts`, `tests/e2e/support/navigation.ts`, `tests/e2e/support/page-guard.ts`, `tests/e2e/support/progress.ts`, `tests/e2e/support/workout.ts`, `tests/unit/golden-path-rules.test.ts`, `package.json`, `.github/workflows/ci.yml`, `docs/adr/0005-ci-on-github-actions.md`, `readme.md`, `.kiro/steering/structure.md`, `.kiro/steering/tech.md` and the files of `.kiro/specs/golden-path-smoke-test/`; never `git add -A` or `git add .`; flag any file that looks like a secret or any unexpected change (for example in `package-lock.json` or under `src/`). Commit locally with a short message such as `Add the golden-path Smoke_Test and CI on every push (ticket 14)`. Never push and never amend
    - _Requirements: 9.4, 10.3, 11.5_

- [ ] 11. First CI_Run on `main` (Builder task, done by the user, not the agent)
  - [ ] 11.1 Push, check the first CI_Run on `main` and record its URL
    - The Builder pushes the commit to `main` on GitHub, opens the Actions tab and checks that the first CI_Run on `main` that is not cancelled passes: Type_Check, Unit_Suite and the Smoke_Test in both projects. The Builder records the run URL under `## Comments` in `.scratch/spooky-coach-mvp/issues/14-golden-path-smoke-test.md`, together with any Linux-only fix made under the ground rules
    - If the CI_Run fails, the Builder downloads the `smoke-test-traces` artifact when present, and the fix goes through a new local commit (task 10.1 again) and a new push
    - The agent does not push or edit the ticket for this task; it stops and asks the user when this task is reached
    - _Requirements: 10.10, 10.13_

## Notes

- No sub-task is marked optional with `*`. The design calls nothing optional, and this ticket's requirements are themselves checks: the Smoke_Test, the static rules and the `isForeignRequest` examples are the deliverables.
- The design has no Correctness Properties section, so there are no property-based test tasks. The only new pure function, `isForeignRequest`, is covered by examples (task 2.1).
- The static rules in tasks 2.2 and 2.3 are written before the files they check and stay red until tasks 3 to 7 land. The unit checkpoint (task 8) comes after all of those tasks, so it expects every rule green.
- The steering edits (task 7) come last among the file tasks because the rule "the structure steering lists only paths that exist" fails on any listed path that is not yet in the Repository.
- Task 11.1 is the Builder's job (ADR 0004): the agent never pushes. A CI_Run cancelled by the `concurrency` group does not count as the first CI_Run on `main` (Requirement 10.10).
- Each task references specific requirements for traceability. Checkpoints ensure incremental validation.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["2.3", "3.1"] },
    { "id": 4, "tasks": ["4.1"] },
    { "id": 5, "tasks": ["4.2", "5.1", "6.1", "6.2"] },
    { "id": 6, "tasks": ["7.1", "7.2"] },
    { "id": 7, "tasks": ["10.1"] },
    { "id": 8, "tasks": ["11.1"] }
  ]
}
```
