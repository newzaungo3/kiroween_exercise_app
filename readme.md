# Spooky Coach

A Halloween-themed, phone-first fitness website. A 3D skeleton Coach demonstrates every Exercise and Stretch. You can rotate the Coach, jump to the front, side and back views, pause it and slow it down. Then you follow a guided Routine, confirm each Set yourself, earn Candy and spend it in the Crypt to Unlock Coach colors and Accessories.

Built for Kiroween 2026, Costume Contest category.

## What you can do

- Browse 5 Exercises and 3 Stretches, each demonstrated by the Coach with written steps, cues and safety notes.
- Run one of 3 Routines: "Graveyard Shift" (about 10 minutes), "Witching Hour" (about 13 minutes) and "Moonlight Stretch" (about 4 minutes, Stretches only). Every Routine ends with a Cool-down.
- Confirm or skip each Set, pause, resume or quit. The Workout pauses itself when the tab is hidden, and offers Resume or Discard after a refresh.
- Earn 1 Candy per confirmed Set, plus 5 when every Set is confirmed. A new visitor gets a Welcome gift of 15 Candy.
- Spend Candy in the Crypt on Coach colors and Accessories (glowing eyes, witch hat, pumpkin head). The Coach wears them everywhere, including in Workouts.
- Read your Workout history on the History screen.

The Coach cannot see you or check your form. The app says so before your first Workout and on every Exercise page.

## No backend

The Site is static. There is no server, no account, no analytics and no secret. Your Candy, Unlocks, customisation, history and settings live in your browser's `localStorage` only, so clearing browser data or switching device starts you fresh. See [ADR 0002](docs/adr/0002-no-backend-browser-storage.md).

## Run it locally

You need Node.js 24.

```
npm install
npm run dev          # http://localhost:3000
```

Other scripts:

```
npm run build        # production build
npm run typecheck    # tsc --noEmit
npm test             # unit tests (Vitest)
npm run test:smoke   # golden-path smoke test (Playwright, phone and laptop)
npm run test:e2e     # the whole Playwright suite
```

Playwright needs its browser once: `npx playwright install chromium`.

## How it is built

- Next.js and TypeScript in strict mode, React Three Fiber on Three.js for the Coach.
- The Workout engine and the Progress store are pure TypeScript with no React, so most rules are tested without a browser.
- All user-facing text comes from one Strings module, so another language can be added later.
- The decisions behind the build are in [docs/adr/](docs/adr/), and the domain terms are in [CONTEXT.md](CONTEXT.md).
- The design board is in [Figma](https://www.figma.com/design/tTlF430uTQzanGQJMdcCMV/Spooky-Coach---Website-Board), with the [screens](https://www.figma.com/design/tTlF430uTQzanGQJMdcCMV/Spooky-Coach---Website-Board?node-id=2-122) for the phone layout.
- How Kiro was used is written up in [docs/kiro-usage.md](docs/kiro-usage.md).

## Licence and credits

The code, the Coach and its animations are original and released under the [MIT licence](LICENSE). The Coach is built by code in Blender, and its sources and rebuild steps are in [assets/coach/README.md](assets/coach/README.md).
## Sound effects

The two sound effects of the Workout screen are CC0 and free to redistribute. Their titles, authors and sources are listed in [assets/sounds/README.md](assets/sounds/README.md). The Site plays no music.

## Accessibility check

The steps for checking the Site with a screen reader on a real phone, and the recorded outcomes, are in [docs/accessibility-check.md](docs/accessibility-check.md).

## Continuous integration

Every push runs the type check, the unit tests and the golden-path smoke test on GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)); run the smoke test locally with `npm run test:smoke`.
