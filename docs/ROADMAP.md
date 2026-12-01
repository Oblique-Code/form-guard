# Roadmap

What's planned for the next versions of form-guard. Versions follow [RELEASING.md](RELEASING.md): fixes → patch, new features → minor, breaking changes → major.

---

## v1.0.1: Bug fixes ✅ done (unreleased)

All 10 planned fixes, plus 3 more found along the way (`addForm()` lost dirty state, native form reset was ignored, `popstate` went back two steps), are implemented, with regression tests. See [CHANGELOG › Unreleased](../CHANGELOG.md#unreleased). Ship with `npm version patch` ([RELEASING.md](RELEASING.md)).

**Known limitation, still open:** the `popstate` handler can't stop an SPA router that also listens to `popstate`. The router may render the next page before the prompt is answered. For SPAs, use the router's own guard (`onBeforeRouteLeave`, `useBlocker`, and so on) together with `confirmLeave()`. v1.1 adds router helpers and an option to turn off DOM interception; v1.2 moves to the Navigation API.

---

## v1.1: Framework ergonomics (minor)

| Feature | Why |
|---|---|
| **A reactive `isDirty` in the React hook.** Return a boolean state value (via `useSyncExternalStore`) next to the current function. | Today `{isDirty() && …}` never re-renders, which is the most common thing people will try. |
| **React hook follows ref changes.** Re-attach when `ref.current` changes (conditionally rendered forms). | The hook currently binds once, on mount only. |
| **Router helpers** in sub-path exports: `form-guard/next` (App Router), `form-guard/react-router` (wraps `useBlocker`), `form-guard/vue-router` (wraps `onBeforeRouteLeave`). | Router integration is the hardest part to get right, and the README examples are hand-rolled. |
| **`interceptLinks` option** (`true` / `false` / `'same-origin'`). | Lets SPA users switch off the DOM link hijack and rely on their router. |
| **`guard.getChanges()`**, which returns `[{ field, name, from, to }]`. | Highlight changed fields, build "you changed 3 fields" summaries, send diffs only. |
| **`dirtyClass` option**, which adds a class to changed fields and the form. | Visual feedback with no extra code. |
| **`guard.once()`**. | The emitter already supports it; it just isn't exposed. |
| **Custom modal renderer**: `modal: (opts) => Promise<boolean>`. | Use your own design-system dialog (shadcn, Vuetify, Bootstrap). |
| **`compare` option**: a custom equality function, or `trimWhitespace: true`. | Skip false positives such as trailing spaces or number formatting. |

## v1.2: Data safety (minor)

| Feature | Why |
|---|---|
| **Draft persistence**: `persist: { key, storage: localStorage }` saves dirty values and offers to restore them on the next visit. | Protects against crashes, expired sessions and closed laptops, which is the logical next step after "warn before leaving". |
| **Navigation API support.** Use `navigation.addEventListener('navigate')` where it's available (Chromium). | Cleaner, cancellable interception of all same-document navigations, without the `popstate` workarounds. |
| **Laravel / server-rendered helpers** for Livewire, Inertia and Turbo/Hotwire. | These are core audiences listed in the package keywords. |
| **Modal i18n presets**: `modalOptions: { locale: 'de' }`. | Saves every non-English user from writing the same four strings. |

## v2.0: Breaking cleanup (major)

| Change | Why |
|---|---|
| Build the modal on the native `<dialog>` element, with `inert` on the background. | Focus trapping and screen-reader behaviour come from the browser instead of hand-written code. |
| Make link interception opt-in by default (`interceptLinks: false`). | Safer for SPAs, which are most modern apps. |
| Add a `cspNonce` option and stop guessing the nonce from the page. | Explicit beats implicit; 1.0.1 only auto-detects. |
| Stop auto-injecting CSS. The user imports `form-guard/styles.css`, or opts in with `injectStyles: true`. | Fixes CSP problems and is friendlier to SSR. |
| Drop the `withFormGuard` HOC. | Hooks cover it. |

## Later / ideas

- More adapters: Svelte (`use:formGuard` action), Angular (`CanDeactivate` guard), Alpine.js (`x-form-guard` directive), Web Component (`<form-guard>`).
- Debounce dirty checks for very large forms (1,000+ fields).
- A devtools `debug: true` mode that logs why the form is considered dirty.

---

## Documentation to add

| Doc | Content |
|---|---|
| **Docs site** (VitePress on GitHub Pages) | Live demo, a playground, one page per framework, and API pages generated from `types/*.d.ts` (TypeDoc). |
| **Recipes** | Multi-step wizards, forms in modals or tabs, AJAX save + `reset()`, autosave, file uploads, rich editors (Tiptap, Lexical, CKEditor 5). |
| **Troubleshooting / FAQ** | "Why does my clean form prompt?", custom text in the browser dialog (it can't be changed), iframes, Safari's bfcache, mobile back gestures. |
| **Migration guides** | 1.x → 2.0. Also coming from `react-beforeunload`, `vue-unsaved-changes-dialog` or `are-you-sure.js`. |
| **Accessibility statement** | What the modal guarantees: focus order, ARIA, contrast in both themes, reduced motion. |
| **CONTRIBUTING.md** | Setup, test rules ([TESTING.md](TESTING.md)), commit style, how to add a changelog entry. |
| **SECURITY.md** | How to report vulnerabilities. |
| **Issue / PR templates** | A bug report template that asks for browser, framework, router and a minimal reproduction. |

## Testing to add

Playwright e2e in Chromium, Firefox and WebKit is in place. Still open (see [TESTING.md › Not covered yet](TESTING.md#not-covered-yet-planned)): React/Vue router fixtures in e2e, mobile device projects, the ESM/CJS bundles, and type tests.
