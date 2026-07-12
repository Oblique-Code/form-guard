// @oblique-code/form-guard/react — TypeScript declarations

import * as React from 'react';
import { FormGuard, FormGuardOptions, FormGuardTarget } from './index.js';

export interface UseFormGuardReturn {
  /** Ref to the underlying FormGuard instance. */
  guard: React.MutableRefObject<FormGuard | null>;
  /** Reset the guard (mark clean, re-snapshot). */
  reset: () => void;
  /** Returns current dirty state. */
  isDirty: () => boolean;
}

/**
 * React hook that attaches a FormGuard to a form element.
 *
 * @param target - A React ref pointing at the form element, or a CSS selector string.
 * @param options - FormGuard options.
 *
 * @example
 * function ProfileForm() {
 *   const formRef = useRef<HTMLFormElement>(null);
 *   const { guard, isDirty, reset } = useFormGuard(formRef, { modal: true });
 *   return <form ref={formRef}>...</form>;
 * }
 */
export declare function useFormGuard(
  target: React.RefObject<HTMLElement | null> | FormGuardTarget,
  options?: FormGuardOptions
): UseFormGuardReturn;

/**
 * HOC that injects guard props into the wrapped component.
 */
export declare function withFormGuard<P extends object>(
  Component: React.ComponentType<P & UseFormGuardReturn>,
  target: FormGuardTarget,
  options?: FormGuardOptions
): React.ComponentType<P>;
