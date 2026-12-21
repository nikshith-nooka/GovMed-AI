import { expect, test } from '@playwright/test';

// #26: every screen ships prerendered (scripts/prerender.mjs), React adopts it (hydrateRoot), and it works offline.
const screens = [
  ['/', /^GovBench-Clinical: do safety checks/, 'Inside the science of Clinical AI.'],
  ['/governance', /^Governance framework · /, 'Governance framework'],
  ['/cases', /^Case explorer · /, 'Case explorer'],
  ['/medicine-check', /^Medicine safety check \(educational\) · /, 'Medicine safety check'],
  ['/results', /^Benchmarks · GovBench-Clinical$/, 'Benchmarks'],
  ['/methodology', /^Methodology · /, 'Methodology'],
  ['/datasets', /^Datasets and licences · /, 'Datasets and licences'],
  ['/limitations', /^Limitations · /, 'Limitations'],
  ['/review', /^Clinician review · /, 'Clinician review'],
  ['/about', /^About this site · /, 'About this site'],
  ['/your-data', /^Your data · /, 'Your data'],
];
const titleIn = (html) => html.match(/<title>([^<]*)<\/title>/)[1].replace(/&amp;/g, '&');

test('every screen is in its HTML before any script runs, with no inline style the CSP would block', async ({ request }) => {
  for (const [path, title, h1] of screens) {
    const html = await (await request.get(path)).text();
    expect(titleIn(html), path).toMatch(title);
    expect(html, path).toContain(`>${h1}</h1>`);
    expect(html, path).not.toMatch(/ style="/);
    expect(html, path).not.toContain('<script type="module"'); // the app starts from assets/boot-*.js after the first paint
  }
});

test('React adopts the prerendered page: same nodes, no hydration errors', async ({ page }) => {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  for (const [path] of screens) {
    await page.goto(path);
    await page.evaluate(() => { window.__h1 = document.querySelector('h1'); });
    await page.waitForFunction(() => Object.keys(document.querySelector('h1')).some((k) => k.startsWith('__reactFiber')));
    expect(await page.evaluate(() => window.__h1 === document.querySelector('h1')), path).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('a stored dark theme and a ?id= link still show once the app takes over', async ({ page }) => {
  await page.goto('/results');
  await page.getByRole('radio', { name: 'Dark' }).click();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
  await page.goto('/cases?id=medqa_test_0013');
  await expect(page.getByRole('heading', { name: /^Question \d/ })).toBeVisible();
});

test('offline: each screen has its own stored page, and the app takes over from it', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit in Playwright does not run service workers on http://127.0.0.1 with setOffline');
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  for (const [path, title] of screens) {
    const stored = await page.evaluate(async (p) => (await caches.match(p))?.text(), path);
    expect(stored && titleIn(stored), path).toMatch(title);
  }
  const app = await page.evaluate(() => document.querySelector('script[data-src]').dataset.src);
  expect(await page.evaluate(async (a) => !!(await caches.match(a)), app)).toBe(true);
  await context.setOffline(true);
  for (const [path, title, h1] of screens) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(h1);
    await expect(page).toHaveTitle(title);
  }
  await expect(page.getByRole('status').filter({ hasText: 'You are offline' })).toBeVisible(); // the script runs offline too
  await context.setOffline(false);
});
