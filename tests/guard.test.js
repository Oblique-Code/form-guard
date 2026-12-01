import { describe, it, expect, vi, afterEach } from 'vitest';
import { createFormGuard, FormGuard } from '../src/index.js';
import { mount, type, check, flush } from './helpers.js';

let guard;
afterEach(() => { guard?.destroy(); guard = null; document.body.innerHTML = ''; });

const FORM = `<form id="f"><input name="name" value="Jane"><input name="agree" type="checkbox"></form>`;
const q = sel => document.querySelector(sel);

describe('createFormGuard', () => {
  it('returns a FormGuard and accepts selector, element or array', () => {
    mount(`<div><form id="a"><input></form><form id="b"><input></form></div>`);
    guard = createFormGuard('#a');
    expect(guard).toBeInstanceOf(FormGuard);
    expect(guard._forms).toHaveLength(1);
    guard.destroy();
    guard = createFormGuard([q('#a'), '#b']);
    expect(guard._forms).toHaveLength(2);
  });

  it('starts clean', () => {
    mount(FORM);
    guard = createFormGuard('#f');
    expect(guard.isDirty()).toBe(false);
  });
});

describe('dirty tracking', () => {
  it('emits dirty/clean exactly on transitions', () => {
    mount(FORM);
    const onDirty = vi.fn(), onClean = vi.fn();
    guard = createFormGuard('#f', { onDirty, onClean });

    type(q('[name=name]'), 'Janet');
    type(q('[name=name]'), 'Janette');
    expect(guard.isDirty()).toBe(true);
    expect(onDirty).toHaveBeenCalledTimes(1);

    type(q('[name=name]'), 'Jane');
    expect(guard.isDirty()).toBe(false);
    expect(onClean).toHaveBeenCalledTimes(1);
  });

  it('tracks checkboxes via change', () => {
    mount(FORM);
    guard = createFormGuard('#f');
    check(q('[name=agree]'));
    expect(guard.isDirty()).toBe(true);
  });

  it('ignores fields marked data-form-guard-ignore', () => {
    mount(`<form id="f"><input id="s" data-form-guard-ignore></form>`);
    guard = createFormGuard('#f');
    type(q('#s'), 'search');
    expect(guard.isDirty()).toBe(false);
  });
});

describe('required fields that start empty', () => {
  const REQ = `<form id="f" novalidate>
    <input id="req" name="company" required value="">
    <input id="email" name="email" type="email" required value="">
    <input id="other" name="other" value="x">
  </form>`;

  it('typing makes the form dirty; clearing it again makes it clean', () => {
    mount(REQ);
    guard = createFormGuard('#f');
    type(q('#req'), 'Acme');
    expect(guard.isDirty()).toBe(true);
    type(q('#req'), '');
    expect(guard.isDirty()).toBe(false);
  });

  it('an invalid submit (required still empty) is not treated as a save', () => {
    mount(REQ);
    guard = createFormGuard('#f');
    type(q('#other'), 'changed');
    q('#f').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(guard.isDirty()).toBe(true);
  });

  it('an invalid value in a filled field also blocks the reset', () => {
    mount(REQ);
    guard = createFormGuard('#f');
    type(q('#req'), 'Acme');
    type(q('#email'), 'not-an-email');
    q('#f').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(guard.isDirty()).toBe(true);
  });

  it('once every required field is valid, submit resets', () => {
    mount(REQ);
    guard = createFormGuard('#f');
    type(q('#req'), 'Acme');
    type(q('#email'), 'a@b.co');
    q('#f').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(guard.isDirty()).toBe(false);
  });

  it('checking validity fires no "invalid" events (no surprise error UI)', () => {
    mount(REQ);
    guard = createFormGuard('#f');
    const onInvalid = vi.fn();
    q('#req').addEventListener('invalid', onInvalid);
    q('#f').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(onInvalid).not.toHaveBeenCalled();
  });

  it('disabled and ignored-but-valid fields do not block the reset', () => {
    mount(`<form id="f" novalidate><input id="a"><input required disabled></form>`);
    guard = createFormGuard('#f');
    type(q('#a'), 'x');
    q('#f').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(guard.isDirty()).toBe(false);
  });
});

