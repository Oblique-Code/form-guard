/**
 * @oblique-code/form-guard — utils.js
 * Shared helpers. Zero dependencies.
 */

/**
 * Get the current serialisable value of a form field element.
 * @param {HTMLElement} el
 * @returns {string|boolean|string[]|number|null}
 */
export function getFieldValue(el) {
  if (el instanceof HTMLInputElement) {
    switch (el.type) {
      case 'checkbox': return el.checked;
      case 'radio':    return el.checked ? el.value : '__unchecked__';
      case 'file':     return el.files ? el.files.length : 0;
      case 'number':
      case 'range':    return el.value === '' ? '' : Number(el.value);
      default:         return el.value;
    }
  }
  if (el instanceof HTMLSelectElement) {
    if (el.multiple) {
      return Array.from(el.selectedOptions).map(o => o.value);
    }
    return el.value;
  }
  if (el instanceof HTMLTextAreaElement) return el.value;
  if (el.isContentEditable || isEditable(el)) return el.innerHTML;
  return el.value != null ? el.value : null;
}

/** Matches `contenteditable`, `="true"`, `="plaintext-only"` — not `="false"`. */
export const EDITABLE = '[contenteditable]:not([contenteditable="false"])';

/** @param {Element} el */
function isEditable(el) {
  return typeof el.matches === 'function' && el.matches(EDITABLE);
}

/**
 * Returns true if the element (or any ancestor) has data-form-guard-ignore.
 * @param {HTMLElement} el
 * @returns {boolean}
 */
export function isIgnored(el) {
  if (!el || typeof el.closest !== 'function') return false;
  return el.hasAttribute('data-form-guard-ignore') ||
    el.closest('[data-form-guard-ignore]') !== null;
}

let _stylesInjected = false;

/**
 * Find a CSP nonce already used on the page, so our <style> is allowed under
 * a strict `style-src 'nonce-…'` policy. Browsers hide the nonce attribute
 * value, so read the `.nonce` property first.
 * @returns {string}
 */
function findNonce() {
  const el = document.querySelector('style[nonce], script[nonce], link[nonce]');
  return el ? (el.nonce || el.getAttribute('nonce') || '') : '';
}

/**
 * Inject a CSS string into <head> exactly once.
 * @param {string} css
 */
export function injectStyles(css) {
  if (typeof document === 'undefined') return;
  if (_stylesInjected && document.querySelector('style[data-form-guard]')) return;
  const style = document.createElement('style');
  style.setAttribute('data-form-guard', '');
  const nonce = findNonce();
  if (nonce) style.setAttribute('nonce', nonce);
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);
  _stylesInjected = true;
}

let _idCounter = 0;

/**
 * Generate a collision-resistant unique ID string.
 * @returns {string}
 */
export function generateId() {
  return 'fg-' + (++_idCounter) + '-' + Math.random().toString(36).slice(2, 7);
}

/**
 * Collect all trackable fields within a root element according to options.
 * @param {HTMLElement} root
 * @param {FormGuardOptions} opts
 * @returns {HTMLElement[]}
 */
export function getFields(root, opts) {
  const selectors = ['input', 'textarea', 'select'];
  if (opts.detectContentEditable) selectors.push(EDITABLE);

  const fields = Array.from(root.querySelectorAll(selectors.join(',')));

  return fields.filter(el => {
    if (isIgnored(el)) return false;
    if (!opts.detectFiles && el instanceof HTMLInputElement && el.type === 'file') return false;
    if (!opts.detectDisabledFields && el.disabled) return false;
    if (opts.ignoreHiddenFields && isHidden(el, root)) return false;
    return true;
  });
}

/**
 * True for type="hidden" inputs and fields the user can't see: inside a
 * [hidden] element, or with display:none / visibility:hidden on the field or
 * any ancestor up to (and including) `root`.
 * @param {HTMLElement} el
 * @param {HTMLElement} root
 * @returns {boolean}
 */
function isHidden(el, root) {
  if (el instanceof HTMLInputElement && el.type === 'hidden') return true;
  if (el.closest('[hidden]')) return true;
  if (typeof getComputedStyle === 'undefined') return false;
  if (getComputedStyle(el).visibility === 'hidden') return true;
  for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
    if (getComputedStyle(node).display === 'none') return true;
    if (node === root) break;
  }
  return false;
}

/**
 * Shallowly compare two array values for equality.
 * @param {any[]} a
 * @param {any[]} b
 * @returns {boolean}
 */
export function arraysEqual(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
