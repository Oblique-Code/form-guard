import { describe, it, expect, afterEach } from 'vitest';
import { createModal } from '../src/modal.js';

afterEach(() => { document.body.innerHTML = ''; document.body.style.overflow = ''; });

const nextFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
// The newest modal (an earlier one may still be fading out).
const dialog = () => [...document.querySelectorAll('[role="dialog"]')].pop() ?? null;

describe('createModal', () => {
  it('renders an accessible dialog with custom text', () => {
    createModal({ title: 'Wait', description: 'Lose it?', confirmText: 'Go', cancelText: 'Keep', confirmClass: 'btn-red' });
    const dlg = dialog();
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(document.getElementById(dlg.getAttribute('aria-labelledby')).textContent).toBe('Wait');
    expect(document.getElementById(dlg.getAttribute('aria-describedby')).textContent).toBe('Lose it?');
    const [cancel, confirm] = dlg.querySelectorAll('button');
    expect(cancel.textContent).toBe('Keep');
    expect(confirm.textContent).toBe('Go');
    expect(confirm.classList.contains('btn-red')).toBe(true);
  });

  it('resolves true on confirm and removes itself', async () => {
    const p = createModal();
    dialog().querySelector('.fg-confirm').click();
    expect(await p).toBe(true);          // answered at once…
    await new Promise(r => setTimeout(r, 300));
    expect(dialog()).toBeNull();         // …and removed after the fade
  });

  it('resolves false on cancel, overlay click, and Escape', async () => {
    let p = createModal();
    dialog().querySelector('.fg-cancel').click();
    expect(await p).toBe(false);

    p = createModal();
    [...document.querySelectorAll('.fg-ov')].pop().click();
    expect(await p).toBe(false);

    p = createModal();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(await p).toBe(false);
  });

  it('focuses the safe (cancel) button and locks body scroll', async () => {
    document.body.style.overflow = '';
    const p = createModal();
    await nextFrame();
    expect(document.activeElement).toBe(dialog().querySelector('.fg-cancel'));
    expect(document.body.style.overflow).toBe('hidden');
    dialog().querySelector('.fg-cancel').click();
    await p;
    expect(document.body.style.overflow).toBe('');
  });

  it('injects styles exactly once', () => {
    createModal(); createModal();
    expect(document.querySelectorAll('style[data-form-guard]')).toHaveLength(1);
  });
});

describe('createModal (regressions)', () => {
  it('a prompt opened while the previous one fades out gets a fresh modal', async () => {
    const first = createModal();
    dialog().querySelector('.fg-cancel').click();
    expect(await first).toBe(false);
    const second = createModal();       // first is still fading out
    expect(second).not.toBe(first);
    document.querySelectorAll('.fg-confirm')[1].click();
    expect(await second).toBe(true);
  });

  it('never stacks a second modal while one is open', async () => {
    const a = createModal();
    const b = createModal();
    expect(a).toBe(b);
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    dialog().querySelector('.fg-cancel').click();
    await a;
    expect(document.body.style.overflow).toBe('');
  });

  it('copies a CSP nonce from the page onto the injected style', async () => {
    document.head.querySelectorAll('style[data-form-guard]').forEach(s => s.remove());
    const script = document.createElement('script');
    script.setAttribute('nonce', 'abc123');
    document.head.appendChild(script);

    const p = createModal();
    expect(document.querySelector('style[data-form-guard]').getAttribute('nonce')).toBe('abc123');

    dialog().querySelector('.fg-cancel').click();
    await p;
    script.remove();
  });
});