describe('every field type: change → dirty, revert → clean', () => {
  it.each([
    ['text',           '',        'abc'],
    ['email',          '',        'a@b.co'],
    ['password',       '',        'secret'],
    ['search',         '',        'q'],
    ['tel',            '',        '+123'],
    ['url',            '',        'https://x.y'],
    ['number',         '',        '42'],
    ['number',         '5',       '6'],
    ['range',          '50',      '80'],
    ['date',           '',        '2026-12-01'],
    ['time',           '',        '09:30'],
    ['datetime-local', '',        '2026-12-01T09:30'],
    ['month',          '',        '2026-12'],
    ['week',           '',        '2026-W48'],
    ['color',          '#000000', '#ff0000'],
  ])('<input type="%s"> from %j to %j', (t, initial, next) => {
    mount(`<form id="f"><input id="i" type="${t}" value="${initial}"></form>`);
    guard = createFormGuard('#f');
    const el = q('#i');
    const start = el.value;
    type(el, next);
    expect(guard.isDirty()).toBe(true);
    type(el, start);
    expect(guard.isDirty()).toBe(false);
  });

  it('<textarea>', () => {
    mount(`<form id="f"><textarea id="i"></textarea></form>`);
    guard = createFormGuard('#f');
    type(q('#i'), 'hello');
    expect(guard.isDirty()).toBe(true);
    type(q('#i'), '');
    expect(guard.isDirty()).toBe(false);
  });

  it('<select> with an empty placeholder option', () => {
    mount(`<form id="f"><select id="i" required><option value="">Choose…</option><option value="a">A</option></select></form>`);
    guard = createFormGuard('#f');
    type(q('#i'), 'a', 'change');
    expect(guard.isDirty()).toBe(true);
    type(q('#i'), '', 'change');
    expect(guard.isDirty()).toBe(false);
  });

  it('<select multiple>', () => {
    mount(`<form id="f"><select id="i" multiple><option value="a">A</option><option value="b">B</option></select></form>`);
    guard = createFormGuard('#f');
    q('#i').options[1].selected = true;
    q('#i').dispatchEvent(new Event('change'));
    expect(guard.isDirty()).toBe(true);
    q('#i').options[1].selected = false;
    q('#i').dispatchEvent(new Event('change'));
    expect(guard.isDirty()).toBe(false);
  });

  it('radio group with nothing selected initially', () => {
    mount(`<form id="f"><input type="radio" name="p" id="r1" value="1" required><input type="radio" name="p" id="r2" value="2"></form>`);
    guard = createFormGuard('#f');
    check(q('#r1'));
    expect(guard.isDirty()).toBe(true);
    check(q('#r2'));            // browser unchecks r1 automatically
    expect(guard.isDirty()).toBe(true);
    check(q('#r2'), false);
    expect(guard.isDirty()).toBe(false);
  });

  it('checkbox', () => {
    mount(`<form id="f"><input type="checkbox" id="c" required></form>`);
    guard = createFormGuard('#f');
    check(q('#c'));
    expect(guard.isDirty()).toBe(true);
    check(q('#c'), false);
    expect(guard.isDirty()).toBe(false);
  });

  it('file input: choosing then clearing a file', () => {
    mount(`<form id="f"><input type="file" id="i"></form>`);
    guard = createFormGuard('#f');
    const el = q('#i');
    Object.defineProperty(el, 'files', { configurable: true, value: { length: 1 } });
    el.dispatchEvent(new Event('change'));
    expect(guard.isDirty()).toBe(true);
    Object.defineProperty(el, 'files', { configurable: true, value: { length: 0 } });
    el.dispatchEvent(new Event('change'));
    expect(guard.isDirty()).toBe(false);
  });

  it.each(['contenteditable', 'contenteditable="true"', 'contenteditable="plaintext-only"'])('%s (detectContentEditable: true)', attr => {
    mount(`<form id="f"><div id="e" ${attr}></div><div contenteditable="false"></div></form>`);
    guard = createFormGuard('#f', { detectContentEditable: true });
    const el = q('#e');
    el.innerHTML = '<b>hi</b>';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    expect(guard.isDirty()).toBe(true);
    el.innerHTML = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    expect(guard.isDirty()).toBe(false);
    expect(guard._fields).toHaveLength(1); // contenteditable="false" is not tracked
  });
});

