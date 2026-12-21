// Fails if the public build (dist/, deployed to govmed.nikshith.cv) contains any part of the local clinician
// workspace (client/workspace/): its routes, its page components or its paid-run endpoints.
// Usage: node scripts/check-public-build.mjs [dir]   (default dist/)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { APP_ROUTES } from '../cloudflare/routes.js';

const dist = resolve(process.argv[2] || join(import.meta.dirname, '..', 'dist'));
const MARKERS = ['ClinicianWorkspace', 'AgentPipeline', 'ResultsComparison', 'ApiTokenDialog', '/api/jobs', '/api/run-custom-case',
  '/api/experiments/run-case', '/api/reviews/queue', 'govbench.apiToken', 'govbench:auth-required', 'cw-modal'];
const ROUTES = ['/clinician', '/clinical-cases', '/pipeline', '/experiments', '/reports', '/run-case', '/dashboard', '/workspace'];

const files = [];
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|html|css|json)$/.test(f)) files.push(p); });
walk(dist);
const found = [];
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  for (const m of MARKERS) if (text.includes(m)) found.push(`${f}: ${m}`);
}
for (const r of ROUTES) if (APP_ROUTES.test(r)) found.push(`cloudflare/routes.js serves ${r}`);
if (!files.length) found.push(`${dist} is empty: build first`);
if (found.length) { console.error(`Workspace code in the public build (${found.length}):\n${found.slice(0, 10).join('\n')}`); process.exit(1); }
console.log(`Public build clean: ${files.length} files checked, no workspace route or component.`);
