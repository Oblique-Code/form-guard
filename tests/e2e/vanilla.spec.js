// Real-browser tests for examples/vanilla.html (uses the built dist/index.iife.js).
import { test, expect } from '@playwright/test';
import { VANILLA, beforeUnloadPrompts, typeInto, forbidDialogs, modal } from './helpers.js';

const status = page => page.locator('#status-text');
const DIRTY = 'You have unsaved changes';
const CLEAN = 'No unsaved changes';

test.beforeEach(async ({ page }) => {
  await page.goto(VANILLA);
  await expect(status(page)).toHaveText(CLEAN);
});

test.describe('dirty tracking', () => {
  test('edit → dirty, revert → clean', async ({ page }) => {
    await typeInto(page, '#first-name', 't');
    await expect(status(page)).toHaveText(DIRTY);
    await page.keyboard.press('Backspace');
    await expect(status(page)).toHaveText(CLEAN);
  });

  test('ignored field never makes the form dirty', async ({ page }) => {
    await typeInto(page, '#search-filter', 'anything');
    await expect(status(page)).toHaveText(CLEAN);
  });

  test('required Company that starts empty: type → dirty, clear → clean', async ({ page }) => {
    await expect(page.locator('#company')).toHaveValue('');
    await typeInto(page, '#company', 'Acme');
    await expect(status(page)).toHaveText(DIRTY);
    await page.locator('#company').fill('');
    await expect(status(page)).toHaveText(CLEAN);
  });

  const changes = {
    'number':       p => p.locator('#age').fill('30'),
    'date':         p => p.locator('#start').fill('2026-12-01'),
    'radio':        p => p.locator('[name=plan][value=pro]').check(),
    'range':        p => p.locator('#volume').fill('80'),
    'color':        p => p.locator('#accent').fill('#ff0000'),
    'file':         p => p.locator('#avatar').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('x') }),
    'multi-select': p => p.locator('#skills').selectOption(['design', 'backend']),
    'select':       p => p.locator('#role').selectOption('admin'),
    'checkbox':     p => p.locator('#newsletter').uncheck(),
    'textarea':     p => p.locator('#bio').fill('New bio'),
    'email':        p => p.locator('#email').fill('new@example.com'),
    'tel (empty)':  p => p.locator('#phone').fill('+1 555 0100'),
  };
  for (const [kind, change] of Object.entries(changes)) {
    test(`${kind}: change → dirty, "Discard changes" → clean`, async ({ page }) => {
      await change(page);
      await expect(status(page)).toHaveText(DIRTY);
      await page.getByRole('button', { name: 'Discard changes' }).click();
      await expect(status(page)).toHaveText(CLEAN);
    });
  }
});

test.describe('saving & validation', () => {
  test('Save with required fields empty is refused and the guard stays armed', async ({ page }) => {
    const noDialogs = forbidDialogs(page); // no "Saved!" alert
    await typeInto(page, '#first-name', 'x');
    await page.getByRole('button', { name: 'Save Changes' }).click();

    await expect(status(page)).toContainText('not saved');
    expect(await page.locator('#company').evaluate(el => el.validity.valueMissing)).toBe(true);
    noDialogs();

    await page.locator('#nav-internal').click();
    await expect(modal(page)).toBeVisible();
  });

  test('valid Save resets; reload no longer prompts; Discard returns to saved values', async ({ page }) => {
    await typeInto(page, '#company', 'Acme');
    await page.locator('[name=plan][value=free]').check();
    await page.locator('#email').fill('saved@example.com');

    page.once('dialog', d => { expect(d.message()).toBe('Saved!'); d.accept(); });
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(status(page)).toHaveText(CLEAN);

    await page.locator('#email').fill('other@example.com');
    await page.getByRole('button', { name: 'Discard changes' }).click();
    await expect(page.locator('#email')).toHaveValue('saved@example.com');
    await expect(status(page)).toHaveText(CLEAN);

    expect(await beforeUnloadPrompts(page)).toBe(false);
  });
});

test.describe('beforeunload (refresh / close tab)', () => {
  test('prompts when dirty', async ({ page }) => {
    await typeInto(page, '#first-name', 'x');
    expect(await beforeUnloadPrompts(page)).toBe(true);
  });

  test('does not prompt when clean', async ({ page }) => {
    await page.locator('#first-name').click(); // user activation, but no change
    expect(await beforeUnloadPrompts(page)).toBe(false);
  });

  test('does not prompt after reverting a change', async ({ page }) => {
    await typeInto(page, '#first-name', 'x');
    await page.keyboard.press('Backspace');
    expect(await beforeUnloadPrompts(page)).toBe(false);
  });
});

