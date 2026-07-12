/**
 * @oblique-code/form-guard/react
 * React hook adapter. Peer-depends on react >= 16.8.
 *
 * @example
 * import { useFormGuard } from '@oblique-code/form-guard/react';
 *
 * function ProfileForm() {
 *   const formRef = useRef(null);
 *   const { guard } = useFormGuard(formRef, { modal: true });
 *
 *   return <form ref={formRef}>...</form>;
 * }
 */

import { useEffect, useRef, useCallback, createElement } from 'react';
import { FormGuard } from './guard.js';

/**
 * React hook that attaches a FormGuard to a form element.
 *
 * @param {React.RefObject<HTMLElement>|string} target
 *   Either a React ref pointing at the form element, or a CSS selector string.
 * @param {object} [options]  FormGuard options.
 * @returns {{ guard: React.MutableRefObject<FormGuard|null>, reset: Function, isDirty: Function }}
 */
export function useFormGuard(target, options) {
  const guardRef = useRef(null);

  useEffect(() => {
    // Resolve the target
    const el = target && typeof target === 'object' && 'current' in target
      ? target.current
      : target;

    if (!el) return;

    const guard = new FormGuard(el, options);
    guardRef.current = guard;

    return () => {
      guard.destroy();
      guardRef.current = null;
    };
    // We intentionally only run on mount/unmount.
    // Options should be stable (memoised by the caller if needed).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reset = useCallback(() => {
    guardRef.current?.reset();
  }, []);

  const isDirty = useCallback(() => {
    return guardRef.current?.isDirty() ?? false;
  }, []);

  return { guard: guardRef, reset, isDirty };
}

/**
 * Higher-order component variant — wraps a component and provides guard props.
 * @param {React.ComponentType} Component
 * @param {string|HTMLElement|Array} target
 * @param {object} [options]
 * @returns {React.ComponentType}
 */
export function withFormGuard(Component, target, options) {
  return function WrappedWithFormGuard(props) {
    const guardProps = useFormGuard(target, options);
    // Use createElement to avoid requiring a JSX transform in the build step
    return createElement(Component, Object.assign({}, props, guardProps));
  };
}
