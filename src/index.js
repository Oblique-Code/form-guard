/**
 * @oblique-code/form-guard — entry.js
 * The actual rollup entry. Clean re-exports + factory.
 */

import { FormGuard } from './guard.js';

export { FormGuard };

/**
 * Convenience factory — equivalent to `new FormGuard(target, options)`.
 *
 * @param {string|HTMLElement|Array<string|HTMLElement>} target
 * @param {object} [options]
 * @returns {FormGuard}
 */
export function createFormGuard(target, options) {
  return new FormGuard(target, options);
}
