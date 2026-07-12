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
  const { guard, isDirty, reset } = useFormGuard(formRef, {
    modal: true,
    modalOptions: {
      title:       'Leave without saving?',
      description: 'Your profile changes will be discarded.',
      confirmText: 'Leave',
      cancelText:  'Keep editing',
    },
    onDirty:  () => console.log('[form-guard] Form is dirty'),
    onClean:  () => console.log('[form-guard] Form is clean'),
    onLeave:  () => console.log('[form-guard] User chose to leave'),
  });

  const [saved, setSaved] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    // ... your save logic here ...
    reset();   // ← mark as clean after a successful save
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} id="profile-form" noValidate>
      {isDirty() && (
        <div className="unsaved-banner">⚠️ You have unsaved changes</div>
      )}

      <label htmlFor="name">Name</label>
      <input id="name" name="name" type="text" defaultValue="Jane Doe" />

      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" defaultValue="jane@example.com" />

      {/* Rich editor — set dirty manually */}
      <label htmlFor="bio">Bio (rich editor simulation)</label>
      <textarea
        id="bio"
        name="bio"
        onChange={() => guard.current?.setDirty(true)}
        defaultValue="Product designer."
      />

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

// ─── Example: Next.js App Router — intercept router.push ─────────────────
// In a layout or page component:

/*
'use client';
import { useRouter } from 'next/navigation';
import { useRef, useEffect } from 'react';
import { useFormGuard } from '@oblique-code/form-guard/react';

export function EditPage() {
  const router   = useRouter();
  const formRef  = useRef(null);
  const { guard } = useFormGuard(formRef, { modal: true });

  // Intercept programmatic Next.js router navigation
  useEffect(() => {
    const handleRouteChange = async (url) => {
      const allowed = await guard.current?.confirmLeave();
      if (allowed) router.push(url);
    };

    // Attach to any navigation trigger in your app...
    // (Next.js App Router doesn't expose router.events, so you'd wrap
    //  Link clicks or use the `beforeunload` the guard handles automatically)
  }, []);

  return <form ref={formRef}>...</form>;
}
*/

// ─── Example: Using a CSS selector instead of a ref ───────────────────────
export function SettingsPage() {
  // Pass a selector string — guard resolves it after mount
  const { isDirty } = useFormGuard('#settings-form', { modal: true });

  return (
    <div>
      <form id="settings-form">
        <input name="apiKey" type="text" defaultValue="sk-..." />
        <button type="submit">Save</button>
      </form>
      {isDirty() && <p style={{ color: 'orange' }}>Unsaved changes!</p>}
    </div>
  );
}
