/**
 * @oblique-code/form-guard — modal.js
 * Accessible confirmation modal. Zero dependencies.
 * Resolves a Promise<boolean>: true = user confirmed leave, false = stay.
 */

import { generateId, injectStyles } from './utils.js';

/* ─── Inline styles (injected once into <head>) ──────────────────────────── */
export const MODAL_CSS = `
:root{--fg-overlay-bg:rgba(0,0,0,.45);--fg-dialog-bg:#fff;--fg-dialog-border:rgba(0,0,0,.06);--fg-dialog-shadow:0 2px 4px rgba(0,0,0,.04),0 8px 24px rgba(0,0,0,.08),0 24px 64px rgba(0,0,0,.12);--fg-title-color:#111827;--fg-desc-color:#6b7280;--fg-radius:14px;--fg-btn-radius:8px;--fg-font:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;--fg-cancel-bg:#f3f4f6;--fg-cancel-color:#374151;--fg-cancel-hover:#e5e7eb;--fg-confirm-bg:#dc2626;--fg-confirm-color:#fff;--fg-confirm-hover:#b91c1c;--fg-focus:0 0 0 3px rgba(99,102,241,.45);--fg-dur:220ms;--fg-ease:cubic-bezier(.22,1,.36,1)}
@media(prefers-color-scheme:dark){:root{--fg-overlay-bg:rgba(0,0,0,.65);--fg-dialog-bg:#1c1f26;--fg-dialog-border:rgba(255,255,255,.08);--fg-dialog-shadow:0 2px 4px rgba(0,0,0,.2),0 8px 24px rgba(0,0,0,.3),0 24px 64px rgba(0,0,0,.5);--fg-title-color:#f9fafb;--fg-desc-color:#9ca3af;--fg-cancel-bg:#2d3240;--fg-cancel-color:#e5e7eb;--fg-cancel-hover:#374151}}
.fg-wrap{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:16px;opacity:0;visibility:hidden;transition:opacity var(--fg-dur) ease,visibility 0s linear var(--fg-dur)}
.fg-wrap.fg-show{opacity:1;visibility:visible;transition:opacity var(--fg-dur) ease,visibility 0s}
.fg-ov{position:absolute;inset:0;background:var(--fg-overlay-bg);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.fg-dlg{position:relative;background:var(--fg-dialog-bg);border:1px solid var(--fg-dialog-border);border-radius:var(--fg-radius);box-shadow:var(--fg-dialog-shadow);padding:28px 28px 24px;width:100%;max-width:420px;font-family:var(--fg-font);transform:translateY(16px) scale(.96);transition:transform var(--fg-dur) var(--fg-ease);outline:none}
.fg-wrap.fg-show .fg-dlg{transform:translateY(0) scale(1)}
.fg-icon{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:10px;background:rgba(239,68,68,.1);margin-bottom:16px}
.fg-icon svg{width:22px;height:22px;color:#ef4444;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.fg-h{margin:0 0 8px;font-size:17px;font-weight:600;color:var(--fg-title-color);line-height:1.35;letter-spacing:-.01em}
.fg-p{margin:0 0 24px;font-size:14px;color:var(--fg-desc-color);line-height:1.65}
.fg-actions{display:flex;gap:10px;justify-content:flex-end}
.fg-btn{display:inline-flex;align-items:center;justify-content:center;padding:9px 18px;border:none;border-radius:var(--fg-btn-radius);font-size:14px;font-weight:500;font-family:var(--fg-font);line-height:1;cursor:pointer;transition:background var(--fg-dur) ease,transform .1s ease,box-shadow .15s ease;outline:none;user-select:none;-webkit-user-select:none;white-space:nowrap}
.fg-btn:focus-visible{box-shadow:var(--fg-focus)}
.fg-btn:active{transform:scale(.96)}
.fg-cancel{background:var(--fg-cancel-bg);color:var(--fg-cancel-color)}
.fg-cancel:hover{background:var(--fg-cancel-hover)}
.fg-confirm{background:var(--fg-confirm-bg);color:var(--fg-confirm-color)}
.fg-confirm:hover{background:var(--fg-confirm-hover)}
`;

/** Warning icon SVG (inline, no external resource) */
const WARNING_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;

