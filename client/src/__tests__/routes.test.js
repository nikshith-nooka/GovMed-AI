import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DESCRIPTIONS, NAV_LINKS, PATHS, TITLES, pageOf, titleOf } from '../pages.js';
import { APP_ROUTES } from '../../cloudflare/routes.js';

const paths = Object.values(PATHS).sort();

describe('routes', () => {
  it('the Worker serves exactly the screens the site has', () => {
    const worker = String(APP_ROUTES.source).match(/\^\\\/\((.*)\)\\\/\?\$/)[1].split('|').map((p) => `/${p}`);
    expect(worker.sort()).toEqual(paths);
  });
  it('the sitemap lists exactly the same pages', () => {
    const xml = readFileSync('public/sitemap.xml', 'utf8');
    const locs = [...xml.matchAll(/<loc>https:\/\/govmed\.nikshith\.cv(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
    expect(locs.sort()).toEqual(paths);
    expect(readFileSync('public/robots.txt', 'utf8')).toContain('Sitemap: https://govmed.nikshith.cv/sitemap.xml');
  });
  it('every screen has a title, a description and a menu entry', () => {
    for (const page of Object.keys(PATHS)) {
      expect(TITLES[page], page).toBeTruthy();
      expect(DESCRIPTIONS[page]?.length, page).toBeGreaterThan(50);
      expect(NAV_LINKS.filter(([k]) => k === page), page).toHaveLength(1);
    }
  });
  it('anything else is not a screen', () => {
    for (const p of ['/admin', '/login', '/api/x', '/missing.js', '/workspace', '/clinician-review', '/api/review/me', '/results/x']) {
      expect(APP_ROUTES.test(p), p).toBe(false);
      expect(pageOf(p), p).toBeNull();
    }
  });
  it('a trailing slash opens the same screen, and titles', () => {
    expect(pageOf('/results/')).toBe('results');
    expect(titleOf('/')).toBe(TITLES.overview);
    expect(titleOf('/results')).toBe('Benchmarks · GovBench-Clinical');
    expect(titleOf('/governance')).toBe('Governance framework · GovBench-Clinical');
    expect(titleOf('/admin')).toBe('Page not found · GovBench-Clinical');
  });
});