test.describe('link interception & modal', () => {
  test('clean form: internal link navigates straight away', async ({ page }) => {
    const noDialogs = forbidDialogs(page);
    await page.locator('#nav-internal').click();
    await expect(page.locator('#other')).toBeVisible();
    noDialogs();
  });

  test('dirty form: modal is accessible and focus starts on the safe button', async ({ page }) => {
    await typeInto(page, '#first-name', 'x');
    await page.locator('#nav-internal').click();

    const dlg = modal(page);
    await expect(dlg).toBeVisible();
    await expect(dlg).toHaveAttribute('aria-modal', 'true');
    await expect(dlg).toHaveAccessibleName('Leave without saving?');
    await expect(dlg).toHaveAccessibleDescription('Your profile changes will be lost.');
    await expect(page.getByRole('button', { name: 'Keep editing' })).toBeFocused();
  });

  test('"Keep editing" stays on the page and restores focus', async ({ page }) => {
    await typeInto(page, '#first-name', 'x');
    await page.locator('#nav-internal').click();
    await page.getByRole('button', { name: 'Keep editing' }).click();

    await expect(modal(page)).toHaveCount(0);
    await expect(page).toHaveURL(/vanilla\.html$/);
    await expect(page.locator('#nav-internal')).toBeFocused();
    await expect(status(page)).toHaveText(DIRTY);
  });

  test('"Leave anyway" navigates with no second (native) dialog', async ({ page }) => {
    const noDialogs = forbidDialogs(page);
    await typeInto(page, '#first-name', 'x');
    await page.locator('#nav-internal').click();
    await page.getByRole('button', { name: 'Leave anyway' }).click();
    await expect(page.locator('#other')).toBeVisible();
    noDialogs();
  });

  test('keyboard: Tab is trapped in the modal, Escape means stay', async ({ page }) => {
    await typeInto(page, '#first-name', 'x');
    await page.locator('#nav-internal').click();
    const stay = page.getByRole('button', { name: 'Keep editing' });
    const leave = page.getByRole('button', { name: 'Leave anyway' });

    await expect(stay).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(leave).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(stay).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(leave).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(modal(page)).toHaveCount(0);
    await expect(page).toHaveURL(/vanilla\.html$/);
  });

  test('clicking the backdrop means stay', async ({ page }) => {
    await typeInto(page, '#first-name', 'x');
    await page.locator('#nav-internal').click();
    await expect(modal(page)).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(modal(page)).toHaveCount(0);
    await expect(page).toHaveURL(/vanilla\.html$/);
  });

  test('body scroll is locked while open and restored after', async ({ page }) => {
    await typeInto(page, '#first-name', 'x');
    await page.locator('#nav-internal').click();
    await expect(modal(page)).toBeVisible();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    await page.keyboard.press('Escape');
    await expect(modal(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  });

  test('in-page anchor is not intercepted', async ({ page }) => {
    await typeInto(page, '#first-name', 'x');
    await page.locator('#nav-anchor').click();
    await expect(page).toHaveURL(/#profile-form$/);
    await expect(modal(page)).toHaveCount(0);
  });

  test('Ctrl/Cmd-click opens a new tab without prompting', async ({ page, context }) => {
    await typeInto(page, '#first-name', 'x');
    const popup = context.waitForEvent('page', { timeout: 5000 }).catch(() => null);
    await page.locator('#nav-internal').click({ modifiers: ['ControlOrMeta'] });
    await expect(modal(page)).toHaveCount(0);
    await expect(page).toHaveURL(/vanilla\.html$/);
    const tab = await popup;
    if (tab) await tab.close();
  });
});

test.describe('theming', () => {
  for (const scheme of ['light', 'dark']) {
    test(`modal follows prefers-color-scheme: ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await typeInto(page, '#first-name', 'x');
      await page.locator('#nav-internal').click();
      await expect(modal(page)).toBeVisible();
      const bg = await modal(page).evaluate(el => getComputedStyle(el).backgroundColor);
      expect(bg).toBe(scheme === 'dark' ? 'rgb(28, 31, 38)' : 'rgb(255, 255, 255)');
    });
  }
});
