import { describe, it, expect } from 'vitest';
import { getFieldValue, isIgnored, getFields, arraysEqual } from '../src/utils.js';
import { mount } from './helpers.js';

const OPTS = { detectFiles: true, detectContentEditable: false, detectDisabledFields: false, ignoreHiddenFields: false };

describe('getFieldValue', () => {
  it('reads each field type', () => {
    mount(`<form>
      <input id="t" value="hi">
      <input id="c" type="checkbox" checked>
      <input id="r" type="radio" value="a">
      <input id="n" type="number" value="5">
      <input id="ne" type="number" value="">
      <select id="m" multiple><option value="1" selected>1</option><option value="2" selected>2</option></select>
      <textarea id="ta">txt</textarea>
    </form>`);
    const $ = id => document.getElementById(id);
    expect(getFieldValue($('t'))).toBe('hi');
    expect(getFieldValue($('c'))).toBe(true);
    expect(getFieldValue($('r'))).toBe('__unchecked__');
    expect(getFieldValue($('n'))).toBe(5);
    expect(getFieldValue($('ne'))).toBe('');
    expect(getFieldValue($('m'))).toEqual(['1', '2']);
    expect(getFieldValue($('ta'))).toBe('txt');
  });
});

describe('isIgnored', () => {
  it('honours data-form-guard-ignore on self or ancestor', () => {
    mount(`<form><input id="a" data-form-guard-ignore><div data-form-guard-ignore><input id="b"></div><input id="c"></form>`);
    expect(isIgnored(document.getElementById('a'))).toBe(true);
    expect(isIgnored(document.getElementById('b'))).toBe(true);
    expect(isIgnored(document.getElementById('c'))).toBe(false);
  });
});

describe('getFields', () => {
  const html = `<form>
    <input name="a">
    <input name="ign" data-form-guard-ignore>
    <input name="f" type="file">
    <input name="d" disabled>
    <input name="h" type="hidden">
    <input name="none" style="display:none">
    <div contenteditable="true">x</div>
  </form>`;
  const names = fields => fields.map(f => f.name || f.tagName.toLowerCase());

  it('applies default filtering', () => {
    const form = mount(html);
    expect(names(getFields(form, OPTS))).toEqual(['a', 'f', 'h', 'none']);
  });

  it('ignoreHiddenFields skips fields inside hidden ancestors', () => {
    const form = mount(`<form>
      <input name="ok">
      <div style="display:none"><input name="a"></div>
      <div hidden><input name="b"></div>
      <div style="visibility:hidden"><input name="c"></div>
    </form>`);
    expect(names(getFields(form, { ...OPTS, ignoreHiddenFields: true }))).toEqual(['ok']);
    expect(names(getFields(form, OPTS))).toEqual(['ok', 'a', 'b', 'c']);
  });

  it('respects each option', () => {
    const form = mount(html);
    expect(names(getFields(form, { ...OPTS, detectFiles: false }))).not.toContain('f');
    expect(names(getFields(form, { ...OPTS, detectDisabledFields: true }))).toContain('d');
    expect(names(getFields(form, { ...OPTS, ignoreHiddenFields: true }))).toEqual(['a', 'f']);
    expect(names(getFields(form, { ...OPTS, detectContentEditable: true }))).toContain('div');
  });
});

describe('arraysEqual', () => {
  it('compares shallowly and in order', () => {
    expect(arraysEqual([1, 2], [1, 2])).toBe(true);
    expect(arraysEqual([1, 2], [2, 1])).toBe(false);
    expect(arraysEqual([1], [1, 2])).toBe(false);
    expect(arraysEqual(null, [])).toBe(false);
  });
});
