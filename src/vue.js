/**
 * @oblique-code/form-guard/vue
 * Vue 3 composable adapter. Peer-depends on vue >= 3.0.
 *
 * @example
 * import { useFormGuard } from '@oblique-code/form-guard/vue';
 *
 * const { guard, isDirty, reset } = useFormGuard('#profile-form', { modal: true });
 */

import { onMounted, onBeforeUnmount, ref, isRef } from 'vue';
import { FormGuard } from './guard.js';

/**
 * Vue 3 composable that attaches a FormGuard to a form element.
 *
 * @param {string | HTMLElement | import('vue').Ref<HTMLElement|null>} target
 *   A CSS selector, a DOM element, or a template ref (ref(null)).
 * @param {object} [options]  FormGuard options.
 * @returns {{
 *   guard: import('vue').Ref<FormGuard|null>,
 *   isDirty: import('vue').Ref<boolean>,
 *   reset: () => void,
 *   setDirty: (value?: boolean) => void
 * }}
 */
export function useFormGuard(target, options) {
  /** @type {import('vue').Ref<FormGuard|null>} */
  const guard    = ref(null);
  /** @type {import('vue').Ref<boolean>} */
  const isDirty  = ref(false);

  onMounted(() => {
    const el = isRef(target) ? target.value : target;
    if (!el) return;

    const g = new FormGuard(el, {
      ...options,
      onDirty:  () => { isDirty.value = true;  options?.onDirty?.();  },
      onClean:  () => { isDirty.value = false; options?.onClean?.();  },
    });

    guard.value = g;
    isDirty.value = g.isDirty();
  });

  onBeforeUnmount(() => {
    guard.value?.destroy();
    guard.value = null;
  });

  function reset() {
    guard.value?.reset();
    isDirty.value = false;
  }

  /**
   * @param {boolean} [value]
   */
  function setDirty(value = true) {
    guard.value?.setDirty(value);
    isDirty.value = guard.value?.isDirty() ?? value;
  }

  return { guard, isDirty, reset, setDirty };
}
