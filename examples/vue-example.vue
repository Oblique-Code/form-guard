<!--
  Vue 3 example — @oblique-code/form-guard/vue
  Works with Vue 3, Nuxt 3, Vite, and any Vue 3 project.
-->
<script setup>
import { ref }          from 'vue';
import { useFormGuard } from '@oblique-code/form-guard/vue';
import { onBeforeRouteLeave } from 'vue-router'; // optional — for SPA router integration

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
// Scoped to this component and removed on unmount (unlike router.beforeEach).
// confirmLeave() → true if clean or the user confirmed, false if they stayed.
onBeforeRouteLeave(() => guard.value?.confirmLeave() ?? true);

// ─── Rich editor (TinyMCE, Quill, etc.) ──────────────────────────────────
function onEditorChange() {
  setDirty(true); // manually flag dirty
}

async function handleSubmit(e) {
  // novalidate: submit fires even with an empty required field. Validate
  // yourself — form-guard also won't treat an invalid submit as a save.
  if (!e.target.checkValidity()) {
    e.target.reportValidity();
    return;
  }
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
        <label for="email">Email *</label>
        <input id="email" name="email" type="email" value="jane@example.com" required />
      </div>

      <!-- Required but empty on load — dirty while typed in, clean when cleared -->
      <div>
        <label for="company">Company *</label>
        <input id="company" name="company" type="text" value="" required />
      </div>

      <div>
        <label for="start">Start date</label>
        <input id="start" name="start" type="date" value="" />
      </div>

      <fieldset>
        <legend>Plan *</legend>
        <label><input type="radio" name="plan" value="free" required /> Free</label>
        <label><input type="radio" name="plan" value="pro" /> Pro</label>
      </fieldset>

      <div>
        <label for="role">Role</label>
        <select id="role" name="role">
          <option value="viewer">Viewer</option>
          <option value="editor" selected>Editor</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <!-- Rich editor stub — its content lives outside native fields, so it is
           ignored and flagged manually via onEditorChange -->
      <div>
        <label for="bio">Bio</label>
        <div id="bio" contenteditable="true" data-form-guard-ignore @input="onEditorChange">Product designer.</div>
      </div>

      <!-- Ignored field -->
      <input
        type="text"
        placeholder="Search (ignored)"
        data-form-guard-ignore
      />

      <div class="actions">
        <button type="submit">Save Changes</button>
        <!-- Native reset restores the original values; form-guard notices -->
        <button type="reset">Discard changes</button>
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
