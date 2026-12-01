# Testing

How form-guard is tested, how to run the tests, and how to add new ones.

## Quick reference

| Command | What it does |
|---|---|
| `npm test` | Unit tests once (Vitest + jsdom). Run `npm run build` first so the vanilla example test can load `dist/`; without it, that block is skipped |
| `npm run test:watch` | Re-run affected unit tests on save |
| `npm run test:coverage` | Unit tests with V8 coverage → terminal table + `coverage/index.html` |
| `npm run test:e2e` | Build, then run the **Playwright** tests in Chromium, Firefox and WebKit |
| `npm run test:e2e:ui` | The same, in Playwright's interactive UI (watch, time-travel, pick tests) |
| `npx playwright test --project=webkit` | One browser only |
| `npx playwright test -g "back button"` | Tests whose name matches |
| `npx playwright show-report` | Open the HTML report of the last run |
| `npm run serve` | Serve the repo at http://localhost:4173 to click through the examples by hand |
| `npm run check:package` | Validate what npm would publish (see [Package validation](#package-validation)) |

First time only: `npx playwright install` downloads the browsers (`--with-deps` on Linux CI also installs system libraries).

## Two layers

| | Unit (`tests/*.test.js[x]`) | End-to-end (`tests/e2e/*.spec.js`) |
|---|---|---|
| Runner | Vitest | Playwright |
| Browser | jsdom (simulated) | Real Chromium, Firefox, WebKit |
| Code under test | `src/` directly (+ `dist/` IIFE in the examples test) | Built `dist/index.iife.js` via real pages over HTTP |
| Speed | ~3 s | ~1–2 min |
| Use for | Logic: dirty state, snapshots, events, options, adapters | What jsdom can't do: native `beforeunload` dialog, focus & keyboard, CSS (visibility, dark mode), real history/back button, CSP, real link navigation |

Rule of thumb: if the bug is about **what the browser does** (focus, dialogs, styles, navigation), it needs an e2e test. Four of the bugs fixed in 1.0.1 (modal focus, anchors firing `popstate`, modal reuse during fade-out, double Back press) passed every jsdom test and were only caught by Playwright.

## Stack

- **[Vitest](https://vitest.dev)** — test runner (ESM-native, matches the source format).
- **[jsdom](https://github.com/jsdom/jsdom)** — browser DOM in Node. Configured in [`vitest.config.js`](../vitest.config.js).
- **react / react-dom / vue** (dev-only) — to render the adapters and examples. No Testing Library needed: React uses `createRoot` + `act`, Vue uses `createApp`.
- `restoreMocks: true` resets every `vi.spyOn` between tests.
- The config aliases `@oblique-code/form-guard[/react|/vue]` to `src/`, so the examples import the package exactly as users do.

## Layout

```
tests/
├── helpers.js         mount(), type(), check(), flush()
├── events.test.js     EventEmitter: on / off / once / emit / removeAllListeners
├── utils.test.js      getFieldValue per field type, isIgnored, getFields + options
├── snapshot.test.js   takeSnapshot / compareToSnapshot, added & removed fields
├── guard.test.js      FormGuard public API: dirty/clean events, setDirty, reset,
│                      required-but-empty fields + invalid submit, change→revert
│                      matrix for every field type (text…color, radio, file, multi…),
│                      submit, enable/disable/destroy, MutationObserver,
│                      addForm/removeForm, confirmLeave, beforeLeave
├── router.test.js     beforeunload, link rules (modifiers, download, anchors…),
│                      click replay, multiple guards, popstate
├── modal.test.js      ARIA wiring, confirm/cancel/overlay/Escape, focus, scroll lock,
│                      no stacking, CSP nonce
├── adapters.test.jsx  React hook + HOC, Vue composable: mount, reactivity, unmount cleanup
├── examples.test.jsx  Runs examples/vanilla.html against the BUILT IIFE bundle,
│                      and renders examples/react-example.jsx as shipped
├── styles.test.js     src/styles.css is identical to the CSS the modal injects
└── e2e/               Playwright (real browsers)
    ├── helpers.js         beforeUnloadPrompts(), typeInto(), forbidDialogs(), modal()
    ├── vanilla.spec.js    examples/vanilla.html: every field type, required/validation,
    │                      save/discard, beforeunload, modal a11y + keyboard,
    │                      backdrop, scroll lock, anchors, Ctrl-click, light/dark
    ├── navigation.spec.js SPA router (click replay, no reload), back/forward,
    │                      multiple guards, CSP nonce
    ├── a11y.spec.js       axe-core WCAG 2.0–2.2 A/AA audit: modal (light/dark,
    │                      hover/focus states), aria-modal tree, example page
    └── fixtures/          spa.html · multi.html · csp.html (served with a CSP header)
```

The e2e pages are served by [`scripts/serve.js`](../scripts/serve.js), which Playwright starts automatically ([`playwright.config.js`](../playwright.config.js)). Unknown paths return an "Other page" so link tests have somewhere to land.

If you change an example, its test must still pass. If you change the API, update the example **and** its test.

One test file per source module. Test the **public behaviour** (what a user of the library sees), not private fields, unless there is no public way to observe it.

## Writing a test

```js
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createFormGuard } from '../src/index.js';
import { mount, type } from './helpers.js';

let guard;
afterEach(() => { guard?.destroy(); document.body.innerHTML = ''; });

it('emits dirty when a field changes', () => {
  mount(`<form id="f"><input name="a" value="x"></form>`);
  const onDirty = vi.fn();
  guard = createFormGuard('#f', { onDirty });

  type(document.querySelector('[name=a]'), 'y');

  expect(onDirty).toHaveBeenCalledTimes(1);
});
```

Rules that keep the suite reliable:

1. **Always `destroy()` the guard in `afterEach`.** Guards share one set of `window`/`document` listeners that stays attached while any guard is alive, so a leaked guard will intercept events in later tests.
2. **Use `modal: false` + `vi.spyOn(window, 'confirm')`** when testing leave logic. Test the modal itself only in `modal.test.js`.
3. **Fire real events** (`input`, `change`, `submit`) — the guard reacts to events, not to `.value` assignments alone. `type()` and `check()` do this.
4. **MutationObserver is async.** `await flush()` after adding/removing DOM nodes.
5. **Reset global state you touch** (e.g. `document.body.style.overflow`).
6. **jsdom can't navigate.** A click on a link that isn't cancelled logs "Not implemented: navigation". `router.test.js` cancels clicks at `window` level. Copy that pattern if you add link tests.
7. **React:** set `globalThis.IS_REACT_ACT_ENVIRONMENT = true` and wrap renders and events that change state in `act()`.

## Writing an e2e test

```js
import { test, expect } from '@playwright/test';
import { VANILLA, typeInto, beforeUnloadPrompts, modal } from './helpers.js';

test('dirty form prompts on refresh', async ({ page }) => {
  await page.goto(VANILLA);
  await typeInto(page, '#first-name', 'x');           // real keystrokes
  expect(await beforeUnloadPrompts(page)).toBe(true);
});
```

Things that are easy to get wrong:

1. **Browsers only show the `beforeunload` dialog after real user input** ("sticky activation"). Use `typeInto()` (click + keyboard), not `fill()`, before checking it.
2. **Check the native dialog with `beforeUnloadPrompts(page)`.** It closes the page with `runBeforeUnload` and reports whether the dialog appeared. Don't use `page.reload()`: it hangs if the dialog is dismissed.
3. **Use `forbidDialogs(page)` to prove that *no* native dialog appeared**, e.g. no second prompt after "Leave".
4. **Wait for the modal to be gone** (`toHaveCount(0)`) before triggering the next prompt. It fades out for about 220 ms.
5. **Prefer role and name locators** (`getByRole('button', { name: 'Stay' })`). They double as accessibility checks.
6. **Anything that must survive navigation** (e.g. which guards emitted `leave`) goes in `sessionStorage`. The "Other page" is same-origin, so it can read it.
7. **New fixture pages go in `tests/e2e/fixtures/`.** For custom response headers, add the path to `HEADERS` in `scripts/serve.js`.

## Accessibility audit

[`tests/e2e/a11y.spec.js`](../tests/e2e/a11y.spec.js) runs [axe-core](https://github.com/dequelabs/axe-core) through `@axe-core/playwright` against the **open** modal, in every browser:

- tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` (names, roles, ARIA, colour contrast…)
- light **and** dark colour scheme
- each button in its hover + focus state (contrast changes on hover)
- after the fade-in finishes, so contrast is measured at full opacity

Failures print the rule, impact, element and measured contrast ratio. The first run caught the "Leave" button at 3.76:1, fixed to 4.83:1.

axe finds about half of real-world accessibility problems. It can't judge whether focus order *makes sense* or what a screen reader actually announces. That's what the keyboard tests in `vanilla.spec.js` and the manual screen-reader item in the QA checklist are for.

If you change `--fg-*` colours in `src/modal.js`, regenerate `src/styles.css` to match (`tests/styles.test.js` enforces it) and run `npm run test:e2e`.

## Package validation

`npm run check:package` builds, then checks what `npm publish` would upload:

| Tool | Catches |
|---|---|
| [publint](https://publint.dev) (`--strict`) | broken `exports`/`main`/`types` paths, wrong module formats, missing files |
| [arethetypeswrong](https://arethetypeswrong.github.io) | TypeScript resolving the wrong types for `import` vs `require`, or under `node10` / `node16` / `bundler` resolution |
| [`scripts/smoke-package.js`](../scripts/smoke-package.js) | Runs `npm pack`, installs the tarball into a temp project, and checks ESM `import` + CJS `require` of `.`, `/react`, `/vue`, that `/styles.css` (and legacy `/src/styles.css`) resolve to the real stylesheet, that the IIFE bundle and all `.d.ts`/`.d.cts` files ship, and that raw `src/*.js` does **not** |

It runs in CI and automatically in `prepublishOnly`. To eyeball the file list: `npm pack --dry-run`.

## Known bugs are tests too

When you confirm a bug but aren't fixing it yet, write it as `it.fails(...)`, with a comment linking to [ROADMAP.md](ROADMAP.md). It **passes while the bug exists** and **fails once it is fixed**. At that point, change `it.fails` to `it`, and the test guards against the bug coming back.

No bugs are tracked this way at the moment. The four that were (clean-form `beforeunload`, clean-form link hijack, `reset()` emitting `clean`, `removeForm()` dirty state) are fixed in 1.0.1, and their tests are now normal regression tests.

## Coverage

Current (`npm run test:coverage`): **98 % lines, 87 % branches** overall.

| Module | Lines |
|---|---|
| events, index, snapshot, react, vue | 100 % |
| guard | 99 % |
| router | 98 % |
| utils | 98 % |
| modal | 92 % |
| observer | 89 % (the no-MutationObserver fallback) |

Target for new code: **≥ 90 % lines** on core modules. Don't chase 100 %; cover behaviour users rely on.

## Not covered yet (planned)

| Gap | Plan |
|---|---|
| Vue example SFC | Rendering needs `@vitejs/plugin-vue` + `vue-router`. For now it's only compile-checked by hand with `vue/compiler-sfc` |
| React / Vue in a real browser | e2e covers the vanilla bundle and a hand-written SPA router. Add a Vite-built React Router / Vue Router fixture to e2e |
| Mobile | Add Playwright `devices['iPhone 15']` / `['Pixel 7']` projects (touch, mobile back gesture) |
| Screen reader output | Playwright checks roles, names and focus; real announcements need manual testing (VoiceOver / NVDA) |
| ESM / CJS bundles | The IIFE bundle is covered by the examples test. Also import `dist/index.esm.js` and `require('dist/index.cjs')` to catch `exports` mistakes |
| Type declarations | `tsc --noEmit` over a `tests/types.test-d.ts` file (or `vitest --typecheck`) |

## Manual QA checklist (before a release)

Most of this is automated by `npm run test:e2e`. Do it by hand for major releases, on real devices (mobile Safari, Samsung Internet) and with a screen reader. Run `npm run serve`, then open http://localhost:4173/examples/vanilla.html:

- [ ] Edit a field → refresh → browser "Leave site?" dialog appears
- [ ] Revert the edit → refresh → **no** dialog
- [ ] Edit → click an internal link → modal appears; **Stay** keeps you, **Leave** navigates (and **no** second browser dialog)
- [ ] Edit → Ctrl/Cmd-click the internal link → opens in a new tab with no prompt
- [ ] Edit → click "In-page anchor" → scrolls, no prompt
- [ ] Type in the empty required **Company** → dirty; clear it → clean
- [ ] Edit something, leave Company empty, **Save** → browser validation messages, status says "not saved", leaving still prompts
- [ ] Fill Company + pick a Plan, **Save** → clean
- [ ] Change each field under "More field types" (number, date, radio, range, colour, file, multi-select) → dirty each time
- [ ] Edit → "Discard changes" → status returns to "No unsaved changes"
- [ ] Save → edit → "Discard changes" → fields return to the **saved** values
- [ ] Modal: Tab cycles inside, Esc = Stay, focus returns to the field afterwards
- [ ] Back button while dirty → prompt; while clean → navigates normally
- [ ] Dark mode (OS setting) → modal uses dark colours
- [ ] Screen reader announces the dialog title and description

## CI

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every push to `main` and every PR.

**e2e job:** one parallel job per browser (Chromium, Firefox, WebKit). It installs that browser with `--with-deps`, builds, and runs `playwright test --project=<browser>`. CI retries a failing test twice. On failure, the HTML report and traces are uploaded as an artifact (`playwright-report-<browser>`); open a trace with `npx playwright show-trace <trace.zip>`.

**test job**, on Node 20 / 22 / 24:
`npm ci` → `npm run build` → `npm run test:coverage` → `npm run size` (fails if any bundle > 6 KB gzipped). The build runs first so the examples test exercises the real bundle.
