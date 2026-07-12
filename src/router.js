/**
 * @oblique-code/form-guard — router.js
 * Intercepts browser navigation (beforeunload, popstate) and internal link clicks.
 * The `navigate` handler is an async function returning true (allow) or false (block).
 */

/**
 * @typedef {() => Promise<boolean>} NavigateHandler
 */

/**
 * Creates a navigation interceptor.
 * @returns {RouterInterceptor}
 */
export function createRouter() {
  /** @type {NavigateHandler|null} */
  let _handler = null;
  let _enabled = false;
  let _popLock = false; // prevent recursive popstate handling

  /* ── beforeunload ──────────────────────────────────────────────────── */
  function onBeforeUnload(e) {
    if (!_enabled) return;
    e.preventDefault();
    // Modern browsers ignore custom messages, but returnValue triggers the dialog
    e.returnValue = '';
    return '';
  }

  /* ── Link clicks ───────────────────────────────────────────────────── */
  async function onLinkClick(e) {
    if (!_enabled || !_handler) return;

    const link = /** @type {HTMLElement} */ (e.target).closest('a[href]');
    if (!link) return;

    const href = link.getAttribute('href');
    if (!href) return;

    // Skip: external, hash-only, special protocols, new tabs
    if (
      link.getAttribute('target') === '_blank' ||
      href.startsWith('#') ||
      href.startsWith('javascript:') || // eslint-disable-line no-script-url
      href.startsWith('mailto:') ||
      href.startsWith('tel:') ||
      href.startsWith('data:') ||
      isExternal(href)
    ) return;

    e.preventDefault();
    const allowed = await _handler();
    if (allowed) window.location.href = href;
  }

  /* ── popstate (browser back/forward) ──────────────────────────────── */
  async function onPopState() {
    if (!_enabled || !_handler || _popLock) return;

    // We can't cancel popstate after the fact, so save the URL we were at,
    // push a sentinel entry to re-add a history slot, then ask the user.
    const currentUrl = window.location.href;

    // Temporarily push back so the user stays visually while we ask
    history.pushState(null, '', currentUrl);

    _popLock = true;
    const allowed = await _handler();
    _popLock = false;

    if (allowed) {
      // Go back one extra step (the sentinel we just pushed + the original back)
      history.go(-2);
    }
    // If not allowed — the sentinel keeps them on the current page (nothing to do)
  }

  /* ── Registered listeners (kept for cleanup) ───────────────────────── */
  let _linkClickRef  = null;
  let _popStateRef   = null;
  let _beforeUnloadRef = null;

  return {
    /**
     * Set the async confirmation handler.
     * @param {NavigateHandler} fn
     */
    setHandler(fn) {
      _handler = fn;
    },

    enable() {
      if (_enabled) return;
      _enabled = true;

      _beforeUnloadRef = onBeforeUnload;
      window.addEventListener('beforeunload', _beforeUnloadRef);

      _linkClickRef = onLinkClick;
      document.addEventListener('click', _linkClickRef, true);

      _popStateRef = onPopState;
      window.addEventListener('popstate', _popStateRef);
    },

    disable() {
      _enabled = false;
    },

    destroy() {
      _enabled = false;

      if (_beforeUnloadRef) {
        window.removeEventListener('beforeunload', _beforeUnloadRef);
        _beforeUnloadRef = null;
      }
      if (_linkClickRef) {
        document.removeEventListener('click', _linkClickRef, true);
        _linkClickRef = null;
      }
      if (_popStateRef) {
        window.removeEventListener('popstate', _popStateRef);
        _popStateRef = null;
      }
    },
  };
}

/**
 * Returns true if `href` points to a different origin.
 * @param {string} href
 * @returns {boolean}
 */
function isExternal(href) {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(href, window.location.href);
    return url.origin !== window.location.origin;
  } catch {
    return false;
  }
}
