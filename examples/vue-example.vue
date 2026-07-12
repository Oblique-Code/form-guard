<!--
  Vue 3 example — @oblique-code/form-guard/vue
  Works with Vue 3, Nuxt 3, Vite, and any Vue 3 project.
-->
<script setup>
import { ref }          from 'vue';
import { useFormGuard } from '@oblique-code/form-guard/vue';
import { useRouter }    from 'vue-router'; // optional — for SPA router integration

// ─── Option A: Pass a template ref ────────────────────────────────────────
const formRef = ref(null);

const { guard, isDirty, reset, setDirty } = useFormGuard(formRef, {
  modal: true,
  modalOptions: {
    title:       'Leave without saving?',
    description: 'Your changes will be discarded.',
    confirmText: 'Leave',
    cancelText:  'Keep editing',
  },
  onDirty:  () => console.log('[form-guard] dirty'),
  onClean:  () => console.log('[form-guard] clean'),
  onLeave:  () => console.log('[form-guard] user left'),
});

// ─── Option B: Pass a CSS selector ────────────────────────────────────────
// const { isDirty, reset } = useFormGuard('#my-form', { modal: true });

// ─── Vue Router integration ───────────────────────────────────────────────
const router = useRouter();

router.beforeEach(async () => {
  // confirmLeave() returns true if clean or user confirmed — allows navigation
  // returns false if user chose to stay — cancels navigation
  return guard.value?.confirmLeave() ?? true;
});

// ─── Rich editor (TinyMCE, Quill, etc.) ──────────────────────────────────
function onEditorChange() {
  setDirty(true); // manually flag dirty
}

async function handleSubmit() {
  // ... your save API call ...
  reset(); // mark clean after save
}
</script>

<template>
  <div>
    <!-- Unsaved changes banner (reactive) -->
    <transition name="fade">
      <div v-if="isDirty" class="unsaved-banner">
        ⚠️ You have unsaved changes
      </div>
    </transition>

    <form ref="formRef" id="profile-form" @submit.prevent="handleSubmit" novalidate>
      <div>
        <label for="name">Name</label>
        <input id="name" name="name" type="text" value="Jane Doe" />
      </div>

      <div>
        <label for="email">Email</label>
        <input id="email" name="email" type="email" value="jane@example.com" />
      </div>

      <div>
        <label for="role">Role</label>
        <select id="role" name="role">
          <option value="viewer">Viewer</option>
          <option value="editor" selected>Editor</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <!-- Rich editor stub — call onEditorChange when editor content changes -->
      <div>
        <label for="bio">Bio</label>
        <textarea id="bio" name="bio" @input="onEditorChange">Product designer.</textarea>
      </div>

      <!-- Ignored field -->
      <input
        type="text"
        placeholder="Search (ignored)"
        data-form-guard-ignore
      />

      <div class="actions">
        <button type="submit">Save Changes</button>
        <button type="button" @click="reset">Reset</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.unsaved-banner {
  padding: 10px 16px;
  background: #fef3c7;
  color: #92400e;
  border-radius: 8px;
  margin-bottom: 16px;
  font-size: 14px;
}

.fade-enter-active, .fade-leave-active { transition: opacity 0.2s ease; }
.fade-enter-from, .fade-leave-to       { opacity: 0; }

.actions { display: flex; gap: 10px; margin-top: 16px; }
</style>
