// @oblique-code/form-guard/vue — TypeScript declarations

import { Ref } from 'vue';
import { FormGuard, FormGuardOptions, FormGuardTarget } from './index.js';

export interface UseFormGuardReturn {
  /** Reactive ref to the underlying FormGuard instance. */
  guard: Ref<FormGuard | null>;
  /** Reactive ref that reflects the current dirty state. */
  isDirty: Ref<boolean>;
  /** Reset the guard (mark clean, re-snapshot). */
  reset: () => void;
  /** Manually set the dirty state (e.g. for rich editors). */
  setDirty: (value?: boolean) => void;
}

/**
 * Vue 3 composable that attaches a FormGuard to a form element.
 *
 * @param target - A CSS selector, a DOM element, or a Vue template ref.
 * @param options - FormGuard options.
 *
 * @example
 * <script setup>
 * import { useFormGuard } from '@oblique-code/form-guard/vue';
 * const formRef = ref(null);
 * const { isDirty, reset } = useFormGuard(formRef, { modal: true });
 * </script>
 *
 * <template>
 *   <form ref="formRef">...</form>
 *   <span v-if="isDirty">Unsaved changes</span>
 * </template>
 */
export declare function useFormGuard(
  target: Ref<HTMLElement | null> | FormGuardTarget,
  options?: FormGuardOptions
): UseFormGuardReturn;
