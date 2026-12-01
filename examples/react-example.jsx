/**
 * React example — @oblique-code/form-guard/react
 *
 * Works with React 16.8+, Next.js (Pages & App Router), Remix, Vite, etc.
 */

import { useRef, useState } from 'react';
import { useFormGuard } from '@oblique-code/form-guard/react';

// ─── Example: Basic usage with a ref ─────────────────────────────────────
export function ProfileForm() {
  const formRef = useRef(null);
  // isDirty() is a plain function and won't re-render your component —
  // mirror the state with onDirty / onClean to show it in the UI.
  const [dirty, setDirty] = useState(false);
  const { guard, reset } = useFormGuard(formRef, {
    modal: true,
    modalOptions: {
      title:       'Leave without saving?',
      description: 'Your profile changes will be discarded.',
      confirmText: 'Leave',
      cancelText:  'Keep editing',
    },
    onDirty:  () => setDirty(true),
    onClean:  () => setDirty(false),
    onLeave:  () => console.log('[form-guard] User chose to leave'),
  });

  const [saved, setSaved] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    // noValidate: submit fires even with an empty required field. Validate
    // yourself — form-guard also won't treat an invalid submit as a save.
    if (!e.currentTarget.checkValidity()) {
      e.currentTarget.reportValidity();
      return;
    }
    // ... your save logic here ...
    reset();   // ← mark as clean after a successful save
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} id="profile-form" noValidate>
      {dirty && (
        <div className="unsaved-banner">⚠️ You have unsaved changes</div>
      )}

      <label htmlFor="name">Name</label>
      <input id="name" name="name" type="text" defaultValue="Jane Doe" />

      <label htmlFor="email">Email *</label>
      <input id="email" name="email" type="email" defaultValue="jane@example.com" required />

      {/* Required but empty on load — dirty while typed in, clean when cleared */}
      <label htmlFor="company">Company *</label>
      <input id="company" name="company" type="text" defaultValue="" required />

      <label htmlFor="start">Start date</label>
      <input id="start" name="start" type="date" defaultValue="" />

      <fieldset>
        <legend>Plan *</legend>
        <label><input type="radio" name="plan" value="free" required /> Free</label>
        <label><input type="radio" name="plan" value="pro" /> Pro</label>
      </fieldset>

      {/* Rich editor (TinyMCE, Quill…) — its value lives outside native fields,
          so flag it manually. Simulated here with an ignored contenteditable. */}
      <label htmlFor="bio">Bio (rich editor simulation)</label>
      <div
        id="bio"
        contentEditable
        suppressContentEditableWarning
        data-form-guard-ignore
        onInput={() => guard.current?.setDirty(true)}
      >
        Product designer.
      </div>

      {/* This field is excluded from dirty tracking */}
      <input
        type="text"
        placeholder="Search (ignored)"
        data-form-guard-ignore
      />

      <button type="submit">{saved ? '✓ Saved!' : 'Save'}</button>
    </form>
  );
}

// ─── Example: Next.js App Router ──────────────────────────────────────────
// <Link> clicks and the back button are handled automatically: form-guard
// shows the prompt, then replays the click so Next.js navigates client-side.
// Only programmatic router.push() needs an explicit check:

/*
'use client';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import { useFormGuard } from '@oblique-code/form-guard/react';

export default function EditPage() {
  const router  = useRouter();
  const formRef = useRef(null);
  const { guard } = useFormGuard(formRef);

  async function cancel() {
    if (await guard.current?.confirmLeave()) router.push('/dashboard');
  }

  return (
    <form ref={formRef}>
      ...
      <button type="button" onClick={cancel}>Cancel</button>
    </form>
  );
}
*/

// ─── Example: Using a CSS selector instead of a ref ───────────────────────
export function SettingsPage() {
  const [dirty, setDirty] = useState(false);
  // Pass a selector string — guard resolves it after mount
  useFormGuard('#settings-form', {
    onDirty: () => setDirty(true),
    onClean: () => setDirty(false),
  });

  return (
    <div>
      <form id="settings-form">
        <input name="apiKey" type="text" defaultValue="sk-..." />
        <button type="submit">Save</button>
      </form>
      {dirty && <p style={{ color: 'orange' }}>Unsaved changes!</p>}
    </div>
  );
}
