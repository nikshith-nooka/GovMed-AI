import { expect, test } from '@playwright/test';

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

for (const [path, title, h1] of screens) {
  test(`deep link ${path} opens its own screen and survives a reload`, async ({ page }) => {
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible();
    expect(await page.locator('meta[name="description"]').getAttribute('content')).toBeTruthy();
    expect(errors).toEqual([]);
  });
}

for (const path of ['/admin', '/login', '/no-such-page', '/workspace']) {
  test(`${path} is not a screen`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle('Page not found · GovBench-Clinical');
    await expect(page.getByRole('heading', { name: "There's nothing on this page" })).toBeVisible();
    await expect(page.getByRole('alert').locator('svg')).toHaveCount(1); // icon with the words, never colour alone
  });
}

const openMenu = async (page) => { const b = page.getByRole('button', { name: 'Open menu' }); if (await b.isVisible()) await b.click(); };

test('menu links change the address, back and forward work', async ({ page }) => {
  await page.goto('/');
  await openMenu(page);
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('button', { name: 'Research' }).click();
  await expect(nav.getByRole('button', { name: 'Research' })).toHaveAttribute('aria-expanded', 'true');
  await nav.getByRole('link', { name: 'Datasets and licences' }).click();
  await expect(page).toHaveURL(/\/datasets$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Datasets and licences' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Inside the science of Clinical AI.' })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1, name: 'Datasets and licences' })).toBeVisible();
});

test('no screen scrolls sideways', async ({ page }) => {
  for (const [path] of screens) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(1);
  }
});

test('the negative results stay visible', async ({ page }) => {
  await page.goto('/');
  const t = page.locator('table').first();
  for (const v of ['25.0%', '28.0%', '43.0%', '37.3%']) await expect(t).toContainText(v);
  await expect(page.locator('main')).toContainText('not significant');
});

test('every main-menu entry and the Explore buttons reach a real screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Explore Research' })).toHaveAttribute('href', '/results');
  await expect(page.getByRole('link', { name: 'Explore Platform' }).first()).toHaveAttribute('href', '/cases');
  await openMenu(page);
  for (const [name, path] of [['Governance', '/governance'], ['Benchmarks', '/results'], ['Case Explorer', '/cases'], ['Medicine Safety', '/medicine-check'], ['Methodology', '/methodology']]) {
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true })).toHaveAttribute('href', path);
  }
  const hrefs = await page.locator('.bento-card a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs.map((h) => h.split('?')[0])).toEqual(['/cases', '/governance', '/results', '/medicine-check', '/cases', '/methodology']);
});

test('the pipeline shows which checks each level runs', async ({ page }) => {
  await page.goto('/governance');
  const flow = page.locator('.pl-flow').first();
  await page.getByRole('button', { name: /^G2/ }).first().click();
  await expect(flow.getByRole('button', { name: /Simulated attending review.*Runs/ })).toBeVisible();
  await expect(flow.getByRole('button', { name: /Grounding verifier.*Not run at G2/ })).toBeVisible();
  await expect(flow.getByRole('button', { name: /Re-check.*Not run at G2/ })).toBeVisible();
  await page.getByRole('button', { name: /^G0/ }).first().click();
  await expect(flow.getByRole('button', { name: /Conditional revision.*Not run at G0/ })).toBeVisible();
  await expect(flow.getByRole('button', { name: /fixed rules.*Runs/ })).toBeVisible();
});

test('benchmark explorer switches charts and keeps level order', async ({ page }) => {
  await page.goto('/results');
  const rows = page.locator('.explorer [data-chart-row]');
  await expect(rows).toHaveCount(6);
  expect(await rows.evaluateAll((r) => r.map((x) => x.dataset.chartRow))).toEqual(['V1', 'V2-CL', 'V3-CL', 'V4-CL', 'V5', 'V5-CL']);
  await page.getByRole('button', { name: 'Difference from no checks' }).click();
  await expect(rows).toHaveCount(5);
  await page.getByRole('button', { name: 'Revisions fixed and broken' }).click();
  await expect(page.locator('.explorer')).toContainText('39 broke');
  await rows.first().focus();
  await expect(rows.first()).toBeFocused();
});

const INPUTS = { '/about': 1, '/cases': 1, '/medicine-check': 5 }; // help box; case search; medicine check (3 lists + 2 numbers)
test('sign-in only on the review pages; inputs only where a feature needs them', async ({ page }) => {
  for (const [path] of screens) {
    await page.goto(path);
    await expect(page.locator('input, textarea')).toHaveCount(INPUTS[path] || 0);
    if (!['/review', '/your-data'].includes(path)) await expect(page.getByText(/log ?in|sign ?in|password/i)).toHaveCount(0);
  }
});

test('fonts and theme: Plex Sans for text, Plex Mono for numbers, dark mode persists', async ({ page }) => {
  await page.goto('/results');
  const font = (sel) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).fontFamily);
  expect(await font('body')).toMatch(/IBM Plex Sans/);
  expect(await font('td.n')).toMatch(/IBM Plex Mono/);
  await page.getByRole('radio', { name: 'Dark' }).click();
  await page.reload();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(11, 19, 36)');
  page.once('dialog', (d) => d.accept());
  await page.goto('/your-data');
  await page.getByRole('button', { name: 'Delete all GovBench data in this browser' }).click();
  await expect(page.getByRole('status')).toContainText('Deleted');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(245, 248, 252)');
});

test('the body font is preloaded once and used (no late swap moving the page, #27)', async ({ page, browserName }) => {
  await page.goto('/medicine-check');
  const href = await page.locator('link[rel="preload"][as="font"]').getAttribute('href');
  expect(href).toMatch(/^\/assets\/ibm-plex-sans-latin-wght-normal-.*\.woff2$/);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('16px "IBM Plex Sans Variable"'))).toBe(true);
  // A crossorigin mismatch would download it twice. Playwright's WebKit fetches a preloaded font again for @font-face
  // even when the modes match, so the count is checked in Chromium (what Lighthouse measures) and Firefox only.
  if (browserName === 'webkit') return;
  const fetched = await page.evaluate((h) => performance.getEntriesByType('resource').filter((e) => e.name.endsWith(h)).length, href);
  expect(fetched).toBe(1);
});
