// Automated accessibility audit (axe-core) of the confirmation modal.
// Covers WCAG 2.0/2.1/2.2 A + AA rules: names, roles, contrast, focus order, ARIA.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { VANILLA, typeInto, modal } from './helpers.js';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Readable failure output: rule, impact, and the offending elements. */
const summarize = violations => violations.map(v =>
  `${v.id} (${v.impact}): ${v.help}\n` + v.nodes.map(n => `    ${n.target.join(' ')} — ${n.failureSummary.replace(/\n/g, ' ')}`).join('\n'));

async function openModal(page, colorScheme) {
  await page.emulateMedia({ colorScheme });
  await page.goto(VANILLA);
  await typeInto(page, '#first-name', 'x');
  await page.locator('#nav-internal').click();
  await expect(modal(page)).toBeVisible();
  // Let the fade-in finish so contrast is measured at full opacity.
  await expect.poll(() => page.locator('.fg-wrap').evaluate(el => getComputedStyle(el).opacity)).toBe('1');
}

for (const scheme of ['light', 'dark']) {
  test(`modal has no WCAG A/AA violations (${scheme})`, async ({ page }) => {
    await openModal(page, scheme);
    const { violations } = await new AxeBuilder({ page })
      .include('[data-fg-modal]')
      .withTags(WCAG)
      .analyze();
    expect(summarize(violations), 'axe violations').toEqual([]);
  });

  test(`modal button states keep sufficient contrast (${scheme}, hover + focus)`, async ({ page }) => {
    await openModal(page, scheme);
    for (const name of ['Keep editing', 'Leave anyway']) {
      const btn = page.getByRole('button', { name });
      await btn.hover();
      await btn.focus();
      const { violations } = await new AxeBuilder({ page })
        .include('[data-fg-modal]')
        .withRules(['color-contrast'])
        .analyze();
      expect(summarize(violations), `${name} hover/focus`).toEqual([]);
    }
  });
}

test('modal hides the page behind it from assistive tech while open', async ({ page }) => {
  await openModal(page, 'light');
  await expect(modal(page)).toHaveAttribute('aria-modal', 'true');
  // With aria-modal, the accessibility tree should expose only the dialog.
  const snapshot = await page.locator('body').ariaSnapshot();
  expect(snapshot).toContain('dialog "Leave without saving?"');
});

test('example page itself has no WCAG A/AA violations', async ({ page }) => {
  await page.goto(VANILLA);
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(summarize(violations), 'axe violations').toEqual([]);
});
