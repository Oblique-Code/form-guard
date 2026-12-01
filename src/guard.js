/**
 * @oblique-code/form-guard — guard.js
 * Core FormGuard class. Orchestrates all modules.
 */

import { EventEmitter }               from './events.js';
import { getFields, getFieldValue }   from './utils.js';
import { compareToSnapshot }          from './snapshot.js';
import { createObserver }             from './observer.js';
import { registerGuard, unregisterGuard, noteDirty } from './router.js';
import { createModal }                from './modal.js';

/* ─── Default Options ────────────────────────────────────────────────────── */
const DEFAULTS = {
  /** Native browser confirm message (used when modal:false). */
  message: 'You have unsaved changes. Are you sure you want to leave?',
  /** true = custom accessible modal, false = window.confirm() */
  modal: true,
  /** Track <input type="file"> changes */
  detectFiles: true,
  /** Track [contenteditable] elements */
  detectContentEditable: false,
  /** Track disabled fields */
  detectDisabledFields: false,
  /** Skip hidden fields (type="hidden" or display:none) */
  ignoreHiddenFields: false,
  /** Watch for dynamically added/removed fields via MutationObserver */
  observeMutations: true,
  /** Custom modal text/classes */
  modalOptions: {
    title:        'Unsaved Changes',
    description:  'You have unsaved changes. Are you sure you want to leave?',
    confirmText:  'Leave',
    cancelText:   'Stay',
    confirmClass: '',
    cancelClass:  '',
  },
  /* Shorthand callbacks (same as .on('dirty', fn) etc.) */
  onDirty:       null,
  onClean:       null,
  onBeforeLeave: null,
  onLeave:       null,
};

/* ─── Helpers ────────────────────────────────────────────────────────────── */
/**
 * Resolve a selector, Element, or array of either to a flat Element array.
 * @param {string|HTMLElement|Array<string|HTMLElement>} target
 * @returns {HTMLElement[]}
 */
function resolveTargets(target) {
  if (!target) return [];
  const items = Array.isArray(target) ? target : [target];
  const els = [];
  for (const item of items) {
    if (typeof item === 'string') {
      els.push(...document.querySelectorAll(item));
    } else if (item instanceof Element) {
      els.push(item);
    }
  }
  return els;
}

/**
 * True when every field in `root` passes HTML constraint validation
 * (required, pattern, min/max, type=email…). Reads `validity` directly, so
 * unlike checkValidity() it fires no `invalid` events. Works for non-<form> roots.
 * @param {HTMLElement} root
 * @returns {boolean}
 */
function isValid(root) {
  for (const el of root.querySelectorAll('input, select, textarea')) {
    if (el.willValidate && el.validity && !el.validity.valid) return false;
  }
  return true;
}

/* ─── FormGuard ──────────────────────────────────────────────────────────── */
export class FormGuard {
  /**
   * @param {string|HTMLElement|Array<string|HTMLElement>} target
   * @param {Partial<FormGuardOptions>} [options]
   */
  constructor(target, options = {}) {
    this._opts = {
      ...DEFAULTS,
      ...options,
      modalOptions: { ...DEFAULTS.modalOptions, ...(options.modalOptions || {}) },
    };

    this._emitter        = new EventEmitter();
    this._forms          = resolveTargets(target);
    this._fields         = [];
    /** @type {Map<HTMLElement, any>} value of each field at the last clean point */
    this._snapshot       = new Map();
    this._dirty          = false; // a field differs from the snapshot
    this._manualDirty    = false; // setDirty(true) was called
    this._state          = false; // last state emitted as 'dirty'/'clean'
    this._leaveConfirmed = false; // user agreed to discard; don't prompt again until next edit
    this._enabled        = false;
    /** @type {Promise<boolean>|null} */
    this._pendingLeave   = null;

    /** @type {Map<HTMLElement, Function>} */
    this._fieldHandlers  = new Map();
    /** @type {Map<HTMLElement, {submit: Function, reset: Function}>} */
    this._formHandlers   = new Map();
    /** @type {Map<HTMLElement, MutationObserver|{disconnect:Function}>} */
    this._observers      = new Map();

    // Register shorthand callbacks
    const CB_MAP = {
      onDirty: 'dirty', onClean: 'clean',
      onBeforeLeave: 'beforeLeave', onLeave: 'leave',
    };
    for (const [opt, event] of Object.entries(CB_MAP)) {
      if (typeof this._opts[opt] === 'function') {
        this._emitter.on(event, this._opts[opt]);
      }
    }

    this.enable();
  }

