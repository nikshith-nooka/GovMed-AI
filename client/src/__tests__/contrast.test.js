// WCAG AA (4.5:1) for every text/background pair the screens use, in both modes, read from src/styles.css.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles.css', 'utf8');
const tokens = (selector) => {
  const block = css.match(new RegExp(`${selector.replace('.', '\\.')} \\{([^}]*)\\}`))[1];
  return Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
};
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const PAIRS = [
  ['ink', 'page'], ['ink', 'card'], ['ink', 'soft'], ['ink-2', 'page'], ['ink-2', 'card'], ['ink-2', 'soft'],
  ['accent', 'page'], ['accent', 'card'], ['accent', 'soft'], ['accent-hover', 'card'], ['accent-hover', 'soft'],
  ['on-accent', 'accent'], ['on-accent', 'accent-hover'], ['danger', 'card'], ['danger', 'danger-soft'], ['ok', 'page'], ['ok', 'card'],
  // the redesign: lavender chips and cards, violet text, and button text on both ends of every button gradient
  ['ink', 'lavender'], ['ink-2', 'lavender'], ['accent', 'lavender'], ['violet-ink', 'page'], ['violet-ink', 'card'], ['violet-ink', 'lavender'],
  ['violet-ink', 'soft'], ['on-accent', 'grad-a'], ['on-accent', 'grad-b'], ['on-accent', 'grad-a-hover'], ['on-accent', 'grad-b-hover'],
  ['ok', 'soft'], ['page', 'ink'],
];

describe('GovMed colours meet WCAG AA', () => {
  for (const [mode, sel] of [['light', ':root'], ['dark', '.dark']]) {
    it(`${mode}: every text pair is at least 4.5:1`, () => {
      const t = tokens(sel);
      const failing = PAIRS.map(([a, b]) => [`${a} on ${b}`, ratio(t[a], t[b])]).filter(([, r]) => r < 4.5);
      expect(failing.map(([n, r]) => `${n} ${r.toFixed(2)}`)).toEqual([]);
    });
  }
  it('uses the brief\'s palette and the shared error colours', () => {
    const l = tokens(':root');
    expect([l.blue, l.ink, l.violet, l.cyan, l.page, l.card, l.lavender]).toEqual(['#3979C9', '#172B4D', '#8062D5', '#70CFE0', '#F5F8FC', '#FFFFFF', '#F0EBFF']);
    expect([tokens(':root').danger, tokens('.dark').danger]).toEqual(['#B42318', '#FF8A7A']);
    expect([tokens('.dark').page, tokens('.dark').card]).toEqual(['#0B1324', '#121C33']);
  });
  it('raw brand blue cannot carry white text, so buttons use the darkened stops', () => {
    expect(ratio('#FFFFFF', '#3979C9')).toBeLessThan(4.5);
    expect(tokens(':root')['grad-a']).not.toBe('#3979C9');
  });
  it('theme.js and App.jsx paint the same page colours as styles.css', () => {
    for (const f of ['public/theme.js', 'src/App.jsx']) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).toContain(`'${tokens('.dark').page}' : '${tokens(':root').page}'`);
    }
  });
});