describe('setDirty / reset', () => {
  it('setDirty(true) forces dirty; setDirty(false) re-evaluates fields', () => {
    mount(FORM);
    guard = createFormGuard('#f');
    guard.setDirty(true);
    expect(guard.isDirty()).toBe(true);
    guard.setDirty(false);
    expect(guard.isDirty()).toBe(false);

    type(q('[name=name]'), 'x');
    guard.setDirty(false);
    expect(guard.isDirty()).toBe(true); // real field change still dirty
  });

  it('reset() re-snapshots so current values become the baseline', () => {
    mount(FORM);
    guard = createFormGuard('#f');
    type(q('[name=name]'), 'Saved');
    guard.reset();
    expect(guard.isDirty()).toBe(false);
    type(q('[name=name]'), 'Jane');
    expect(guard.isDirty()).toBe(true);
  });

  it('form submit resets the guard', () => {
    mount(FORM);
    guard = createFormGuard('#f');
    type(q('[name=name]'), 'x');
    q('#f').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(guard.isDirty()).toBe(false);
  });

  it('reset() on a clean form does not emit clean', () => {
    mount(FORM);
    const onClean = vi.fn();
    guard = createFormGuard('#f', { onClean });
    guard.reset();
    expect(onClean).not.toHaveBeenCalled();
  });
});

describe('lifecycle', () => {
  it('disable() stops tracking, enable() resumes with a fresh snapshot', () => {
    mount(FORM);
    guard = createFormGuard('#f');
    guard.disable();
    type(q('[name=name]'), 'x');
    expect(guard.isDirty()).toBe(false);
    guard.enable();
    expect(guard.isDirty()).toBe(false);
    type(q('[name=name]'), 'y');
    expect(guard.isDirty()).toBe(true);
  });

  it('destroy() removes listeners and events', () => {
    mount(FORM);
    const onDirty = vi.fn();
    guard = createFormGuard('#f', { onDirty });
    guard.destroy();
    type(q('[name=name]'), 'x');
    expect(onDirty).not.toHaveBeenCalled();
  });
});

describe('dynamic forms', () => {
  it('picks up added fields without marking the form dirty', async () => {
    mount(FORM);
    guard = createFormGuard('#f');
    const input = document.createElement('input');
    input.name = 'extra';
    q('#f').appendChild(input);
    await flush();
    expect(guard.isDirty()).toBe(false);
    type(input, 'x');
    expect(guard.isDirty()).toBe(true);
  });

  it('addForm() / removeForm()', () => {
    mount(`<div><form id="a"><input id="ia"></form><form id="b"><input id="ib"></form></div>`);
    guard = createFormGuard('#a');
    guard.addForm('#b');
    type(q('#ib'), 'x');
    expect(guard.isDirty()).toBe(true);

    guard.removeForm('#b');
    guard.reset();
    type(q('#ib'), 'y');
    expect(guard.isDirty()).toBe(false); // removed form no longer tracked
  });

  it('removeForm() clears dirty state that came only from the removed form', () => {
    mount(`<div><form id="a"><input></form><form id="b"><input id="ib"></form></div>`);
    guard = createFormGuard(['#a', '#b']);
    type(q('#ib'), 'x');
    guard.removeForm('#b');
    expect(guard.isDirty()).toBe(false);
  });
});

