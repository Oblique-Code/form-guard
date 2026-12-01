/**
 * @oblique-code/form-guard — observer.js
 * Watches form roots for dynamically added/removed fields using MutationObserver.
 */

import { EDITABLE } from './utils.js';

/** Selectors for field elements we care about. */
const FIELD_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Returns true if a node is a tracked field or contains one.
 * @param {Node} node
 * @returns {boolean}
 */
function isRelevantNode(node) {
  if (node.nodeType !== 1) return false; // Element nodes only
  if (FIELD_TAGS.has(/** @type {HTMLElement} */ (node).tagName)) return true;
  if (/** @type {HTMLElement} */ (node).querySelector) {
    return !!node.querySelector(`input, textarea, select, ${EDITABLE}`);
  }
  return false;
}

/**
 * Creates a MutationObserver on `root` that calls `onChange` whenever
 * form fields are added or removed within the subtree.
 *
 * @param {HTMLElement} root
 * @param {() => void} onChange
 * @returns {MutationObserver | { disconnect: () => void }}
 */
export function createObserver(root, onChange) {
  if (typeof MutationObserver === 'undefined') {
    // SSR / old browser fallback — no-op
    return { disconnect: () => {} };
  }

  const observer = new MutationObserver(mutations => {
    for (const mutation of mutations) {
      if (mutation.type !== 'childList') continue;

      const nodes = [...mutation.addedNodes, ...mutation.removedNodes];
      for (const node of nodes) {
        if (isRelevantNode(node)) {
          onChange();
          return; // One call per batch is enough
        }
      }
    }
  });

  observer.observe(root, { childList: true, subtree: true });
  return observer;
}
