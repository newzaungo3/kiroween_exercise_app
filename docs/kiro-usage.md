# How Kiro built Spooky Coach

Kiro wrote all the app code (ADR 0004). The Builder wrote the ideas, the tickets and the decisions, reviewed the results, and ran the 3D asset work outside this codebase. This page says what Kiro did and how, using only what is in the Repository.

## Specs

Each ticket of the MVP went through a Kiro spec in [`.kiro/specs/`](../.kiro/specs/): requirements, then design, then a task list that Kiro executed task by task.

| Spec | Ticket | What it built |
|---|---|---|
| `spooky-site-skeleton` | 01 | Static Next.js site, Home screen, theme, Vitest and Playwright harnesses |
| `exercise-page-3d-coach` | 03 | Catalog, Viewer and Exercise screens with the 3D Coach |
| `catalog-and-stretches` | 05 | Stretches, Kind partition, Routine length estimate |
| `happy-path-workout` | 06 | Workout engine, Routine screens, Workout screen |
| `skip-pause-quit` | 07 | Skip, pause, resume, auto-pause, quit and the confirm dialog |
| `candy-and-history` | 08 | Progress store, Candy balance, History screen |
| `resume-after-refresh` | 09 | Checkpoint save and restore, store migration to version 2 |
| `the-crypt` | 11 | Unlocks, Coach customisation, the Crypt screen |
| `candy-burst-and-sound` | 12 | Candy burst, bonus moment, sound, reduced-motion behaviour |
| `accessibility-pass` | 13 | Site-wide reduced motion, screen-reader announcements, audit states |
| `golden-path-smoke-test` | 14 | The smoke test and the CI workflow |
| `nice-to-have-content` | 15 | Three more Catalog entries, two more Routines, ADR 0006 |

Specs are not just a plan. Their requirements became tests, and their task lists made each change small enough to check:

- Rules with no runtime interface are enforced by static tests. For example, `tests/unit/repository-rules.test.ts` checks that the Site has no backend, no analytics, no environment variables, no secrets and no misplaced 3D files, and that `/.kiro` is never gitignored. `tests/unit/golden-path-rules.test.ts` checks the smoke test and the CI workflow for the same kind of rule.
- Catalog content is checked by one validation function, and a property test (fast-check) generates broken Catalogs to prove that exactly the broken rules are reported.
- Each scanner in those tests has a fixture it must flag, so a broken scanner cannot pass by finding nothing.
- Kiro's spec task list was also used to change shared rules safely. Ticket 15 relaxed one Catalog rule so a Routine can hold only the Cool-down. The spec updated the rule, its property test, the glossary and ADR 0006 in one pass.

## Steering

[`.kiro/steering/`](../.kiro/steering/) holds four files that Kiro reads in every session:

- `product.md`: the product, the glossary with the words to avoid, the Candy rules, the scope and what is out of scope.
- `tech.md`: the stack, the module rules (the Workout engine must not import React or storage), the cross-cutting rules and the testing approach.
- `structure.md`: the file layout and the conventions. Each ticket updates its "Current state", and a test fails if it lists a path that does not exist.
- `tools.md`: how Kiro may read files and use the terminal.

Steering is why the code and the tests use the same words everywhere (Coach, Candy, Set, Cool-down), and why no ticket added a server or a tracker.

## Skills

[`.kiro/skills/`](../.kiro/skills/) holds reusable skills for the ticket workflow: writing a spec from a conversation, splitting it into tickets, test-driven development, code review and diagnosing bugs. The tickets in `.scratch/` came from that flow.

## MCP

[`.kiro/settings/mcp.json`](../.kiro/settings/mcp.json) configures three servers:

- **Blender MCP** is how the 3D assets are made. The Coach, its Accessories and every animation clip are built by scripts in `assets/coach/` and exported as GLB files. This work happens outside the app code, as ADR 0004 says, and the app only loads the files.
- **Playwright MCP** and **Context7** are available for driving a browser and looking up current library documentation.

## Powers

The design of the Site was made with the Figma Power in Kiro. The Power is installed in Kiro itself, so it leaves no configuration in this Repository. The design board is public:
[Spooky Coach - Website Board](https://www.figma.com/design/tTlF430uTQzanGQJMdcCMV/Spooky-Coach---Website-Board), and the [screens](https://www.figma.com/design/tTlF430uTQzanGQJMdcCMV/Spooky-Coach---Website-Board?node-id=2-122) start at the "Screens" label.

The board is one page, "Spooky Coach", and it holds:

- **Color tokens:** 15 swatches (background, surface, text, orange and purple accents, the scene sky, ground and moon, and the six Coach colors). The hex values match `src/ui/theme/tokens.ts`.
- **Fonts:** Creepster for headings and Atkinson Hyperlegible for body text, the same two fonts the Site loads in `src/ui/fonts.ts`.
- **Home screen** at phone width (390) and laptop width (1440), with the moon, the Candy balance, the Coach preview and the five-entry navigation.
- **Six phone screens:** Exercises, Exercise detail (the Viewer with Front, Side and Back, play and the three speeds, and the safety message), Workout while exercising, Workout while resting, the Workout summary, and the Crypt.

The board shows the layout, the words and the colors. The 3D Coach itself is a placeholder in Figma, because the real Coach is the GLB built in Blender and drawn live in the Viewer.
## Hooks

The Repository has no hooks. Checks run in CI on GitHub Actions instead: the type check, the unit tests and the golden-path smoke test run on every push ([ADR 0005](adr/0005-ci-on-github-actions.md)).

## What this looked like in practice

- Kiro dispatched independent tasks in parallel, for example three documentation edits at once, and ran the full unit suite and the production build at each checkpoint.
- The longest check, the whole Playwright suite across a phone and a laptop project, takes about 19 minutes with two workers. It runs before merging to `main`, while CI runs only the smoke test.
- Mistakes were caught by the tests rather than by reading. When a new Stretch step used the bare words "right hand", a rule test about the Coach's own left and right failed, and the text was fixed without changing the test.
