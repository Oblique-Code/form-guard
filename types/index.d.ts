// @oblique-code/form-guard — TypeScript declarations

export interface ModalOptions {
  /** Dialog title. @default 'Unsaved Changes' */
  title?: string;
  /** Dialog body text. @default 'You have unsaved changes. Are you sure you want to leave?' */
  description?: string;
  /** Confirm button label. @default 'Leave' */
  confirmText?: string;
  /** Cancel button label. @default 'Stay' */
  cancelText?: string;
  /** Extra CSS class(es) on the confirm button. */
  confirmClass?: string;
  /** Extra CSS class(es) on the cancel button. */
  cancelClass?: string;
}

export interface FormGuardOptions {
  /**
   * Message shown in the native browser confirm dialog (when modal: false).
   * @default 'You have unsaved changes. Are you sure you want to leave?'
   */
  message?: string;

  /**
   * Use the built-in accessible modal instead of window.confirm().
   * @default true
   */
  modal?: boolean;

  /** Track `<input type="file">` changes. @default true */
  detectFiles?: boolean;

  /** Track [contenteditable] elements. @default false */
  detectContentEditable?: boolean;

  /** Track disabled form fields. @default false */
  detectDisabledFields?: boolean;

  /** Ignore fields with type="hidden" or display:none. @default false */
  ignoreHiddenFields?: boolean;

  /**
   * Watch for dynamically added/removed fields via MutationObserver.
   * @default true
   */
  observeMutations?: boolean;

  /** Custom modal text and button class overrides. */
  modalOptions?: ModalOptions;

  /** Callback shorthand — called when form becomes dirty. */
  onDirty?: () => void;

  /** Callback shorthand — called when form returns to clean state. */
  onClean?: () => void;

  /**
   * Callback shorthand — called before the leave confirmation is shown.
   * Call `event.preventDefault()` to programmatically cancel navigation.
   */
  onBeforeLeave?: (event: { preventDefault(): void }) => void;

  /** Callback shorthand — called after the user confirms leaving. */
  onLeave?: () => void;
}

export type FormGuardTarget =
  | string
  | HTMLElement
  | Array<string | HTMLElement>;

/** Event names emitted by FormGuard. */
export type FormGuardEvent = 'dirty' | 'clean' | 'beforeLeave' | 'leave';

export declare class FormGuard {
  constructor(target: FormGuardTarget, options?: FormGuardOptions);

  /** Enable the guard (called automatically on construction). */
  enable(): this;

  /**
   * Temporarily disable the guard without destroying it.
   * All listeners and observers are removed; call enable() to restore.
   */
  disable(): this;

  /**
   * Permanently destroy the guard and release all resources.
   * The instance should not be used after this call.
   */
  destroy(): this;

  /** Returns true if the form has unsaved changes. */
  isDirty(): boolean;

  /**
   * Manually set the dirty state.
   * Use this for rich text editors (TinyMCE, Quill, etc.) that manage
   * their own value outside of native form fields.
   * @param value - true = dirty, false = re-evaluate from field state
   */
  setDirty(value?: boolean): this;

  /**
   * Mark the form as clean and re-snapshot the current field values.
   * Call this after a successful AJAX save.
   */
  reset(): this;

  /**
   * Register an event listener.
   * - `'dirty'`       — fired when form transitions to dirty
   * - `'clean'`       — fired when form transitions back to clean
   * - `'beforeLeave'` — fired before the leave prompt; call e.preventDefault() to block
   * - `'leave'`       — fired after the user confirms leaving
   */
  on(event: 'dirty' | 'clean' | 'leave', listener: () => void): this;
  on(event: 'beforeLeave', listener: (e: { preventDefault(): void }) => void): this;
  on(event: string, listener: (...args: unknown[]) => void): this;

  /** Remove a previously registered listener. */
  off(event: FormGuardEvent, listener: (...args: unknown[]) => void): this;

  /**
   * Programmatically trigger the leave confirmation flow.
   * Returns true if the user confirms (or form is clean), false otherwise.
   * Use this for SPA router integration.
   *
   * Resolves true immediately while the guard is disabled. Concurrent calls
   * share one prompt.
   *
   * @example
   * // Programmatic navigation (e.g. Next.js App Router)
   * if (await guard.confirmLeave()) router.push('/dashboard');
   *
   * // Vue Router (inside the component)
   * onBeforeRouteLeave(() => guard.confirmLeave());
   */
  confirmLeave(): Promise<boolean>;

  /**
   * Dynamically add a form (or selector) to be guarded.
   * @param target - CSS selector or HTMLElement
   */
  addForm(target: string | HTMLElement): this;

  /**
   * Stop guarding a specific form without destroying the entire guard.
   * @param target - CSS selector or HTMLElement
   */
  removeForm(target: string | HTMLElement): this;
}

/**
 * Convenience factory — equivalent to `new FormGuard(target, options)`.
 *
 * @example
 * const guard = createFormGuard('#profile-form', {
 *   modal: true,
 *   onDirty: () => console.log('dirty!'),
 * });
 */
export declare function createFormGuard(
  target: FormGuardTarget,
  options?: FormGuardOptions
): FormGuard;
