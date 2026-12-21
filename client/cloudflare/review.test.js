// @vitest-environment node
// The clinician review API through the real Worker under `wrangler dev`, with a local D1 that gets the migrations in
// client/migrations/. Needs `npm run build && node cloudflare/prepare.mjs` first (npm run test:worker does both).
// Test reviewers live only in a temporary local database that is deleted afterwards.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 8793;
const BASE = `http://127.0.0.1:${PORT}`;
const INVITE = 'test-invite-code-not-real';
const OWNER = 'test-owner-token-not-real';
const CONFIG = '.cloudflare/wrangler.json';
let dir;
let dev;
let ORIGIN = BASE;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'govmed-d1-'));
  execFileSync('npx', ['wrangler@4', 'd1', 'migrations', 'apply', 'DB', '--local', '--config', CONFIG, '--persist-to', dir], { stdio: 'pipe', env: { ...process.env, CI: '1' } });
  dev = spawn('npx', ['wrangler@4', 'dev', '--config', CONFIG, '--local', '--ip', '127.0.0.1', '--port', String(PORT), '--persist-to', dir,
    '--var', `INVITE_CODE:${INVITE}`, '--var', `OWNER_EXPORT_TOKEN:${OWNER}`, '--show-interactive-dev-session=false'], { stdio: 'pipe', env: { ...process.env, CI: '1' } });
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`${BASE}/api/review/me`);
      if (r.ok) break;
    } catch { /* not up yet */ }
    await new Promise((res) => setTimeout(res, 500));
  }
  const echo = await fetch(`${BASE}/api/review/signup`, { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: '{}' });
  expect(echo.status).toBe(403);
}, 90000);

