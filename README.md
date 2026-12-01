# @oblique-code/form-guard

> Protect users from losing unsaved form data. Lightweight, zero-dependency, framework-agnostic.

[![npm version](https://img.shields.io/npm/v/@oblique-code/form-guard.svg)](https://www.npmjs.com/package/@oblique-code/form-guard)
[![bundle size](https://img.shields.io/bundlephobia/minzip/@oblique-code/form-guard)](https://bundlephobia.com/package/@oblique-code/form-guard)
[![license](https://img.shields.io/npm/l/@oblique-code/form-guard)](LICENSE)

---

## Features

- 🛡️ **Prevents accidental data loss** — browser refresh, tab close, back button, internal links
- ⚡ **Zero dependencies** — no lodash, no axios, nothing
- 🪶 **< 6 KB gzipped** — tree-shakeable ESM
- ♿ **Accessible by default** — ARIA dialog, focus trap, ESC, keyboard navigation, screen reader support
- 🌙 **Dark mode** — auto-detected via `prefers-color-scheme`
- 🧩 **Framework adapters** — React hook, Vue 3 composable, plus vanilla/CDN
- 🔁 **Dynamic forms** — MutationObserver tracks added/removed fields automatically
- 📝 **Rich editor support** — manual `setDirty()` for TinyMCE, Quill, CKEditor, Tiptap
- 🔒 **SPA navigation** — `confirmLeave()` for programmatic router integration
- 🎨 **Customisable modal** — swap text, button classes, or disable in favour of `window.confirm()`

---

## Installation

```bash
npm install @oblique-code/form-guard
# or
yarn add @oblique-code/form-guard
# or
pnpm add @oblique-code/form-guard
```

---

## Quick Start

### Vanilla JavaScript / ESM

```js
import { createFormGuard } from '@oblique-code/form-guard';

const guard = createFormGuard('#profile-form');
```

### React

```jsx
import { useRef, useState } from 'react';
import { useFormGuard } from '@oblique-code/form-guard/react';

function ProfileForm() {
  const formRef = useRef(null);
  const [dirty, setDirty] = useState(false);
  const { reset } = useFormGuard(formRef, {
    onDirty: () => setDirty(true),
    onClean: () => setDirty(false),
  });

  return (
    <form ref={formRef} onSubmit={() => reset()}>
      {dirty && <p>Unsaved changes!</p>}
      <input name="name" defaultValue="Jane" />
      <button type="submit">Save</button>
    </form>
  );
}
```

### Vue 3

```vue
<script setup>
import { ref } from 'vue';
import { useFormGuard } from '@oblique-code/form-guard/vue';

const formRef = ref(null);
const { isDirty, reset } = useFormGuard(formRef, { modal: true });
</script>

<template>
  <form ref="formRef" @submit.prevent="reset">
    <span v-if="isDirty">Unsaved changes!</span>
    <input name="name" value="Jane" />
    <button type="submit">Save</button>
  </form>
</template>
```

### CDN / Script Tag (no npm)

```html
<script src="https://cdn.jsdelivr.net/npm/@oblique-code/form-guard/dist/index.iife.js"></script>
<script>
  const { createFormGuard } = FormGuard;
  createFormGuard('#my-form');
</script>
```

---

## API Reference

### `createFormGuard(target, options?)`

Factory function. Returns a `FormGuard` instance.

| Param | Type | Description |
|-------|------|-------------|
| `target` | `string \| HTMLElement \| Array<string \| HTMLElement>` | CSS selector, element, or array of either |
| `options` | `FormGuardOptions` | See [Options](#options) |

```js
// Single form
const guard = createFormGuard('#my-form');

// Multiple forms
const guard = createFormGuard(['#billing-form', '#address-form']);

// DOM element
const guard = createFormGuard(document.getElementById('my-form'));
```

---

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `message` | `string` | `'You have unsaved changes…'` | Native browser confirm message (when `modal: false`) |
| `modal` | `boolean` | `true` | Use built-in accessible modal |
| `detectFiles` | `boolean` | `true` | Track `<input type="file">` changes |
| `detectContentEditable` | `boolean` | `false` | Track `[contenteditable]` elements (`""`, `"true"`, `"plaintext-only"`) |
| `detectDisabledFields` | `boolean` | `false` | Track disabled fields |
| `ignoreHiddenFields` | `boolean` | `false` | Skip hidden (`type="hidden"` / `display:none`) fields |
| `observeMutations` | `boolean` | `true` | Watch for dynamically added/removed fields |
| `modalOptions` | `ModalOptions` | See below | Customise modal text and buttons |
| `onDirty` | `() => void` | `null` | Callback when form becomes dirty |
| `onClean` | `() => void` | `null` | Callback when form returns to clean |
| `onBeforeLeave` | `(e) => void` | `null` | Callback before leave prompt (call `e.preventDefault()` to cancel) |
| `onLeave` | `() => void` | `null` | Callback after user confirms leaving |

#### `modalOptions`

| Option | Type | Default |
|--------|------|---------|
| `title` | `string` | `'Unsaved Changes'` |
| `description` | `string` | `'You have unsaved changes. Are you sure you want to leave?'` |
| `confirmText` | `string` | `'Leave'` |
| `cancelText` | `string` | `'Stay'` |
| `confirmClass` | `string` | `''` |
| `cancelClass` | `string` | `''` |

---

### Instance Methods

#### State

```js
guard.isDirty()          // boolean — is form dirty?
guard.setDirty(true)     // manually mark dirty (rich editors)
guard.setDirty(false)    // manually mark clean (re-evaluates field state)
guard.reset()            // mark clean + re-snapshot current values (call after save)
```

#### Lifecycle

```js
guard.enable()    // re-enable after disable() (called automatically on construction)
guard.disable()   // temporarily pause — removes all listeners
guard.destroy()   // permanently destroy — call on component unmount
```

#### Events

```js
guard.on('dirty',       () => { /* form became dirty */ })
guard.on('clean',       () => { /* form returned to clean */ })
guard.on('beforeLeave', (e) => { e.preventDefault(); /* block navigation */ })
guard.on('leave',       () => { /* user confirmed leave */ })

guard.off('dirty', myHandler) // remove listener
```

#### Dynamic Forms

```js
guard.addForm('#new-section')        // add a form to be guarded
guard.removeForm('#removed-section') // stop guarding a specific form
```

#### SPA Router Integration

```js
const allowed = await guard.confirmLeave();
// true  → navigation is allowed (form is clean, or user confirmed)
// false → navigation was blocked (user chose to stay)
```

---

## Framework Integration

### Next.js (App Router)

```jsx
'use client';
import { useRef } from 'react';
import { useFormGuard } from '@oblique-code/form-guard/react';

export default function EditPage() {
  const formRef = useRef(null);
  useFormGuard(formRef, { modal: true });

  return <form ref={formRef}>...</form>;
  // beforeunload and <Link> clicks are handled automatically: after the user
  // confirms, the click is replayed so Next.js still navigates client-side.
  // For programmatic router.push, call guard.current.confirmLeave() first.
}
```

### Next.js (Pages Router)

```jsx
import { useRouter } from 'next/router';
import { useRef, useEffect } from 'react';
import { useFormGuard } from '@oblique-code/form-guard/react';

export default function EditPage() {
  const router  = useRouter();
  const formRef = useRef(null);
  const { guard } = useFormGuard(formRef, { modal: true });

  useEffect(() => {
    let bypass = false;
    // routeChangeStart can only cancel synchronously (by throwing), so abort
    // first, ask the user, then re-navigate if they confirm.
    const handler = (url) => {
      if (bypass || !guard.current?.isDirty()) return;
      guard.current.confirmLeave().then(ok => {
        if (ok) { bypass = true; router.push(url); }
      });
      router.events.emit('routeChangeError');
      throw 'Navigation cancelled by form-guard';
    };
    router.events.on('routeChangeStart', handler);
    return () => router.events.off('routeChangeStart', handler);
  }, []);

  return <form ref={formRef}>...</form>;
}
```

### Vue Router

```js
import { ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { useFormGuard } from '@oblique-code/form-guard/vue';

const formRef = ref(null);
const { guard } = useFormGuard(formRef, { modal: true });

// Scoped to this component — removed automatically on unmount
onBeforeRouteLeave(() => guard.value?.confirmLeave() ?? true);
```

### Laravel Blade / WordPress / Plain HTML

```html
<script src="https://cdn.jsdelivr.net/npm/@oblique-code/form-guard/dist/index.iife.js"></script>
<script>
  const guard = FormGuard.createFormGuard('#my-form', {
    modal: true,
    onDirty()  { document.title = '● ' + document.title; },
    onClean()  { document.title = document.title.replace('● ', ''); },
  });
</script>
```

---

## React & Vue Adapters: What to Know

The adapters are thin wrappers: they create a `FormGuard` when the component mounts and `destroy()` it on unmount. Everything else (dirty tracking, prompts, link and back-button handling) is the core library.

| | React `useFormGuard` | Vue `useFormGuard` |
|---|---|---|
| Target | `ref`, CSS selector, or element | template `ref`, CSS selector, or element |
| Dirty state for rendering | `isDirty()` is a **plain function**, so reading it in JSX does **not** re-render. Mirror it with `onDirty` / `onClean` + `useState` (see Quick Start) | `isDirty` is a **reactive `ref`**, so use it directly in templates |
| `guard` | `guardRef.current` (`null` before mount / after unmount) | `guard.value` (`null` before mount / after unmount) |
| Cleanup | automatic on unmount | automatic on unmount |
| SSR (Next.js, Nuxt) | safe: nothing touches the DOM until mount | safe: nothing touches the DOM until mount |

**Current limitations (planned for v1.1, see [ROADMAP](docs/ROADMAP.md)):**

- **Bound once, on mount.** The target and options are read when the component mounts. If the `<form>` renders conditionally *after* mount, or the ref later points at a different element, the hook won't follow. Render the form together with the component that calls the hook, or give it a `key` to remount.
- **Options are captured at mount.** Callbacks like `onDirty` must not depend on changing state (state setters are fine).
- **No router helpers yet.** Wire your router's leave guard to `confirmLeave()` yourself (Next.js, Vue Router examples above). DOM link clicks are handled automatically, and the click is replayed after confirmation so client-side routing still works.
- **Back/forward in SPAs.** The browser can't cancel `popstate` before your router reacts, so the router may render the next route while the prompt is open. Use the router's own guard (`onBeforeRouteLeave`, React Router's `useBlocker`) together with `confirmLeave()` for reliable blocking.
- **`withFormGuard` HOC** exists for class components. Prefer the hook; the HOC is planned for removal in 2.0.

**How they're tested:**

| Layer | What runs | Covers |
|---|---|---|
| Unit (Vitest + jsdom) | React 18 and Vue 3 adapters directly, plus `examples/react-example.jsx` rendered as shipped | mount/unmount cleanup, ref and selector targets, HOC props, Vue reactive `isDirty` / `setDirty` / `reset`, the example's banner + validation flow |
| Browser (Playwright: Chromium, Firefox, WebKit) | the core bundle in real pages, including a minimal client-side router fixture | link replay without reload, back/forward, native dialogs, focus, accessibility |
| **Not yet tested** | the adapters inside a real browser with **Next.js, React Router, Vue Router or Nuxt**; React 19; Vue example rendered (only compile-checked) | see [docs/TESTING.md](docs/TESTING.md#not-covered-yet-planned) |

If you hit a framework-specific problem, please open an issue with your framework, router and their versions.

---

## Ignore Fields

Exclude any field (or container of fields) from dirty tracking:

```html
<!-- Single field -->
<input type="text" name="search" data-form-guard-ignore />

<!-- Entire section -->
<div data-form-guard-ignore>
  <input name="internal-filter" />
  <select name="sort-order">...</select>
</div>
```

---

## What Gets Intercepted

| Navigation | Behaviour while dirty |
|---|---|
| Refresh, tab close, typing a new URL, external links | Browser's native "Leave site?" dialog |
| Same-origin link click | Modal (or `window.confirm`). On **Leave**, the click is replayed so your router navigates normally |
| Back / forward within the page's history | Prompt; on **Leave** it continues to where the user was going |
| Ctrl/Cmd/Shift-click, middle-click, `target="_blank"`, `download`, `#anchors`, `mailto:` / `tel:` | Never intercepted |
| Anything while the form is **clean** | Never intercepted |

Once the user chooses **Leave**, the guard stays quiet (no second dialog) until they edit again. Several guards on one page show a single prompt.

> **SPAs:** browser back/forward can't be cancelled before your router reacts. Use your router's leave guard (e.g. Vue's `onBeforeRouteLeave`) together with `confirmLeave()`, as shown above.

---

## Saving & Resetting

```js
// After an AJAX save: current values become the new "clean" baseline
await api.save(data);
guard.reset();
```

**Submitting the form resets the guard automatically, but only when the form is valid.** With `novalidate` or JS validation, `submit` still fires when a `required` field is empty or a value is invalid (`type="email"`, `pattern`, `min`…). In that case the guard stays dirty and the user is still warned before leaving. Validity is read silently (no `invalid` events), so your own error UI isn't triggered.

```js
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!form.checkValidity()) return form.reportValidity(); // guard stays dirty
  await save();
  guard.reset();
});
```

A required field that **starts empty** is tracked like any other: typing makes the form dirty, and clearing it again makes it clean.

A native `<button type="reset">` (or `form.reset()`) is detected: the guard returns to clean once the browser restores the values. Note that a native reset restores the values **in the HTML**. After an AJAX save, update `defaultValue` / `defaultChecked` / `defaultSelected` if "reset" should go back to the saved data. See `examples/vanilla.html`.

---

## Rich Editor Support

For editors that manage their own DOM (TinyMCE, Quill, CKEditor, Tiptap):

```js
// TinyMCE
tinymce.init({
  selector: '#editor',
  setup(ed) {
    ed.on('input', () => guard.setDirty(true));
  }
});

// Quill
const quill = new Quill('#editor');
quill.on('text-change', () => guard.setDirty(true));

// Reset after save
async function save() {
  await apiSave();
  guard.reset(); // ← clears dirty state
}
```

---

## Customise Modal Styles

The modal uses CSS custom properties. Override them in your stylesheet:

```css
:root {
  --fg-confirm-bg:      #7c3aed;   /* change confirm button colour */
  --fg-confirm-hover:   #6d28d9;
  --fg-radius:          20px;       /* rounder dialog */
  --fg-font:            'Inter', sans-serif;
}
```

The modal injects its own CSS the first time it opens, so nothing needs importing. To ship it as a static file instead (for a CSP without nonces, or to keep everything in your CSS bundle), import the minified stylesheet:

```js
import '@oblique-code/form-guard/styles.css';   // → dist/styles.css
```

```html
<!-- CDN / no build step -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@oblique-code/form-guard/dist/styles.css">
```

The old path `@oblique-code/form-guard/src/styles.css` (from 1.0.0) still works and points at the same file. The package marks `*.css` as a side effect, so bundlers keep the import.

**Content-Security-Policy:** if your CSP uses `style-src 'nonce-…'`, form-guard copies the nonce from an existing `<script nonce>` or `<style nonce>` on the page onto its injected `<style>`. If your CSP blocks inline styles and there's no nonce on the page, link `dist/styles.css` as shown above. The modal will be fully styled; the browser may still log one blocked-style warning when the modal first tries to inject.

**Accessibility:** the default colours meet WCAG 2.2 AA contrast in light and dark mode, checked by axe-core in CI. If you override `--fg-*` colours, keep text at **4.5:1** or more against its background.

---

## Browser Support

Chrome · Edge · Firefox · Safari · Mobile Safari · Samsung Internet

Requires: `MutationObserver`, `Promise`, `URL` (all widely supported). No polyfills needed for modern browsers.

Automated end-to-end tests run on every change in **Chromium, Firefox and WebKit** (desktop). Mobile browsers are supported but are currently checked by hand only.

---

## TypeScript

Full type declarations are included. No `@types/` package needed. They work for ESM (`import`) and CommonJS (`require`), and with every `moduleResolution` setting (`bundler`, `node16`/`nodenext`, legacy `node`). This is checked with [arethetypeswrong](https://arethetypeswrong.github.io) before each release.

```ts
import { createFormGuard, FormGuard, FormGuardOptions } from '@oblique-code/form-guard';
```

---

## Bundle Size

Measured with `npm run size`:

| File | Minified | Gzipped |
|------|-----|---------|
| `dist/index.esm.js` | 15.2 KB | 5.3 KB |
| `dist/index.iife.js` | 15.2 KB | 5.3 KB |
| `dist/react.esm.js` | 15.7 KB | 5.5 KB |
| `dist/vue.esm.js` | 15.7 KB | 5.5 KB |
| `dist/styles.css` (optional) | 3.1 KB | 1.2 KB |

CI fails if any bundle exceeds 6 KB gzipped.

---

## Download (no npm)

Every [GitHub release](https://github.com/oblique-code/form-guard/releases) has a versioned ZIP (`form-guard-vX.Y.Z.zip`) with the built files, types, CSS and examples, plus a `.sha256` checksum. Unzip and include `dist/index.iife.js`.

---

## Documentation

- [CHANGELOG](CHANGELOG.md) — what changed in each version
- [Testing](docs/TESTING.md) — running and writing tests, coverage, manual QA checklist
- [Releasing](docs/RELEASING.md) — versioning rules, release steps, the release ZIP
- [Roadmap](docs/ROADMAP.md) — known issues and planned features

---

## Development

```bash
npm install
npm test              # unit tests (Vitest + jsdom)
npm run test:coverage # with coverage report
npm run test:e2e      # real-browser tests + axe accessibility audit (Playwright: Chromium, Firefox, WebKit)
npm run check:package # validate the npm package (publint, arethetypeswrong, install smoke test)
npm run serve         # try the examples → http://localhost:4173/examples/vanilla.html
npm run build         # build dist/
npm run size          # check bundle size budget
npm run release:zip   # build releases/form-guard-vX.Y.Z.zip
```

---

## License

MIT © oblique-code