/** The modal currently on screen (only one is ever shown). */
let _current = null; // { wrap: HTMLElement, promise: Promise<boolean> }

/**
 * Show an accessible confirmation modal.
 * If one is already open, returns its promise instead of stacking a second.
 *
 * @param {ModalOptions} opts
 * @returns {Promise<boolean>} Resolves true if user confirmed leave.
 */
export function createModal(opts = {}) {
  if (_current && _current.wrap.isConnected) return _current.promise;
  const {
    title       = 'Unsaved Changes',
    description = 'You have unsaved changes. Are you sure you want to leave?',
    confirmText = 'Leave',
    cancelText  = 'Stay',
    confirmClass = '',
    cancelClass  = '',
  } = opts;

  injectStyles(MODAL_CSS);

  let wrap;
  const promise = new Promise(resolve => {
    const titleId = generateId();
    const descId  = generateId();

    /* ── Build DOM ─────────────────────────────────────────────────────── */
    wrap       = el('div',  { class: 'fg-wrap',     'data-fg-modal': '' });
    const ov   = el('div',  { class: 'fg-ov',       'aria-hidden': 'true' });
    const dlg  = el('div',  { class: 'fg-dlg',      role: 'dialog', 'aria-modal': 'true',
                               'aria-labelledby': titleId, 'aria-describedby': descId, tabindex: '-1' });
    const icon = el('div',  { class: 'fg-icon' });
    const h    = el('h2',   { class: 'fg-h', id: titleId });
    const p    = el('p',    { class: 'fg-p', id: descId });
    const acts = el('div',  { class: 'fg-actions' });
    const can  = el('button', { type: 'button', class: cls('fg-btn fg-cancel', cancelClass) });
    const con  = el('button', { type: 'button', class: cls('fg-btn fg-confirm', confirmClass) });

    icon.innerHTML = WARNING_ICON;
    h.textContent  = title;
    p.textContent  = description;
    can.textContent = cancelText;
    con.textContent = confirmText;

    acts.append(can, con);
    dlg.append(icon, h, p, acts);
    wrap.append(ov, dlg);

    /* ── Focus management ──────────────────────────────────────────────── */
    const prevFocus     = /** @type {HTMLElement|null} */ (document.activeElement);
    const origOverflow  = document.body.style.overflow;

    const FOCUSABLE = 'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])';
    function focusable() { return /** @type {HTMLElement[]} */ ([...dlg.querySelectorAll(FOCUSABLE)]); }

    function trapFocus(e) {
      if (e.key !== 'Tab') return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
      }
    }

    function onKey(e) {
      if (e.key === 'Escape') close(false);
      else trapFocus(e);
    }

    /* ── Open / Close ──────────────────────────────────────────────────── */
    function open() {
      document.body.appendChild(wrap);
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', onKey);

      // Trigger CSS transition on next frame
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          wrap.classList.add('fg-show');
          can.focus(); // works because visibility flips instantly (see .fg-show)
        });
      });
    }

    let closed = false;
    function close(result) {
      if (closed) return;
      closed = true;
      if (_current && _current.wrap === wrap) _current = null; // a new prompt gets a fresh modal
      wrap.classList.remove('fg-show');
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = origOverflow;

      // Wait for the transition before removing from DOM
      const duration = parseFloat(getComputedStyle(wrap).transitionDuration || '0') * 1000 || 220;
      // Answer immediately (navigation shouldn't wait for the fade), and give
      // focus back now so it never lands on a disappearing button.
      prevFocus && prevFocus.focus && prevFocus.focus();
      resolve(result);
      setTimeout(() => {
        wrap.parentNode && wrap.parentNode.removeChild(wrap);
      }, duration);
    }

    can.addEventListener('click', () => close(false));
    con.addEventListener('click', () => close(true));
    ov.addEventListener('click',  () => close(false));

    open();
  });

  _current = { wrap, promise };
  return promise;
}

/* ─── Tiny DOM helpers ───────────────────────────────────────────────────── */
/**
 * @param {string} tag
 * @param {Object.<string,string>} attrs
 * @returns {HTMLElement}
 */
function el(tag, attrs) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

/** @param {...string} parts */
function cls(...parts) {
  return parts.filter(Boolean).join(' ').trim();
}