afterAll(() => {
  dev?.kill();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

const jar = () => ({ cookie: '' });
async function call(path, { method = 'GET', body, who, origin = ORIGIN, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) { h['Content-Type'] ??= 'application/json'; }
  if (method !== 'GET' && origin) h.Origin = origin;
  if (who?.cookie) h.Cookie = who.cookie;
  const res = await fetch(`${BASE}/api/review/${path}`, { method, headers: h, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
  const set = res.headers.get('set-cookie');
  if (who && set) who.cookie = set.split(';')[0];
  const text = await res.text();
  let data = text;
  try { data = JSON.parse(text); } catch { /* csv or plain */ }
  return { status: res.status, data, set, headers: res.headers };
}

const A = jar();
const B = jar();
const PASS_A = 'correct horse battery A';
const PASS_B = 'correct horse battery B';
const RATING = { diagnosis_verdict: 'incorrect', quality_rating: 2, alert_ratings: [], missed_hazards: 'none', comments: '=HYPERLINK("x")' };

describe('sign-up needs the invite code', () => {
  it('rejects a wrong code, a weak password, a bad name; accepts a good sign-up with a hardened cookie', async () => {
    expect((await call('signup', { method: 'POST', body: { invite: 'nope', reviewer_id: 'dr.a', role: 'physician', password: PASS_A } })).status).toBe(403);
    expect((await call('signup', { method: 'POST', body: { invite: INVITE, reviewer_id: 'dr.a', role: 'physician', password: 'short' } })).status).toBe(400);
    const ok = await call('signup', { method: 'POST', body: { invite: INVITE, reviewer_id: 'dr.a', role: 'physician', password: PASS_A }, who: A });
    expect(ok.status).toBe(201);
    expect(ok.set).toMatch(/^__Host-govmed_review=[A-Za-z0-9_-]{40,}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800$/);
    expect((await call('signup', { method: 'POST', body: { invite: INVITE, reviewer_id: 'DR.A', role: 'nurse', password: PASS_B } })).status).toBe(409);
    expect((await call('signup', { method: 'POST', body: { invite: INVITE, reviewer_id: 'dr.b', role: 'pharmacist', password: PASS_B }, who: B })).status).toBe(201);
  });
});

describe('CSRF and input checks', () => {
  it('state-changing requests need this site as Origin and a JSON body', async () => {
    expect((await call('ratings/2079', { method: 'PUT', body: RATING, who: A, origin: null })).status).toBe(403);
    expect((await call('ratings/2079', { method: 'PUT', body: RATING, who: A, origin: 'https://evil.example' })).status).toBe(403);
    expect((await call('ratings/2079', { method: 'PUT', body: 'diagnosis_verdict=correct', who: A, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })).status).toBe(415);
    expect((await call('ratings/2079', { method: 'PUT', body: '{not json', who: A })).status).toBe(400);
    expect((await call('ratings/2079', { method: 'PUT', body: { ...RATING, quality_rating: 9 }, who: A })).status).toBe(400);
    expect((await call('ratings/2079', { method: 'PUT', body: { ...RATING, alert_ratings: [{ index: 99, verdict: 'valid' }] }, who: A })).status).toBe(400);
    expect((await call('ratings/1', { method: 'PUT', body: RATING, who: A })).status).toBe(404);
    expect((await call('items')).status).toBe(401);
    expect((await call('nope', { who: A })).status).toBe(404);
  });
});

describe('per-reviewer isolation', () => {
  it('reviewer B cannot read or change reviewer A\'s ratings', async () => {
    expect((await call('ratings/2079', { method: 'PUT', body: RATING, who: A })).status).toBe(200);
    const itemsB = await call('items', { who: B });
    expect(itemsB.data.items).toHaveLength(50);
    expect(itemsB.data.items.every((it) => it.my_rating === null)).toBe(true);
    expect(JSON.stringify(itemsB.data.items)).not.toMatch(/variant|"V[1-5](-CL)?"/i); // blinded
    // B rates the same item; a reviewer field in the body is ignored.
    expect((await call('ratings/2079', { method: 'PUT', body: { ...RATING, diagnosis_verdict: 'correct', quality_rating: 5, reviewer: 1, reviewer_id: 'dr.a' }, who: B })).status).toBe(200);
    const a = (await call('items', { who: A })).data.items.find((it) => it.run_id === 2079).my_rating;
    expect([a.diagnosis_verdict, a.quality_rating]).toEqual(['incorrect', 2]);
    const mineB = await call('my-data', { who: B });
    expect(mineB.data.account.reviewer_id).toBe('dr.b');
    expect(mineB.data.ratings.map((r) => r.diagnosis_verdict)).toEqual(['correct']);
    expect(mineB.headers.get('content-disposition')).toContain('attachment');
    expect((await call('me', { who: A })).data).toMatchObject({ signed_in: true, reviewer_id: 'dr.a', rated: 1, total: 50 });
  });
});

describe('sessions', () => {
  it('signing in rotates the session; the old cookie stops working; sign-out ends it', async () => {
    const old = A.cookie;
    expect((await call('login', { method: 'POST', body: { reviewer_id: 'dr.a', password: 'wrong password here' } })).status).toBe(401);
    expect((await call('login', { method: 'POST', body: { reviewer_id: 'nobody', password: PASS_A } })).status).toBe(401);
    expect((await call('login', { method: 'POST', body: { reviewer_id: 'Dr.A', password: PASS_A }, who: A })).status).toBe(200);
    expect(A.cookie).not.toBe(old);
    expect((await call('me', { who: { cookie: old } })).data.signed_in).toBe(false);
    expect((await call('me', { who: A })).data.signed_in).toBe(true);
    const tmp = { cookie: A.cookie };
    expect((await call('logout', { method: 'POST', body: {}, who: tmp })).set).toMatch(/Max-Age=0/);
    expect((await call('me', { who: { cookie: A.cookie } })).data.signed_in).toBe(false);
    expect((await call('login', { method: 'POST', body: { reviewer_id: 'dr.a', password: PASS_A }, who: A })).status).toBe(200);
  });
});

describe('owner export', () => {
  it('needs the owner token; gives JSON and spreadsheet-safe CSV', async () => {
    expect((await call('owner-export')).status).toBe(401);
    expect((await call('owner-export', { headers: { Authorization: 'Bearer wrong' } })).status).toBe(401);
    expect((await call('owner-export', { who: A })).status).toBe(401);
    const j = await call('owner-export', { headers: { Authorization: `Bearer ${OWNER}` } });
    expect(j.data.ratings.map((r) => r.reviewer_id).sort()).toEqual(['dr.a', 'dr.b']);
    const c = await call('owner-export?format=csv', { headers: { Authorization: `Bearer ${OWNER}` } });
    expect(c.headers.get('content-type')).toContain('text/csv');
    expect(c.data).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe('your data: delete the account', () => {
  it('needs the password, then removes the account, sessions and ratings', async () => {
    expect((await call('account', { method: 'DELETE', body: { password: 'wrong password here' }, who: B })).status).toBe(401);
    const del = await call('account', { method: 'DELETE', body: { password: PASS_B }, who: B });
    expect(del.data).toEqual({ deleted: true, ratings_deleted: 1 });
    expect((await call('me', { who: B })).data.signed_in).toBe(false);
    expect((await call('login', { method: 'POST', body: { reviewer_id: 'dr.b', password: PASS_B } })).status).toBe(401);
    const j = await call('owner-export', { headers: { Authorization: `Bearer ${OWNER}` } });
    expect(j.data.ratings.map((r) => r.reviewer_id)).toEqual(['dr.a']);
  });
});

describe('rate limits', () => {
  it('sign-in is limited to 10 tries per 15 minutes', async () => {
    const statuses = [];
    for (let i = 0; i < 12; i++) statuses.push((await call('login', { method: 'POST', body: { reviewer_id: 'dr.a', password: `guess ${i} guess guess` } })).status);
    expect(statuses).toContain(429);
    expect(statuses.slice(statuses.indexOf(429))).toEqual(statuses.slice(statuses.indexOf(429)).map(() => 429));
    expect((await call('login', { method: 'POST', body: { reviewer_id: 'dr.a', password: PASS_A } })).status).toBe(429); // even the right password
  });
  it('sign-up is limited to 5 per hour', async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await call('signup', { method: 'POST', body: { invite: 'wrong', reviewer_id: `x${i}xx`, role: 'other', password: 'x'.repeat(12) } })).status);
    expect(statuses).toContain(429);
  });
});