  /* ── Internal: fields & snapshot ──────────────────────────────────── */

  _collectFields() {
    const all = [];
    for (const form of this._forms) all.push(...getFields(form, this._opts));
    return all;
  }

  /**
   * Re-collect fields and reconcile listeners + snapshot with the DOM.
   * New fields join the snapshot at their current value (they don't make the
   * form dirty); removed fields leave it. Existing baselines are untouched, so
   * unsaved changes elsewhere survive.
   */
  _refreshFields() {
    const fields  = this._collectFields();
    const current = new Set(fields);

    this._fieldHandlers.forEach((handler, el) => {
      if (current.has(el)) return;
      el.removeEventListener('input',  handler);
      el.removeEventListener('change', handler);
      this._fieldHandlers.delete(el);
    });
    for (const el of this._snapshot.keys()) {
      if (!current.has(el)) this._snapshot.delete(el);
    }
    for (const el of fields) {
      if (!this._snapshot.has(el)) this._snapshot.set(el, getFieldValue(el));
      if (!this._fieldHandlers.has(el)) {
        const handler = () => this._onUserEdit();
        // Use both input + change to cover all field types
        el.addEventListener('input',  handler);
        el.addEventListener('change', handler);
        this._fieldHandlers.set(el, handler);
      }
    }
    this._fields = fields;
  }

  /** Make the current values the new clean baseline. */
  _resnapshot() {
    this._snapshot    = new Map();
    this._manualDirty = false;
    this._refreshFields();
  }

  _detachFieldListeners() {
    this._fieldHandlers.forEach((handler, el) => {
      el.removeEventListener('input',  handler);
      el.removeEventListener('change', handler);
    });
    this._fieldHandlers.clear();
  }

  /* ── Internal: form-level listeners & observers ───────────────────── */

  _attachForm(form) {
    if (this._formHandlers.has(form)) return;
    // Only a valid submit counts as a save. With `novalidate` (or JS-driven
    // forms) the event fires even when e.g. a required field is still empty.
    const submit = () => { if (isValid(form)) this.reset(); };
    // Native reset changes values *after* the event, without input events.
    const reset  = () => setTimeout(() => this._update(), 0);
    form.addEventListener('submit', submit);
    form.addEventListener('reset',  reset);
    this._formHandlers.set(form, { submit, reset });

    if (this._opts.observeMutations && !this._observers.has(form)) {
      this._observers.set(form, createObserver(form, () => this._onMutation()));
    }
  }

  _detachForm(form) {
    const h = this._formHandlers.get(form);
    if (h) {
      form.removeEventListener('submit', h.submit);
      form.removeEventListener('reset',  h.reset);
      this._formHandlers.delete(form);
    }
    const obs = this._observers.get(form);
    if (obs) {
      obs.disconnect();
      this._observers.delete(form);
    }
  }

  /* ── Internal: state ──────────────────────────────────────────────── */

  _onUserEdit() {
    this._leaveConfirmed = false;
    this._update();
  }

  /** Called when MutationObserver detects field changes in the DOM. */
  _onMutation() {
    if (!this._enabled) return;
    this._refreshFields();
    this._update();
  }

  /** Recompute dirty state and emit 'dirty' / 'clean' on transitions only. */
  _update() {
    this._dirty = compareToSnapshot(this._fields, this._snapshot);
    const curr = this.isDirty();
    if (curr === this._state) return;
    this._state = curr;
    if (curr) {
      noteDirty();
      this._emitter.emit('dirty');
    } else {
      this._emitter.emit('clean');
    }
  }

  /** True when navigating away should be confirmed. Used by the router. */
  _needsPrompt() {
    return this._enabled && this.isDirty() && !this._leaveConfirmed;
  }

  /** User agreed to leave via another guard's prompt. */
  _markLeft() {
    this._leaveConfirmed = true;
    this._emitter.emit('leave');
  }

