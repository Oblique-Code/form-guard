import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from '../src/events.js';

describe('EventEmitter', () => {
  it('calls listeners with arguments', () => {
    const em = new EventEmitter();
    const fn = vi.fn();
    em.on('x', fn);
    em.emit('x', 1, 2);
    expect(fn).toHaveBeenCalledWith(1, 2);
  });

  it('off() removes a listener', () => {
    const em = new EventEmitter();
    const fn = vi.fn();
    em.on('x', fn).off('x', fn);
    em.emit('x');
    expect(fn).not.toHaveBeenCalled();
  });

  it('once() fires only once and can be removed by original fn', () => {
    const em = new EventEmitter();
    const fn = vi.fn();
    em.once('x', fn);
    em.emit('x');
    em.emit('x');
    expect(fn).toHaveBeenCalledTimes(1);

    const fn2 = vi.fn();
    em.once('y', fn2).off('y', fn2);
    em.emit('y');
    expect(fn2).not.toHaveBeenCalled();
  });

  it('is safe when a listener removes itself during emit', () => {
    const em = new EventEmitter();
    const b = vi.fn();
    const a = () => em.off('x', a);
    em.on('x', a).on('x', b);
    em.emit('x');
    expect(b).toHaveBeenCalledTimes(1);
  });

  it('removeAllListeners() clears one event or all', () => {
    const em = new EventEmitter();
    const a = vi.fn(), b = vi.fn();
    em.on('a', a).on('b', b);
    em.removeAllListeners('a');
    em.emit('a'); em.emit('b');
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
    em.removeAllListeners();
    em.emit('b');
    expect(b).toHaveBeenCalledTimes(1);
  });
});
