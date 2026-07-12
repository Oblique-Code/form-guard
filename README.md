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
import { useFormGuard } from '@oblique-code/form-guard/react';

function ProfileForm() {
  const formRef = useRef(null);
  const { guard, isDirty, reset } = useFormGuard(formRef, { modal: true });

  return (
    <form ref={formRef} onSubmit={() => reset()}>
      {isDirty() && <p>Unsaved changes!</p>}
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
| `detectContentEditable` | `boolean` | `false` | Track `[contenteditable]` elements |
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
  // beforeunload and internal link clicks are handled automatically.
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
    const handler = async (url) => {
      const ok = await guard.current?.confirmLeave();
      if (!ok) router.events.emit('routeChangeError');
      return ok;
    };
    router.events.on('routeChangeStart', handler);
    return () => router.events.off('routeChangeStart', handler);
  }, []);

  return <form ref={formRef}>...</form>;
}
```

### Vue Router

```js
import { useFormGuard } from '@oblique-code/form-guard/vue';
import { useRouter } from 'vue-router';

const formRef = ref(null);
const { guard } = useFormGuard(formRef, { modal: true });
const router = useRouter();

router.beforeEach(() => guard.value?.confirmLeave() ?? true);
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

Or import the standalone CSS file for full control:

```js
import '@oblique-code/form-guard/src/styles.css';
```

Then disable auto-injection with a custom build, or leave it as-is (styles are idempotent).

---

## Browser Support

Chrome · Edge · Firefox · Safari · Mobile Safari · Samsung Internet

Requires: `MutationObserver`, `Promise`, `URL` (all widely supported). No polyfills needed for modern browsers.

---

## TypeScript

Full type declarations are included. No `@types/` package needed.

```ts
import { createFormGuard, FormGuard, FormGuardOptions } from '@oblique-code/form-guard';
```

---

## Bundle Size

| File | Raw | Gzipped |
|------|-----|---------|
| `dist/index.esm.js` | ~12 KB | ~5 KB |
| `dist/index.iife.js` | ~12 KB | ~5 KB |
| `dist/react.esm.js` | ~13 KB | ~5.5 KB |
| `dist/vue.esm.js` | ~13 KB | ~5.5 KB |

---

## License

MIT © oblique-code
