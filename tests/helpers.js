/** Render HTML into document.body and return the first element. */
export function mount(html) {
  document.body.innerHTML = html;
  return document.body.firstElementChild;
}

/** Simulate a user typing into a field (sets value + fires input). */
export function type(el, value, event = 'input') {
  el.value = value;
  el.dispatchEvent(new Event(event, { bubbles: true }));
}

/** Toggle a checkbox/radio and fire change. */
export function check(el, checked = true) {
  el.checked = checked;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Wait for MutationObserver callbacks (microtask) to flush. */
export const flush = () => new Promise(r => setTimeout(r, 0));
