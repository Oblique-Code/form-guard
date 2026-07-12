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
  if (el.isContentEditable) return el.innerHTML;
  return el.value != null ? el.value : null;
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
 * Inject a CSS string into <head> exactly once.
 * @param {string} css
 */
export function injectStyles(css) {
  if (_stylesInjected || typeof document === 'undefined') return;
  const style = document.createElement('style');
  style.setAttribute('data-form-guard', '');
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
  if (opts.detectContentEditable) selectors.push('[contenteditable="true"]');

  const fields = Array.from(root.querySelectorAll(selectors.join(',')));

  return fields.filter(el => {
    if (isIgnored(el)) return false;
    if (!opts.detectFiles && el instanceof HTMLInputElement && el.type === 'file') return false;
    if (!opts.detectDisabledFields && el.disabled) return false;
    if (opts.ignoreHiddenFields) {
      if (el instanceof HTMLInputElement && el.type === 'hidden') return false;
      if (typeof getComputedStyle !== 'undefined' && getComputedStyle(el).display === 'none') return false;
    }
    return true;
  });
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
