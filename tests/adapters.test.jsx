import { describe, it, expect, afterEach } from 'vitest';
import { act, useRef, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { createApp, h, ref, nextTick } from 'vue';
import { useFormGuard as useReactGuard, withFormGuard } from '../src/react.js';
import { useFormGuard as useVueGuard } from '../src/vue.js';
import { type } from './helpers.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => { document.body.innerHTML = ''; });

function container() {
  const el = document.createElement('div');
  document.body.appendChild(el);
  return el;
}

describe('React useFormGuard', () => {
  it('attaches on mount and destroys on unmount', () => {
    let api;
    function Form() {
      const formRef = useRef(null);
      api = useReactGuard(formRef, { modal: false });
      return <form ref={formRef}><input name="a" defaultValue="x" /></form>;
    }
    const root = createRoot(container());
    act(() => root.render(<Form />));

    const guard = api.guard.current;
    expect(guard).not.toBeNull();
    type(document.querySelector('[name=a]'), 'y');
    expect(api.isDirty()).toBe(true);
    api.reset();
    expect(api.isDirty()).toBe(false);

    act(() => root.unmount());
    expect(api.guard.current).toBeNull();
    expect(guard._enabled).toBe(false);
  });

  it('accepts a selector string', () => {
    let api;
    function Page() {
      api = useReactGuard('#s');
      return <form id="s"><input name="a" /></form>;
    }
    const root = createRoot(container());
    act(() => root.render(<Page />));
    type(document.querySelector('[name=a]'), 'y');
    expect(api.isDirty()).toBe(true);
    act(() => root.unmount());
  });

  it('withFormGuard injects guard props', () => {
    let props;
    const Inner = p => { props = p; return <form id="h"><input /></form>; };
    const Wrapped = withFormGuard(Inner, '#h');
    const root = createRoot(container());
    act(() => root.render(createElement(Wrapped, { extra: 1 })));
    expect(props.extra).toBe(1);
    expect(props.guard.current).not.toBeNull();
    act(() => root.unmount());
  });
});

describe('Vue useFormGuard', () => {
  it('exposes a reactive isDirty and cleans up on unmount', async () => {
    let api;
    const app = createApp({
      setup() {
        const formRef = ref(null);
        api = useVueGuard(formRef, { modal: false });
        return () => h('form', { ref: formRef }, [h('input', { name: 'a', value: 'x' })]);
      },
    });
    app.mount(container());
    await nextTick();

    const guard = api.guard.value;
    expect(api.isDirty.value).toBe(false);
    type(document.querySelector('[name=a]'), 'y');
    expect(api.isDirty.value).toBe(true);

    api.reset();
    expect(api.isDirty.value).toBe(false);
    api.setDirty(true);
    expect(api.isDirty.value).toBe(true);

    app.unmount();
    expect(api.guard.value).toBeNull();
    expect(guard._enabled).toBe(false);
  });
});
