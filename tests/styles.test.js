import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MODAL_CSS } from '../src/modal.js';

// src/styles.css is the importable copy of the injected CSS. They must match,
// or users who import the file get an unstyled (or differently styled) modal.
const normalize = css => css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, '')
  .replace(/;}/g, '}');

describe('src/styles.css', () => {
  it('is identical to the CSS injected by the modal', () => {
    expect(normalize(readFileSync('src/styles.css', 'utf8'))).toBe(normalize(MODAL_CSS));
  });

  it('defines every class the modal renders', () => {
    const js = readFileSync('src/modal.js', 'utf8');
    const used = new Set([...js.matchAll(/['\s](fg-[a-z]+)/g)].map(m => m[1]));
    const css = readFileSync('src/styles.css', 'utf8');
    for (const cls of used) expect(css, cls).toContain(`.${cls}`);
  });
});
