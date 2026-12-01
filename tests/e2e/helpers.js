import { expect } from '@playwright/test';

export const VANILLA = '/examples/vanilla.html';

/**
 * Try to close the page and report whether the browser's native
 * "Leave site?" (beforeunload) dialog appeared. If it did, it's dismissed so
 * the page stays open.
 */
export async function beforeUnloadPrompts(page) {
  const dialog = page.waitForEvent('dialog', { timeout: 3000 }).catch(() => null);
  await page.close({ runBeforeUnload: true });
  const d = await dialog;
  if (!d) return false;
  expect(d.type()).toBe('beforeunload');
  await d.dismiss();
  return true;
}

/** Real keyboard input (gives the page user activation, which browsers
 *  require before they'll show a beforeunload dialog). */
export async function typeInto(page, selector, text) {
  await page.locator(selector).click();
  await page.keyboard.type(text);
}

/** Fail the test if any native dialog (beforeunload/confirm/alert) appears. */
export function forbidDialogs(page) {
  const seen = [];
  page.on('dialog', d => { seen.push(d.type()); d.dismiss().catch(() => {}); });
  return () => expect(seen, 'unexpected native dialog').toEqual([]);
}

export const modal = page => page.getByRole('dialog');
