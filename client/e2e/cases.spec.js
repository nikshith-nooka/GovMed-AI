import { expect, test } from '@playwright/test';

test('try a case: search, filter, open, back', async ({ page }) => {
  await page.goto('/cases');
  await expect(page.getByRole('note')).toContainText('Stored research runs, AI-generated, not medical advice');
  await expect(page.getByText(/Showing 30 of 300 matching questions/)).toBeVisible();
  await page.getByLabel('What happened').selectOption('broke');
  await expect(page.getByText(/matching questions/)).not.toContainText('of 300 matching');
  await page.getByLabel('Search the questions').fill('zzzz no such words');
  await expect(page.getByRole('alert')).toContainText('No matches');
  await page.getByLabel('Search the questions').fill('');
  await page.getByLabel('What happened').selectOption('all');
  await page.getByLabel('Search the questions').fill('medqa_test_0013');
  await page.locator('.case-list a').first().click();
  await expect(page).toHaveURL(/\/cases\?id=medqa_test_0013$/);
  await expect(page.getByRole('heading', { name: /Question 13/ })).toBeVisible();
  await expect(page.locator('tr[data-run]')).toHaveCount(6);
  await expect(page.getByRole('note')).toBeVisible();
  await page.locator('details.run summary').last().click();
  await expect(page.locator('details.run').last()).toContainText(/Safety validator|Grounding verifier|Consistency checker|Simulated attending/);
  await page.reload();
  await expect(page.getByRole('heading', { name: /Question 13/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Case explorer' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

test('learn examples open the stored question', async ({ page }) => {
  await page.goto('/governance');
  const link = page.locator('#learn-h ~ .card a[href^="/cases?id="]').first();
  const href = await link.getAttribute('href');
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${href.replace('?', '\\?')}$`));
  await expect(page.locator('tr[data-run]')).toHaveCount(6);
});

test('an unknown question id explains itself', async ({ page }) => {
  await page.goto('/cases?id=<script>alert(1)</script>');
  await expect(page.getByRole('alert')).toContainText('Question not found');
  await expect(page.getByRole('alert').locator('svg')).toHaveCount(1);
});

test('replay works offline after a visit, including saved questions', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit in Playwright does not run service workers on http://127.0.0.1 with setOffline');
  await page.goto('/cases');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.getByRole('button', { name: /Save all questions for offline use/ }).click();
  await expect(page.getByText('Saved. Every question now works offline.')).toBeVisible();
  await context.setOffline(true);
  await page.goto('/cases?id=medqa_test_1272');
  await expect(page.locator('tr[data-run]')).toHaveCount(6);
  await page.goto('/cases');
  await expect(page.getByText(/matching questions/)).toBeVisible();
  await context.setOffline(false);
});
