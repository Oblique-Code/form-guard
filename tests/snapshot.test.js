import { describe, it, expect } from 'vitest';
import { takeSnapshot, compareToSnapshot } from '../src/snapshot.js';
import { mount } from './helpers.js';

describe('snapshot', () => {
  it('is clean until a value changes, and clean again when reverted', () => {
    const form = mount(`<form><input value="a"><select multiple><option value="1" selected>1</option><option value="2">2</option></select></form>`);
    const fields = [...form.querySelectorAll('input,select')];
    const snap = takeSnapshot(fields);
    expect(compareToSnapshot(fields, snap)).toBe(false);

    fields[0].value = 'b';
    expect(compareToSnapshot(fields, snap)).toBe(true);
    fields[0].value = 'a';
    expect(compareToSnapshot(fields, snap)).toBe(false);

    fields[1].options[1].selected = true;
    expect(compareToSnapshot(fields, snap)).toBe(true);
  });

  it('treats added or removed fields as dirty', () => {
    const form = mount(`<form><input id="a"><input id="b"></form>`);
    const fields = [...form.querySelectorAll('input')];
    const snap = takeSnapshot(fields);
    expect(compareToSnapshot(fields.slice(0, 1), snap)).toBe(true);
    expect(compareToSnapshot([...fields, document.createElement('input')], snap)).toBe(true);
  });
});
