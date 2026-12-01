/**
 * @oblique-code/form-guard — router.js
 * One shared navigation interceptor for every FormGuard on the page.
 *
 * Global listeners (beforeunload, popstate, link clicks) are attached when the
 * first guard registers and removed when the last one unregisters, so N guards
 * never produce N prompts. Interception only happens while at least one guard
 * needs a prompt (enabled + dirty + the user hasn't already agreed to leave).
 *
 * A guard must implement:
 *   _needsPrompt(): boolean
 *   _confirmLeave(): Promise<boolean>   // shows the prompt
 *   _markLeft(): void                   // user agreed to leave via another guard's prompt
 */

/** @type {Set<any>} */
const guards = new Set();

let popLock     = false; // a popstate prompt is open
let skipPop     = false; // ignore the popstate caused by our own history.back()
let bypassClick = false; // ignore the click we re-dispatch after confirmation
let stayUrl     = null;  // URL where the form became dirty (popstate returns here)

function dirtyGuards() {
  return [...guards].filter(g => g._needsPrompt());
}

/** Prompt once on behalf of every dirty guard. */
async function confirmAll() {
  const dirty = dirtyGuards();
  if (!dirty.length) return true;
  const ok = await dirty[0]._confirmLeave();
  if (ok) dirty.slice(1).forEach(g => g._markLeft());
  return ok;
}

/* ── beforeunload ────────────────────────────────────────────────────── */
function onBeforeUnload(e) {
  if (!dirtyGuards().length) return;
  e.preventDefault();
  // Modern browsers ignore custom text, but returnValue triggers the dialog.
  e.returnValue = '';
  return '';
}

/* ── Link clicks ─────────────────────────────────────────────────────── */
/**
 * Would following this link leave the current page for another same-origin page?
 * External links are left to beforeunload; new tabs, downloads, special
 * protocols and in-page anchors never leave the page.
 * @param {HTMLAnchorElement} link
 */
function leavesPage(link) {
  const target = link.getAttribute('target');
  if (target && target !== '_self') return false;
  if (link.hasAttribute('download')) return false;

  const href = link.getAttribute('href');
  if (!href || href.startsWith('#')) return false;

  let url;
  try { url = new URL(href, window.location.href); } catch { return false; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:' && url.protocol !== window.location.protocol) return false;
  if (url.origin !== window.location.origin) return false;

  const here = window.location;
  if (url.hash && url.pathname === here.pathname && url.search === here.search) return false;
  return true;
}

async function onLinkClick(e) {
  if (bypassClick || e.defaultPrevented) return;
  // Let the browser handle new-tab / new-window / download gestures.
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (!(e.target instanceof Element)) return;

  const link = e.target.closest('a[href]');
  if (!link || !leavesPage(link)) return;
  if (!dirtyGuards().length) return;

  // Stop SPA routers (Next.js <Link>, React Router…) from navigating meanwhile.
  e.preventDefault();
  e.stopPropagation();

  if (!(await confirmAll())) return;

  // Replay the click so the app's router (or the browser) navigates as it
  // normally would — client-side routing keeps working.
  if (link.isConnected) {
    bypassClick = true;
    try { link.click(); } finally { bypassClick = false; }
  } else {
    window.location.assign(link.href);
  }
}

/* ── popstate (back / forward within the same document) ─────────────── */
async function onPopState() {
  if (skipPop) { skipPop = false; return; }
  if (popLock || !dirtyGuards().length) return;
  // Clicking an in-page #anchor (or going back over one) also fires popstate,
  // but the user never leaves the page.
  if (stayUrl && onlyHashChanged(stayUrl, window.location.href)) return;

  // The URL has already changed and popstate can't be cancelled, so put the
  // user back on the page with the form, then ask.
  history.pushState(null, '', stayUrl || window.location.href);

  popLock = true;
  let ok;
  try { ok = await confirmAll(); } finally { popLock = false; }

  if (ok) {
    // Undo our pushState: one step back lands where the user was heading.
    skipPop = true;
    history.back();
  }
}

/** Same page (path + query), different #fragment. */
function onlyHashChanged(a, b) {
  const u = new URL(a), v = new URL(b);
  return u.origin === v.origin && u.pathname === v.pathname && u.search === v.search && u.hash !== v.hash;
}

/* ── Registration ────────────────────────────────────────────────────── */
function attach() {
  window.addEventListener('beforeunload', onBeforeUnload);
  window.addEventListener('popstate', onPopState);
  document.addEventListener('click', onLinkClick, true);
}

function detach() {
  window.removeEventListener('beforeunload', onBeforeUnload);
  window.removeEventListener('popstate', onPopState);
  document.removeEventListener('click', onLinkClick, true);
  popLock = skipPop = bypassClick = false;
  stayUrl = null;
}

/** Start intercepting navigation on behalf of `guard`. */
export function registerGuard(guard) {
  if (guards.has(guard)) return;
  guards.add(guard);
  if (guards.size === 1) attach();
}

/** Stop intercepting for `guard`; listeners are removed with the last guard. */
export function unregisterGuard(guard) {
  if (guards.delete(guard) && guards.size === 0) detach();
}

/** Remember the URL the user is editing on (called when a guard turns dirty). */
export function noteDirty() {
  if (typeof window !== 'undefined') stayUrl = window.location.href;
}
