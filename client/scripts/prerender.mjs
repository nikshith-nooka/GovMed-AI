// Writes each screen's first view into the built HTML (dist/index.html, dist/<screen>.html, dist/404.html), so the
// browser paints text before the 118 kB script has loaded (#26: LCP was all render delay). scripts/boot.js loads that
// script after the first paint, and src/main.jsx hydrates: React adopts these nodes rather than drawing new ones (new
// nodes would count as a later, larger paint). The CSP has no 'unsafe-inline' for styles, so the charts' style
// attributes move to a generated stylesheet. Run by `npm run build` after `vite build`.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
const template = readFileSync(join(dist, 'index.html'), 'utf8');
const entry = template.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/);
if (!entry || !template.includes('<div id="root"></div>')) throw new Error('dist/index.html has no module entry or no empty #root: run vite build first.');

// The loader, with the entry written in (a hashed file, so a cached copy never points at an old entry).
const bootTemplate = readFileSync(join(import.meta.dirname, 'boot.js'), 'utf8');
const boot = bootTemplate.replace("'__APP_ENTRY__'", JSON.stringify(entry[1]));
if (boot === bootTemplate) throw new Error("scripts/boot.js has no '__APP_ENTRY__' to fill in.");
const bootFile = `assets/boot-${createHash('sha256').update(boot).digest('hex').slice(0, 8)}.js`;
writeFileSync(join(dist, bootFile), boot);

const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
  const { PATHS, DESCRIPTIONS, titleOf } = await vite.ssrLoadModule('/src/pages.js');
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const styles = new Map(); // style attribute -> data-ps number
  const unstyle = (html) => html.replace(/ style="([^"]*)"/g, (_, css) => {
    if (!styles.has(css)) styles.set(css, styles.size);
    return ` data-ps="${styles.get(css)}"`;
  });
  const done = [];
  const pages = [...Object.entries(PATHS).map(([page, path]) => [path, page]), ['/404', null]];
  for (const [path, page] of pages) {
    // App reads the address on its first render; nothing else from the browser is needed.
    globalThis.window = { location: { pathname: path, search: '' } };
    const html = unstyle(renderToString(createElement(App)));
    const out = template
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(titleOf(path))}</title>`)
      .replace(/(<meta name="description" content=")[^"]*"/, `$1${esc(DESCRIPTIONS[page] || 'This page does not exist on GovBench-Clinical.')}"`)
      // data-src is only for public/sw.js, which caches the files the home page names
      .replace(entry[0], `<script src="/${bootFile}" data-src="${entry[1]}" defer></script>`)
      .replace('<div id="root"></div>', `<div id="root" data-page="${page ?? ''}" inert>${html}</div>`); // live once React has adopted it (App.jsx)
    done.push([path === '/' ? 'index.html' : `${path.slice(1)}.html`, out]);
  }
  const css = [...styles].map(([rule, n]) => `[data-ps="${n}"]{${rule.replace(/&quot;/g, '"').replace(/&amp;/g, '&')}}`).join('\n');
  const sheet = `assets/prerender-${createHash('sha256').update(css).digest('hex').slice(0, 8)}.css`;
  writeFileSync(join(dist, sheet), css);
  const cssLink = template.match(/<link rel="stylesheet"[^>]*>/)[0];
  for (const [file, out] of done) {
    writeFileSync(join(dist, file), out.replace(cssLink, `${cssLink}\n    <link rel="stylesheet" href="/${sheet}">`));
    console.log(`prerendered dist/${file} (${(out.length / 1024).toFixed(1)} kB)`);
  }
  console.log(`${styles.size} chart styles -> dist/${sheet}`);
} finally {
  delete globalThis.window;
  await vite.close();
}