describe('dynamic forms (regressions)', () => {
  it('addForm() keeps unsaved changes in forms already guarded', () => {
    mount(`<div><form id="a"><input id="ia"></form><form id="b"><input id="ib"></form></div>`);
    guard = createFormGuard('#a');
    type(q('#ia'), 'x');
    guard.addForm('#b');
    expect(guard.isDirty()).toBe(true);
  });

  it('removeForm() disconnects the removed form\'s observer and submit handler', async () => {
    mount(`<div><form id="a"><input></form><form id="b"><input></form></div>`);
    guard = createFormGuard(['#a', '#b']);
    guard.removeForm('#b');
    expect(guard._observers.has(q('#b'))).toBe(false);
    expect(guard._formHandlers.has(q('#b'))).toBe(false);
  });

  it('removing the only changed field makes the form clean again', async () => {
    mount(`<form id="f"><input id="keep"><div id="row"><input id="gone"></div></form>`);
    guard = createFormGuard('#f');
    type(q('#gone'), 'x');
    q('#row').remove();
    await flush();
    expect(guard.isDirty()).toBe(false);
  });

  it('native form reset returns the form to clean', async () => {
    mount(`<form id="f"><input name="a" value="orig"></form>`);
    guard = createFormGuard('#f');
    type(q('[name=a]'), 'changed');
    q('#f').reset();
    await flush();
    expect(guard.isDirty()).toBe(false);
  });
});

describe('confirmLeave', () => {
  it('resolves true immediately when clean', async () => {
    mount(FORM);
    guard = createFormGuard('#f', { modal: false });
    const confirm = vi.spyOn(window, 'confirm');
    expect(await guard.confirmLeave()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('uses window.confirm when modal:false and emits leave on confirm', async () => {
    mount(FORM);
    const onLeave = vi.fn();
    guard = createFormGuard('#f', { modal: false, message: 'Sure?', onLeave });
    guard.setDirty(true);

    vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    expect(await guard.confirmLeave()).toBe(false);
    expect(onLeave).not.toHaveBeenCalled();

    vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
    expect(await guard.confirmLeave()).toBe(true);
    expect(window.confirm).toHaveBeenCalledWith('Sure?');
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it('does not prompt again after the user agreed to leave, until the next edit', async () => {
    mount(FORM);
    guard = createFormGuard('#f', { modal: false });
    type(q('[name=name]'), 'x');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    await guard.confirmLeave();
    expect(await guard.confirmLeave()).toBe(true);
    expect(confirm).toHaveBeenCalledTimes(1);

    type(q('[name=name]'), 'y');
    await guard.confirmLeave();
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('concurrent calls share one prompt', async () => {
    mount(FORM);
    guard = createFormGuard('#f', { modal: false });
    guard.setDirty(true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onBefore = vi.fn();
    guard.on('beforeLeave', onBefore);
    const [a, b] = await Promise.all([guard.confirmLeave(), guard.confirmLeave()]);
    expect([a, b]).toEqual([false, false]);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(onBefore).toHaveBeenCalledTimes(1);
  });

  it('a disabled guard never prompts', async () => {
    mount(FORM);
    guard = createFormGuard('#f', { modal: false });
    guard.setDirty(true);
    guard.disable();
    const confirm = vi.spyOn(window, 'confirm');
    expect(await guard.confirmLeave()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('beforeLeave can cancel navigation without prompting', async () => {
    mount(FORM);
    guard = createFormGuard('#f', { modal: false, onBeforeLeave: e => e.preventDefault() });
    guard.setDirty(true);
    const confirm = vi.spyOn(window, 'confirm');
    expect(await guard.confirmLeave()).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
  });
});
