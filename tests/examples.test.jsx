/**
 * Runs the shipped examples so they can't silently drift from the API.
 * - vanilla.html is loaded with the BUILT dist/index.iife.js (run `npm run build` first).
 * - react-example.jsx is rendered as-is.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { ProfileForm, SettingsPage } from '../examples/react-example.jsx';
import { type, check, flush } from './helpers.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const IIFE = 'dist/index.iife.js';
let cleanup = [];
afterEach(() => { cleanup.splice(0).forEach(fn => fn()); document.body.innerHTML = ''; });

describe.skipIf(!existsSync(IIFE))('examples/vanilla.html (built IIFE bundle)', () => {
  function load() {
    const html = readFileSync('examples/vanilla.html', 'utf8');
    const body = html.match(/<body>([\s\S]*)<\/body>/)[1];
    const inline = [...body.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
    document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, '');

    const FormGuard = new Function(`${readFileSync(IIFE, 'utf8')}; return FormGuard;`)();
    const guard = new Function('FormGuard', `${inline}; return guard;`)(FormGuard);
    cleanup.push(() => guard.destroy());
    return guard;
  }
  const status = () => document.getElementById('status-text').textContent;

  it('exposes window.FormGuard.createFormGuard', () => {
    const FormGuard = new Function(`${readFileSync(IIFE, 'utf8')}; return FormGuard;`)();
    expect(typeof FormGuard.createFormGuard).toBe('function');
    expect(typeof FormGuard.FormGuard).toBe('function');
  });

  it('updates the status bar on edit, revert, and ignores the search field', () => {
    load();
    expect(status()).toBe('No unsaved changes');

    type(document.getElementById('search-filter'), 'abc');
    expect(status()).toBe('No unsaved changes');

    type(document.getElementById('first-name'), 'Janet');
    expect(status()).toBe('You have unsaved changes');

    type(document.getElementById('first-name'), 'Jane');
    expect(status()).toBe('No unsaved changes');
  });

  it('"Discard changes" (native reset) returns to clean', async () => {
    const guard = load();
    type(document.getElementById('bio'), 'changed');
    document.getElementById('btn-reset').click(); // type="reset"
    await flush();
    expect(guard.isDirty()).toBe(false);
    expect(status()).toBe('No unsaved changes');
  });

  it('required "Company" starts empty: typing → dirty, clearing → clean', () => {
    const guard = load();
    const company = document.getElementById('company');
    expect(company.required && company.value === '').toBe(true);
    type(company, 'Acme');
    expect(status()).toBe('You have unsaved changes');
    type(company, '');
    expect(guard.isDirty()).toBe(false);
  });

  it('Save with required fields empty is refused and the form stays dirty', () => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    const guard = load();
    const form = document.getElementById('profile-form');
    form.reportValidity = vi.fn(); // jsdom has no validation UI

    type(document.getElementById('first-name'), 'Janet');
    form.dispatchEvent(new Event('submit', { cancelable: true }));

    expect(guard.isDirty()).toBe(true);
    expect(window.alert).not.toHaveBeenCalled();
    expect(form.reportValidity).toHaveBeenCalled();
    expect(status()).toMatch(/not saved/);
  });

  it('every extra field type marks the form dirty', () => {
    const guard = load();
    const fields = [
      () => type(document.getElementById('age'), '30'),
      () => type(document.getElementById('start'), '2026-12-01'),
      () => check(document.querySelector('[name=plan][value=pro]')),
      () => type(document.getElementById('volume'), '80'),
      () => type(document.getElementById('accent'), '#ff0000'),
      () => { document.getElementById('skills').options[1].selected = true;
              document.getElementById('skills').dispatchEvent(new Event('change')); },
    ];
    for (const change of fields) {
      change();
      expect(guard.isDirty()).toBe(true);
      document.getElementById('profile-form').reset();
      guard.reset();
    }
  });

  it('"Save" resets, and a later "Discard changes" goes back to the saved values', async () => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    const guard = load();
    const email = document.getElementById('email');
    type(document.getElementById('company'), 'Acme');
    check(document.querySelector('[name=plan][value=free]'));

    type(email, 'new@example.com');
    document.getElementById('profile-form').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(guard.isDirty()).toBe(false);
    expect(window.alert).toHaveBeenCalledWith('Saved!');

    type(email, 'other@example.com');
    document.getElementById('btn-reset').click();
    await flush();
    expect(email.value).toBe('new@example.com');
    expect(guard.isDirty()).toBe(false);
  });
});

describe('examples/react-example.jsx', () => {
  function render(el) {
    const div = document.body.appendChild(document.createElement('div'));
    const root = createRoot(div);
    act(() => root.render(el));
    cleanup.push(() => act(() => root.unmount()));
  }

  const submit = () => act(() => document.getElementById('profile-form')
    .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

  it('ProfileForm: banner on edit; invalid save keeps it; valid save hides it', () => {
    render(<ProfileForm />);
    const form = document.getElementById('profile-form');
    form.reportValidity = vi.fn();
    expect(document.querySelector('.unsaved-banner')).toBeNull();

    act(() => type(document.getElementById('name'), 'Janet'));
    expect(document.querySelector('.unsaved-banner')).not.toBeNull();

    submit(); // Company + Plan still empty
    expect(form.reportValidity).toHaveBeenCalled();
    expect(document.querySelector('.unsaved-banner')).not.toBeNull();

    act(() => {
      type(document.getElementById('company'), 'Acme');
      check(document.querySelector('[name=plan][value=pro]'));
    });
    submit();
    expect(document.querySelector('.unsaved-banner')).toBeNull();
  });

  it('ProfileForm: clearing the empty-required Company again hides the banner', () => {
    render(<ProfileForm />);
    act(() => type(document.getElementById('company'), 'Acme'));
    expect(document.querySelector('.unsaved-banner')).not.toBeNull();
    act(() => type(document.getElementById('company'), ''));
    expect(document.querySelector('.unsaved-banner')).toBeNull();
  });

  it('ProfileForm flags rich-editor input manually', () => {
    render(<ProfileForm />);
    act(() => document.getElementById('bio').dispatchEvent(new Event('input', { bubbles: true })));
    expect(document.querySelector('.unsaved-banner')).not.toBeNull();
  });

  it('SettingsPage (selector target) shows its warning', () => {
    render(<SettingsPage />);
    act(() => type(document.querySelector('[name=apiKey]'), 'sk-new'));
    expect(document.body.textContent).toContain('Unsaved changes!');
  });
});
