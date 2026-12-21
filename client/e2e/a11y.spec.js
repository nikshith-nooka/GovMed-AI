import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const paths = ['/', '/cases', '/cases?id=medqa_test_0013', '/governance', '/governance#learn-h', '/medicine-check', '/review', '/results', '/methodology', '/datasets', '/limitations', '/about', '/your-data', '/no-such-page'];

for (const scheme of ['light', 'dark']) {
  test(`axe: no serious or critical issue on any screen (${scheme})`, async ({ page }) => {
    test.slow(); // 14 screens in one test; WebKit iPads pass 30 s when every project runs at once
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const found = [];
    for (const p of paths) {
      await page.goto(p);
      await page.getByRole('heading', { level: 1 }).waitFor();
      const { violations } = await new AxeBuilder({ page }).analyze();
      for (const v of violations.filter((x) => ['serious', 'critical'].includes(x.impact))) found.push(`${p}: ${v.id} (${v.nodes.length})`);
    }
    expect(found).toEqual([]);
  });
}

test('keyboard: skip link, menu and theme are reachable, focus is visible', async ({ page, browserName }) => {
  const TAB = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'; // Safari moves to links only with Option+Tab
  await page.goto('/');
  await expect(page.locator('#root')).not.toHaveAttribute('inert'); // the prerendered page is inert until the app has adopted it
  await page.keyboard.press(TAB);
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  expect(outline).not.toBe('none');
  let reached = false;
  for (let i = 0; i < 25 && !reached; i++) {
    await page.keyboard.press(TAB);
    reached = await page.evaluate(() => document.activeElement?.getAttribute('role') === 'radio');
  }
  expect(reached).toBe(true);
});