  /**
   * Ask user to confirm leaving. Returns true if navigation should proceed.
   * Concurrent calls share one prompt.
   * @returns {Promise<boolean>}
   */
  _confirmLeave() {
    if (!this._needsPrompt()) return Promise.resolve(true);
    if (this._pendingLeave) return this._pendingLeave;

    this._pendingLeave = (async () => {
      // Fire beforeLeave — listener can call e.preventDefault() to block
      let cancelled = false;
      this._emitter.emit('beforeLeave', {
        preventDefault() { cancelled = true; },
      });
      if (cancelled) return false;

      const confirmed = this._opts.modal
        ? await createModal(this._opts.modalOptions)
        : window.confirm(this._opts.message);

      if (confirmed) this._markLeft();
      return confirmed;
    })();

    const clear = () => { this._pendingLeave = null; };
    this._pendingLeave.then(clear, clear);
    return this._pendingLeave;
  }

  /* ── Public API ───────────────────────────────────────────────────── */

  /**
   * Enable the guard (called automatically on construction).
   * Current field values become the clean baseline.
   * @returns {this}
   */
  enable() {
    if (this._enabled) return this;
    this._enabled = true;
    this._leaveConfirmed = false;
    this._resnapshot();
    this._forms.forEach(form => this._attachForm(form));
    registerGuard(this);
    this._update();
    return this;
  }

  /**
   * Temporarily disable the guard without destroying it.
   * Removes all listeners and stops prompting.
   * @returns {this}
   */
  disable() {
    if (!this._enabled) return this;
    this._enabled = false;
    this._detachFieldListeners();
    [...this._formHandlers.keys()].forEach(form => this._detachForm(form));
    unregisterGuard(this);
    return this;
  }

  /**
   * Permanently destroy the guard and release all resources.
   * @returns {this}
   */
  destroy() {
    this.disable();
    this._emitter.removeAllListeners();
    this._forms   = [];
    this._fields  = [];
    this._snapshot.clear();
    return this;
  }

  /**
   * Returns true when the form has unsaved changes.
   * @returns {boolean}
   */
  isDirty() {
    return this._dirty || this._manualDirty;
  }

  /**
   * Manually set the dirty state (e.g. for rich text editors).
   * `false` clears the manual flag and re-evaluates the actual fields.
   * @param {boolean} [value=true]
   * @returns {this}
   */
  setDirty(value = true) {
    this._manualDirty = !!value;
    if (value) this._leaveConfirmed = false;
    this._update();
    return this;
  }

  /**
   * Mark the form as clean and re-snapshot current field values.
   * Call this after a successful save.
   * @returns {this}
   */
  reset() {
    this._leaveConfirmed = false;
    this._resnapshot();
    this._update();
    return this;
  }

  /**
   * Register an event listener.
   * Supported events: 'dirty' | 'clean' | 'beforeLeave' | 'leave'
   * @param {string} event
   * @param {Function} fn
   * @returns {this}
   */
  on(event, fn) {
    this._emitter.on(event, fn);
    return this;
  }

  /**
   * Remove an event listener.
   * @param {string} event
   * @param {Function} fn
   * @returns {this}
   */
  off(event, fn) {
    this._emitter.off(event, fn);
    return this;
  }

  /**
   * Programmatically trigger the leave confirmation flow.
   * Useful for SPA router integration. Resolves true when the form is clean,
   * the guard is disabled, or the user confirms.
   * @returns {Promise<boolean>}
   */
  confirmLeave() {
    return this._confirmLeave();
  }

  /**
   * Dynamically add a form (or selector) to be guarded.
   * Unsaved changes in already-guarded forms are kept.
   * @param {string|HTMLElement} target
   * @returns {this}
   */
  addForm(target) {
    const newForms = resolveTargets(target).filter(f => !this._forms.includes(f));
    if (!newForms.length) return this;
    this._forms.push(...newForms);
    if (this._enabled) {
      newForms.forEach(form => this._attachForm(form));
      this._refreshFields();
      this._update();
    }
    return this;
  }

  /**
   * Stop guarding a specific form. Changes made in it no longer count.
   * @param {string|HTMLElement} target
   * @returns {this}
   */
  removeForm(target) {
    const toRemove = resolveTargets(target).filter(f => this._forms.includes(f));
    if (!toRemove.length) return this;
    this._forms = this._forms.filter(f => !toRemove.includes(f));
    toRemove.forEach(form => this._detachForm(form));
    if (this._enabled) {
      this._refreshFields();
      this._update();
    }
    return this;
  }
}
