import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

// vite preview has no review API, so these tests answer /api/review/* themselves; the real API and its security
// are tested through wrangler dev in cloudflare/review.test.js.
const ITEMS = JSON.parse(readFileSync('cloudflare/review_items.json', 'utf8')).items.slice(0, 2).map((it) => ({ ...it, my_rating: null }));
const serious = async (page) => (await new AxeBuilder({ page }).analyze()).violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id);

test('without the review server the page says it needs the internet', async ({ page }) => {
  await page.goto('/review');
  await expect(page.getByRole('alert')).toContainText('Review not available');
  await expect(page.getByRole('alert').locator('svg')).toHaveCount(1);
});

// The service worker would fetch /api/ itself, out of reach of page.route in WebKit.
test.describe(() => {
  test.use({ serviceWorkers: 'block' });
  test('sign in, rate, keyboard and axe', async ({ page }) => {
  let signedIn = false;
  const puts = [];
  await page.route('**/api/review/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/review/', '');
    const json = (d, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(d) });
    if (path === 'me') return json(signedIn ? { signed_in: true, reviewer_id: 'dr.e2e', role: 'nurse', rated: puts.length, total: 2 } : { signed_in: false });
    if (path === 'login') { signedIn = true; return json({ reviewer_id: 'dr.e2e', role: 'nurse' }); }
    if (path === 'items') return json({ items: ITEMS.map((it, i) => ({ ...it, my_rating: puts[i] ? { ...puts[i], alert_ratings: [] } : null })) });
    if (path.startsWith('ratings/')) { puts.push(route.request().postDataJSON()); return json({ saved: true }); }
    return json({ error: 'Not found.' }, 404);
  });
  await page.goto('/review');
  await expect(page.getByRole('heading', { name: 'Sign in', level: 2 })).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByLabel(/Reviewer name/).fill('dr.e2e');
  await page.getByLabel(/^Password/).fill('a password that is long');
  await page.getByLabel(/^Password/).press('Enter');
  await expect(page.getByText('0 of 2 rated.')).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await page.getByLabel('Correct', { exact: true }).check();
  await page.getByLabel('4', { exact: true }).check();
  await page.getByRole('button', { name: 'Save rating' }).click();
  await expect(page.getByText('1 of 2 rated.')).toBeVisible();
  expect(puts[0]).toMatchObject({ diagnosis_verdict: 'correct', quality_rating: 4 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});
});
