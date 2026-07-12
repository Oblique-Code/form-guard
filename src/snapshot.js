/**
 * @oblique-code/form-guard — snapshot.js
 * Captures initial field state and compares against current state.
 */

import { getFieldValue, arraysEqual } from './utils.js';

/**
 * Take a snapshot of the current value of every field in the given list.
 * @param {HTMLElement[]} fields
 * @returns {Map<HTMLElement, any>}
 */
export function takeSnapshot(fields) {
  const snapshot = new Map();
  for (const el of fields) {
    snapshot.set(el, getFieldValue(el));
  }
  return snapshot;
}

/**
 * Compare the current state of `fields` against a previously taken snapshot.
 * Returns true when the state is considered "dirty" (changed).
 *
 * @param {HTMLElement[]} fields  Current list of tracked fields.
 * @param {Map<HTMLElement, any>} snapshot  Snapshot taken at clean state.
 * @returns {boolean}
 */
export function compareToSnapshot(fields, snapshot) {
  // A field that wasn't in the snapshot (newly added) is considered dirty
  for (const el of fields) {
    if (!snapshot.has(el)) return true;

    const prev = snapshot.get(el);
    const curr = getFieldValue(el);

    if (Array.isArray(prev)) {
      if (!arraysEqual(prev, Array.isArray(curr) ? curr : [])) return true;
    } else if (prev !== curr) {
      return true;
    }
  }

  // If the field count differs, something was removed — consider dirty
  // only if current has fewer fields than what we originally snapshotted
  // (added fields already caught above)
  if (fields.length < snapshot.size) return true;

  return false;
}
