// Turns dist/ into a Cloudflare Workers static site in .cloudflare/ (gitignored), served at govmed.nikshith.cv.
// Run by `npm run deploy` after `vite build`.
import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const NAME = 'govmed';
const DOMAIN = 'nikshith.cv';
const headers = {
  'X-Content-Type-Options': 'nosniff',
  'Strict-Transport-Security': 'max-age=31536000',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  // Everything is same-origin, so the site can isolate itself fully (ZAP 90004).
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  // A static results viewer: no network calls beyond this site, no third-party scripts.
  'Content-Security-Policy': [
    "default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data:", "font-src 'self'",
    "connect-src 'self'", "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'none'", "frame-ancestors 'none'",
  ].join('; '),
};

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
const out = join(root, '.cloudflare');
const site = join(out, 'public');
const REVALIDATE = 'public, max-age=0, must-revalidate';
const FOREVER = 'public, max-age=31536000, immutable';

if (!existsSync(join(dist, 'index.html'))) throw new Error('No dist/index.html: build the app first.');
rmSync(out, { recursive: true, force: true });
cpSync(dist, site, { recursive: true });

// no-transform on pages: stops Cloudflare adding its analytics script to them.
const dirs = readdirSync(site, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
writeFileSync(join(site, '_headers'), `/*\n  Cache-Control: ${REVALIDATE}, no-transform\n`
  + Object.entries(headers).map(([k, v]) => `  ${k}: ${v}\n`).join('')
  + dirs.map(d => `\n/${d}/*\n  ! Cache-Control\n  Cache-Control: ${d === 'assets' ? FOREVER : REVALIDATE}\n`).join(''));

writeFileSync(join(out, 'headers.json'), JSON.stringify(headers));
cpSync(join(import.meta.dirname, 'worker.js'), join(out, 'worker.js'));
for (const f of ['routes.js', 'review.js', 'review_items.json']) cpSync(join(import.meta.dirname, f), join(out, f));
writeFileSync(join(out, 'wrangler.json'), JSON.stringify({
  name: `nikshith-${NAME}`,
  main: 'worker.js',
  compatibility_date: '2026-12-01',
  workers_dev: false,
  preview_urls: false,
  send_metrics: false,
  // The custom domain makes the DNS record; the explicit route wins over the zone's wildcard *.nikshith.cv/* route
  // (which points at the portfolio Worker).
  routes: [{ pattern: `${NAME}.${DOMAIN}`, custom_domain: true }, { pattern: `${NAME}.${DOMAIN}/*`, zone_name: DOMAIN }],
  // Clinician review accounts and ratings. Secrets (never in git or here): INVITE_CODE, OWNER_EXPORT_TOKEN,
  // set with `npx wrangler@4 secret put <NAME> --config .cloudflare/wrangler.json`.
  d1_databases: [{ binding: 'DB', database_name: 'govmed-reviews', database_id: '5f768f63-4ded-4192-90c7-8032158e01fa', migrations_dir: '../migrations' }],
  assets: { directory: './public', binding: 'ASSETS', not_found_handling: 'none', run_worker_first: ['/api/*'] },
}, null, 2));
console.log(`.cloudflare/ is ready for ${NAME}.${DOMAIN}`);
