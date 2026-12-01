import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createFormGuard } from '../src/index.js';
import { mount, type, flush } from './helpers.js';

const guards = [];
function make(sel = '#f', opts = {}) {
  const g = createFormGuard(sel, { modal: false, ...opts });
  guards.push(g);
  return g;
}
afterEach(() => {
  guards.splice(0).forEach(g => g.destroy());
  document.body.innerHTML = '';
});

function fireBeforeUnload() {
  const e = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
}

/**
 * Click a link and report whether form-guard blocked it. A window-level
 * listener records the decision and then cancels jsdom's (unimplemented)
 * navigation. Replayed clicks (after confirmation) are cancelled the same way.
 */
function clickLink(href, attrs = '', init = {}) {
  document.body.insertAdjacentHTML('beforeend', `<a id="l" href="${href}" ${attrs}>go</a>`);
  const link = document.getElementById('l');
  let blocked = true; // stays true if the event never reaches window (stopPropagation)
  const sink = ev => { blocked = ev.defaultPrevented; ev.preventDefault(); };
  window.addEventListener('click', sink);
  measuring = true;
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
  measuring = false;
  window.removeEventListener('click', sink);
  return blocked;
}

// Cancel any replayed click's navigation so jsdom doesn't log "Not implemented".
let measuring = false;
const noNav = e => { if (!measuring) e.preventDefault(); };
beforeEach(() => window.addEventListener('click', noNav));
afterEach(() => window.removeEventListener('click', noNav));

describe('beforeunload', () => {
  it('prompts when the form is dirty', () => {
    mount(`<form id="f"><input></form>`);
    make().setDirty(true);
    expect(fireBeforeUnload()).toBe(true);
  });

  it('does not prompt when the form is clean', () => {
    mount(`<form id="f"><input></form>`);
    make();
    expect(fireBeforeUnload()).toBe(false);
  });

  it('does not prompt when disabled or destroyed', () => {
    mount(`<form id="f"><input></form>`);
    const g = make();
    g.setDirty(true);
    g.disable();
    expect(fireBeforeUnload()).toBe(false);
    g.enable();
    g.setDirty(true);
    g.destroy();
    expect(fireBeforeUnload()).toBe(false);
  });

  it('does not prompt again once the user confirmed leaving (no double dialog)', async () => {
    mount(`<form id="f"><input></form>`);
    const g = make();
    g.setDirty(true);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await g.confirmLeave();
    expect(fireBeforeUnload()).toBe(false);
  });
});

describe('link interception', () => {
  it.each([
    ['https://example.com/x', ''],
    ['#section', ''],
    ['#', ''],
    ['mailto:a@b.c', ''],
    ['javascript:void(0)', ''],
    ['/page', 'target="_blank"'],
    ['/page', 'download'],
  ])('lets %s %s through untouched', (href, attrs) => {
    mount(`<form id="f"><input></form>`);
    make().setDirty(true);
    expect(clickLink(href, attrs)).toBe(false);
  });

  it('lets in-page anchors on the current URL through', () => {
    mount(`<form id="f"><input></form>`);
    make().setDirty(true);
    expect(clickLink(`${location.pathname}#part`)).toBe(false);
  });

  it.each([
    ['ctrlKey', { ctrlKey: true }],
    ['metaKey', { metaKey: true }],
    ['shiftKey', { shiftKey: true }],
    ['middle button', { button: 1 }],
  ])('lets %s clicks through (open in new tab)', (_, init) => {
    mount(`<form id="f"><input></form>`);
    make().setDirty(true);
    expect(clickLink('/other', '', init)).toBe(false);
  });

  it('does not intercept links when the form is clean', () => {
    mount(`<form id="f"><input></form>`);
    make();
    expect(clickLink('/other')).toBe(false);
  });

  it('blocks same-origin links when dirty and the user stays', async () => {
    mount(`<form id="f"><input></form>`);
    make().setDirty(true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const appRouter = vi.fn();
    document.addEventListener('click', appRouter);
    expect(clickLink('/other')).toBe(true);
    await flush();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(appRouter).not.toHaveBeenCalled(); // SPA router never saw the click
    document.removeEventListener('click', appRouter);
  });

  it('replays the click after confirmation so the app router can navigate', async () => {
    mount(`<form id="f"><input></form>`);
    make().setDirty(true);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const seen = [];
    const appRouter = e => { seen.push(e.defaultPrevented); e.preventDefault(); };
    document.addEventListener('click', appRouter);

    document.body.insertAdjacentHTML('beforeend', `<a id="l" href="/other">go</a>`);
    document.getElementById('l').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    await flush();

    expect(seen).toEqual([false]); // router got exactly one, un-prevented click
    document.removeEventListener('click', appRouter);
  });
});

describe('multiple guards', () => {
  it('prompt only once for one navigation and all emit leave', async () => {
    mount(`<div><form id="a"><input></form><form id="b"><input></form></div>`);
    const leaveA = vi.fn(), leaveB = vi.fn();
    make('#a', { onLeave: leaveA }).setDirty(true);
    make('#b', { onLeave: leaveB }).setDirty(true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);

    clickLink('/other');
    await flush();

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(leaveA).toHaveBeenCalledTimes(1);
    expect(leaveB).toHaveBeenCalledTimes(1);
  });

  it('keep listening until the last guard is destroyed', () => {
    mount(`<div><form id="a"><input></form><form id="b"><input></form></div>`);
    const a = make('#a');
    const b = make('#b');
    b.setDirty(true);
    a.destroy();
    expect(fireBeforeUnload()).toBe(true);
  });
});

describe('popstate', () => {
  const popstate = () => window.dispatchEvent(new PopStateEvent('popstate'));

  it('does nothing when the form is clean', () => {
    mount(`<form id="f"><input></form>`);
    make();
    const push = vi.spyOn(history, 'pushState');
    popstate();
    expect(push).not.toHaveBeenCalled();
  });

  it('restores the editing URL and asks when dirty', async () => {
    mount(`<form id="f"><input id="i"></form>`);
    make();
    type(document.getElementById('i'), 'x'); // records the editing URL
    const editingUrl = location.href;
    const push = vi.spyOn(history, 'pushState');
    const back = vi.spyOn(history, 'back').mockImplementation(() => {});
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);

    popstate();
    await flush();

    expect(push).toHaveBeenCalledWith(null, '', editingUrl);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(back).toHaveBeenCalledTimes(1); // one step, not go(-2)
  });

  it('stays put when the user cancels', async () => {
    mount(`<form id="f"><input></form>`);
    make().setDirty(true);
    vi.spyOn(history, 'pushState');
    const back = vi.spyOn(history, 'back').mockImplementation(() => {});
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    popstate();
    await flush();

    expect(back).not.toHaveBeenCalled();
  });
});
