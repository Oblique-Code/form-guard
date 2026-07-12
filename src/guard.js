/**
 * @oblique-code/form-guard — guard.js
 * Core FormGuard class. Orchestrates all modules.
 */

import { EventEmitter }               from './events.js';
import { getFields }                  from './utils.js';
import { takeSnapshot, compareToSnapshot } from './snapshot.js';
import { createObserver }             from './observer.js';
import { createRouter }               from './router.js';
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

    this._emitter       = new EventEmitter();
    this._forms         = resolveTargets(target);
    this._fields        = [];
    this._snapshot      = new Map();
    this._dirty         = false;
    this._manualDirty   = false;
    this._enabled       = false;

    /** @type {Map<HTMLElement, Function>} */
    this._fieldHandlers  = new Map();
    /** @type {Map<HTMLElement, Function>} */
    this._submitHandlers = new Map();
    /** @type {Array<MutationObserver|{disconnect:Function}>} */
    this._observers      = [];

    this._router = createRouter();
    this._router.setHandler(() => this._confirmLeave());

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

  /* ── Internal ─────────────────────────────────────────────────────── */

  _collectFields() {
    const all = [];
    for (const form of this._forms) all.push(...getFields(form, this._opts));
    return all;
  }

  _snapshotNow() {
    this._fields   = this._collectFields();
    this._snapshot = takeSnapshot(this._fields);
    this._dirty    = false;
    this._manualDirty = false;
  }

  _attachFieldListeners() {
    for (const el of this._fields) {
      if (this._fieldHandlers.has(el)) continue; // already attached
      const handler = () => this._evaluateDirty();
      // Use both input + change to cover all field types
      el.addEventListener('input',  handler);
      el.addEventListener('change', handler);
      this._fieldHandlers.set(el, handler);
    }
  }

  _detachFieldListeners() {
    this._fieldHandlers.forEach((handler, el) => {
      el.removeEventListener('input',  handler);
      el.removeEventListener('change', handler);
    });
    this._fieldHandlers.clear();
  }

  _attachSubmitListeners() {
    for (const form of this._forms) {
      if (this._submitHandlers.has(form)) continue;
      const handler = () => this.reset();
      form.addEventListener('submit', handler);
      this._submitHandlers.set(form, handler);
    }
  }

  _detachSubmitListeners() {
    this._submitHandlers.forEach((handler, form) => {
      form.removeEventListener('submit', handler);
    });
    this._submitHandlers.clear();
  }

  _setupObservers() {
    if (!this._opts.observeMutations) return;
    for (const form of this._forms) {
      const obs = createObserver(form, () => this._onMutation());
      this._observers.push(obs);
    }
  }

  _teardownObservers() {
    this._observers.forEach(obs => obs.disconnect());
    this._observers = [];
  }

  /** Called when MutationObserver detects field changes in the DOM. */
  _onMutation() {
    const wasDirty = this._dirty || this._manualDirty;

    // Re-wire listeners for any new fields
    this._detachFieldListeners();
    this._fields = this._collectFields();

    if (!wasDirty) {
      // Update snapshot to include newly added fields at their current value
      this._snapshot = takeSnapshot(this._fields);
    }

    this._attachFieldListeners();
  }

  /** Re-evaluate dirty state and emit events when it changes. */
  _evaluateDirty() {
    const prev = this._dirty;
    this._dirty = this._manualDirty || compareToSnapshot(this._fields, this._snapshot);

    if (this._dirty && !prev) {
      this._emitter.emit('dirty');
    } else if (!this._dirty && prev) {
      this._emitter.emit('clean');
    }
  }

  /**
   * Ask user to confirm leaving. Returns true if navigation should proceed.
   * @returns {Promise<boolean>}
   */
  async _confirmLeave() {
    if (!this._dirty && !this._manualDirty) return true;

    // Fire beforeLeave — listener can call e.preventDefault() to block
    let cancelled = false;
    this._emitter.emit('beforeLeave', {
      preventDefault() { cancelled = true; },
    });
    if (cancelled) return false;

    let confirmed;
    if (this._opts.modal) {
      confirmed = await createModal(this._opts.modalOptions);
    } else {
      confirmed = window.confirm(this._opts.message);
    }

    if (confirmed) this._emitter.emit('leave');
    return confirmed;
  }

  /* ── Public API ───────────────────────────────────────────────────── */

  /**
   * Enable the guard (called automatically on construction).
   * @returns {this}
   */
  enable() {
    if (this._enabled) return this;
    this._enabled = true;
    this._snapshotNow();
    this._attachFieldListeners();
    this._attachSubmitListeners();
    this._setupObservers();
    this._router.enable();
    return this;
  }

  /**
   * Temporarily disable the guard without destroying it.
   * @returns {this}
   */
  disable() {
    if (!this._enabled) return this;
    this._enabled = false;
    this._detachFieldListeners();
    this._detachSubmitListeners();
    this._teardownObservers();
    this._router.disable();
    return this;
  }

  /**
   * Permanently destroy the guard and release all resources.
   * @returns {this}
   */
  destroy() {
    this.disable();
    this._router.destroy();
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
   * @param {boolean} [value=true]
   * @returns {this}
   */
  setDirty(value = true) {
    const prev = this.isDirty();
    this._manualDirty = value;

    if (!value) {
      // Re-evaluate actual field state
      this._dirty = compareToSnapshot(this._fields, this._snapshot);
    } else {
      this._dirty = true;
    }

    const curr = this.isDirty();
    if (curr && !prev) this._emitter.emit('dirty');
    if (!curr && prev) this._emitter.emit('clean');
    return this;
  }

  /**
   * Mark the form as clean and re-snapshot current field values.
   * Call this after a successful save.
   * @returns {this}
   */
  reset() {
    this._manualDirty = false;
    this._snapshotNow();
    this._attachFieldListeners(); // ensure any new fields are wired
    this._emitter.emit('clean');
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
   * Useful for SPA router integration.
   * @returns {Promise<boolean>}
   */
  confirmLeave() {
    return this._confirmLeave();
  }

  /**
   * Dynamically add a form (or selector) to be guarded.
   * @param {string|HTMLElement} target
   * @returns {this}
   */
  addForm(target) {
    const newForms = resolveTargets(target).filter(f => !this._forms.includes(f));
    if (!newForms.length) return this;
    this._forms.push(...newForms);
    if (this._enabled) {
      this._detachFieldListeners();
      this._fields = this._collectFields();
      this._snapshot = takeSnapshot(this._fields);
      this._attachFieldListeners();
      this._attachSubmitListeners();
      if (this._opts.observeMutations) {
        for (const form of newForms) {
          this._observers.push(createObserver(form, () => this._onMutation()));
        }
      }
    }
    return this;
  }

  /**
   * Stop guarding a specific form.
   * @param {string|HTMLElement} target
   * @returns {this}
   */
  removeForm(target) {
    const toRemove = resolveTargets(target);
    this._forms = this._forms.filter(f => !toRemove.includes(f));
    if (this._enabled) {
      this._detachFieldListeners();
      this._fields = this._collectFields();
      this._snapshot = takeSnapshot(this._fields);
      this._attachFieldListeners();
    }
    return this;
  }
}
