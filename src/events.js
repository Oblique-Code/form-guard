/**
 * @oblique-code/form-guard — events.js
 * Minimal, typed pub/sub event emitter. Zero dependencies.
 */

export class EventEmitter {
  constructor() {
    /** @type {Object.<string, Function[]>} */
    this._listeners = Object.create(null);
  }

  /**
   * Register an event listener.
   * @param {string} event
   * @param {Function} fn
   * @returns {this}
   */
  on(event, fn) {
    if (!this._listeners[event]) this._listeners[event] = [];
    this._listeners[event].push(fn);
    return this;
  }

  /**
   * Register a one-time event listener.
   * @param {string} event
   * @param {Function} fn
   * @returns {this}
   */
  once(event, fn) {
    const wrapper = (...args) => {
      fn(...args);
      this.off(event, wrapper);
    };
    wrapper._original = fn;
    return this.on(event, wrapper);
  }

  /**
   * Remove an event listener.
   * @param {string} event
   * @param {Function} fn
   * @returns {this}
   */
  off(event, fn) {
    if (!this._listeners[event]) return this;
    this._listeners[event] = this._listeners[event].filter(
      l => l !== fn && l._original !== fn
    );
    return this;
  }

  /**
   * Emit an event to all registered listeners.
   * @param {string} event
   * @param {...any} args
   */
  emit(event, ...args) {
    const listeners = this._listeners[event];
    if (!listeners || listeners.length === 0) return;
    // Snapshot the array in case listeners mutate it during iteration
    listeners.slice().forEach(fn => fn(...args));
  }

  /**
   * Remove all listeners for a given event, or all events if no event specified.
   * @param {string} [event]
   * @returns {this}
   */
  removeAllListeners(event) {
    if (event) {
      delete this._listeners[event];
    } else {
      this._listeners = Object.create(null);
    }
    return this;
  }
}
