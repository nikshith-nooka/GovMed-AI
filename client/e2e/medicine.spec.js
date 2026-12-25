import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const add = async (page, list, value) => {
  const box = page.getByLabel(`Add to ${list}`);
  await box.fill(value);
  await box.press('Enter');
};

test('medicine check: warns, explains, sends nothing', async ({ page }) => {
  const requests = [];
  await page.goto('/medicine-check', { waitUntil: 'networkidle' });
  // The app script starts after the first frame (scripts/boot.js), which can be later than "network idle" (#36):
  // wait until React has taken over the page and the service worker it registers is active, then start counting.
  await expect(page.locator('#root')).not.toHaveAttribute('inert');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Fonts and the favicon may still load late in WebKit; anything else would be the form sending data.
  page.on('request', (r) => { if (!/\/(assets\/[^/]+\.woff2|favicon\.svg)$/.test(r.url())) requests.push(`${r.method()} ${r.url()}`); });
  await expect(page.getByRole('note')).toContainText('112');
  await add(page, 'medicines', 'sildenafil');
  await add(page, 'medicines', 'nitroglycerin');
  await expect(page.locator('.rule')).toHaveCount(1);
  await expect(page.locator('.rule')).toContainText('PDE5 inhibitor with nitrate');
  await add(page, 'conditions', 'pregnancy');
  await add(page, 'medicines', 'lisinopril');
  await expect(page.locator('.rule')).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove lisinopril' }).click();
  await expect(page.locator('.rule')).toHaveCount(1);
  await add(page, 'medicines', 'यह दवा 🤒');
  await expect(page.getByText('(not a name these rules know)')).toBeVisible();
  expect(requests).toEqual([]);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

test('medicine check works offline after a visit', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit in Playwright does not run service workers on http://127.0.0.1 with setOffline');
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.goto('/medicine-check');
  await add(page, 'medicines', 'methotrexate');
  await add(page, 'medicines', 'bactrim');
  await expect(page.locator('.rule')).toContainText('Methotrexate with trimethoprim');
  await context.setOffline(false);
});
