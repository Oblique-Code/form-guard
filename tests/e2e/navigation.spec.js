// SPA routing, back/forward, multiple guards and CSP — using fixtures in tests/e2e/fixtures.
import { test, expect } from '@playwright/test';
import { beforeUnloadPrompts, typeInto, forbidDialogs, modal } from './helpers.js';

const SPA = '/tests/e2e/fixtures/spa.html';

test.describe('SPA router', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(SPA);
    await expect(page.locator('#view')).toHaveText('view 1');
  });

  test('clean: the app router handles the click (no modal, no reload)', async ({ page }) => {
    await page.locator('#to-2').click();
    await expect(page.locator('#view')).toHaveText('view 2');
    await expect(modal(page)).toHaveCount(0);
    expect(await page.evaluate(() => [window.__booted, window.__routerClicks])).toEqual([1, 1]);
  });

  test('dirty + Stay: the router never sees the click', async ({ page }) => {
    await typeInto(page, '#name', 'x');
    await page.locator('#to-2').click();
    await expect(modal(page)).toBeVisible();
    await page.getByRole('button', { name: 'Stay' }).click();

    await expect(page.locator('#view')).toHaveText('view 1');
    expect(await page.evaluate(() => window.__routerClicks)).toBe(0);
  });

  test('dirty + Leave: the click is replayed and routed client-side (no reload)', async ({ page }) => {
    await typeInto(page, '#name', 'x');
    await page.locator('#to-2').click();
    await page.getByRole('button', { name: 'Leave' }).click();

    await expect(page.locator('#view')).toHaveText('view 2');
    await expect(page).toHaveURL(/\?view=2$/);
    expect(await page.evaluate(() => [window.__booted, window.__routerClicks])).toEqual([1, 1]);
  });

  test('back button while dirty: prompt, Stay keeps the URL, Leave goes back one step', async ({ page }) => {
    await page.locator('#to-2').click();               // history: view1 → view2
    await expect(page).toHaveURL(/\?view=2$/);
    await typeInto(page, '#name', 'x');                // dirty on view 2

    await page.evaluate(() => history.back());
    await expect(modal(page)).toBeVisible();
    await expect(page).toHaveURL(/\?view=2$/);         // URL restored while asking
    await page.getByRole('button', { name: 'Stay' }).click();
    await expect(modal(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\?view=2$/);

    await page.evaluate(() => history.back());
    await expect(modal(page)).toBeVisible();
    await page.getByRole('button', { name: 'Leave' }).click();
    await expect(page).toHaveURL(/spa\.html$/);        // exactly one step back
  });

  test('back button while clean: no prompt', async ({ page }) => {
    await page.locator('#to-2').click();
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(/spa\.html$/);
    await expect(modal(page)).toHaveCount(0);
  });

  test('confirmLeave() called twice shows a single modal', async ({ page }) => {
    await typeInto(page, '#name', 'x');
    await page.evaluate(() => { guard.confirmLeave(); guard.confirmLeave(); });
    await expect(modal(page)).toHaveCount(1);
  });
});

test.describe('multiple guards on one page', () => {
  test('one prompt for one navigation; both guards emit leave; no native dialog', async ({ page }) => {
    await page.goto('/tests/e2e/fixtures/multi.html');
    const noDialogs = forbidDialogs(page);
    await typeInto(page, '#ia', 'a');
    await typeInto(page, '#ib', 'b');

    await page.locator('#leave').click();
    await expect(modal(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'Leave' }).click();

    await expect(page.locator('#other')).toBeVisible();
    const leaves = await page.evaluate(() => sessionStorage.getItem('leaves'));
    expect([...leaves].sort().join('')).toBe('ab');
    noDialogs();
  });

  test('refresh with two dirty guards shows the native dialog once', async ({ page }) => {
    await page.goto('/tests/e2e/fixtures/multi.html');
    await typeInto(page, '#ia', 'a');
    await typeInto(page, '#ib', 'b');
    expect(await beforeUnloadPrompts(page)).toBe(true);
  });
});

test.describe('Content-Security-Policy', () => {
  test('modal is styled under style-src nonce (nonce copied from the page)', async ({ page }) => {
    const cspErrors = [];
    page.on('console', m => { if (/Content.Security.Policy|CSP/i.test(m.text())) cspErrors.push(m.text()); });

    await page.goto('/tests/e2e/fixtures/csp.html');
    await typeInto(page, '#name', 'x');
    await page.locator('#leave').click();
    await expect(modal(page)).toBeVisible();

    const position = await page.locator('.fg-wrap').evaluate(el => getComputedStyle(el).position);
    expect(position).toBe('fixed');
    expect(cspErrors).toEqual([]);
  });
});
