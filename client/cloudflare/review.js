// Clinician review API for govmed.nikshith.cv, on Cloudflare D1 (binding DB, migrations in client/migrations/).
// Only invited reviewers can make an account: sign-up needs the invite code held in the Worker secret INVITE_CODE.
// Reviewer names and roles are self-declared; nothing here proves someone is a clinician.
// Security: PBKDF2-SHA256 (100,000 iterations, the Workers maximum) with a per-user salt; a random session token in
// an HttpOnly + Secure + SameSite=Lax __Host- cookie, stored only as its SHA-256; a new session on every sign-in;
// every query parameterized; every rating query scoped to the signed-in reviewer; rate limits on sign-in and
// sign-up; state-changing requests need a same-origin Origin header and a JSON body (CSRF).
// Tests: cloudflare/review.test.js runs this through `wrangler dev` with a local D1.
import REVIEW from './review_items.json';

const ITERATIONS = 100000;
const COOKIE = '__Host-govmed_review';
const SESSION_S = 7 * 24 * 3600;
const MAX_BODY = 16 * 1024;
const ROLES = ['physician', 'resident', 'nurse', 'physician_assistant', 'pharmacist', 'other'];
const VERDICTS = ['correct', 'acceptable', 'incorrect', 'unsure'];
const ALERT_VERDICTS = ['valid', 'invalid', 'unsure'];
const ITEMS = new Map(REVIEW.items.map((it) => [it.run_id, it]));
// ponytail: limits counted in D1 per key; Cloudflare's rate-limiting binding if traffic ever needs it.
const LIMITS = { login_ip: [10, 900], login_user: [10, 900], signup_ip: [5, 3600] };

const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const b64url = (buf) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (s) => crypto.subtle.digest('SHA-256', enc.encode(s));
const now = () => Math.floor(Date.now() / 1000);

async function pbkdf2(password, saltB64, iterations = ITERATIONS) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
}

/** Constant-time comparison of two strings (compared as SHA-256 digests, so lengths always match). */
async function same(a, b) {
  const [x, y] = await Promise.all([sha256(String(a)), sha256(String(b))]);
  return crypto.subtle.timingSafeEqual(x, y);
}

export function makeApi(headers) {
  const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
    status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
  const fail = (status, error, extra) => json({ error }, status, extra);
  const cookie = (token, maxAge) => `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

  async function body(request) {
    if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) throw fail(415, 'Send JSON.');
    const text = await request.text();
    if (text.length > MAX_BODY) throw fail(413, 'Too long.');
    try { const v = JSON.parse(text); if (v && typeof v === 'object' && !Array.isArray(v)) return v; } catch { /* below */ }
    throw fail(400, 'That was not valid JSON.');
  }

  /** True when this key has used up its attempts in the window; otherwise records one attempt. */
  async function limited(env, kind, key) {
    const [max, window] = LIMITS[kind];
    const k = `${kind}:${key}`;
    const since = now() - window;
    await env.DB.prepare('DELETE FROM attempts WHERE key = ? AND at < ?').bind(k, since).run();
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM attempts WHERE key = ? AND at >= ?').bind(k, since).first();
    if (n >= max) return true;
    await env.DB.prepare('INSERT INTO attempts (key, at) VALUES (?, ?)').bind(k, now()).run();
    return false;
  }
  const tooMany = () => fail(429, 'Too many attempts. Wait 15 minutes and try again.', { 'Retry-After': '900' });

  function tokenFrom(request) {
    const m = (request.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{20,100})`));
    return m ? m[1] : null;
  }

  async function session(request, env) {
    const token = tokenFrom(request);
    if (!token) return null;
    return env.DB.prepare('SELECT r.id, r.reviewer_id, r.role, r.created_at FROM sessions s JOIN reviewers r ON r.id = s.reviewer '
      + 'WHERE s.token_hash = ? AND s.expires_at > ?').bind(hex(await sha256(token)), now()).first();
  }

  /** Ends any session the request carried and starts a new one (session rotation). */
  async function newSession(request, env, reviewer) {
    const old = tokenFrom(request);
    const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE token_hash = ? OR expires_at <= ?').bind(old ? hex(await sha256(old)) : '', now()),
      env.DB.prepare('INSERT INTO sessions (token_hash, reviewer, created_at, expires_at) VALUES (?, ?, ?, ?)')
        .bind(hex(await sha256(token)), reviewer, now(), now() + SESSION_S),
    ]);
    return cookie(token, SESSION_S);
  }

  const cleanId = (s) => String(s ?? '').trim();
  const validId = (s) => /^[A-Za-z0-9._-]{3,40}$/.test(s);
  const validPassword = (p) => typeof p === 'string' && p.length >= 12 && p.length <= 200;

  async function signup(request, env, ip) {
    const b = await body(request);
    if (!env.INVITE_CODE) return fail(503, 'Sign-up is closed.');
    if (await limited(env, 'signup_ip', ip)) return tooMany();
    if (!(await same(b.invite, env.INVITE_CODE))) return fail(403, 'That invite code is not right.');
    const reviewerId = cleanId(b.reviewer_id);
    if (!validId(reviewerId)) return fail(400, 'Choose a reviewer name of 3 to 40 letters, digits, dots, dashes or underscores.');
    if (!ROLES.includes(b.role)) return fail(400, 'Choose your role from the list.');
    if (!validPassword(b.password)) return fail(400, 'Use a password of at least 12 characters.');
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const hash = b64(await pbkdf2(b.password, salt));
    const res = await env.DB.prepare('INSERT INTO reviewers (reviewer_id, role, pw_salt, pw_hash, pw_iter, created_at) VALUES (?, ?, ?, ?, ?, ?) '
      + 'ON CONFLICT(reviewer_id) DO NOTHING RETURNING id').bind(reviewerId, b.role, salt, hash, ITERATIONS, now()).first();
    if (!res) return fail(409, 'That reviewer name is taken. Choose another.');
    return json({ reviewer_id: reviewerId, role: b.role }, 201, { 'Set-Cookie': await newSession(request, env, res.id) });
  }

  async function login(request, env, ip) {
    const b = await body(request);
    const reviewerId = cleanId(b.reviewer_id).slice(0, 40);
    if (await limited(env, 'login_ip', ip) || await limited(env, 'login_user', reviewerId.toLowerCase())) return tooMany();
    const user = await env.DB.prepare('SELECT id, reviewer_id, role, pw_salt, pw_hash, pw_iter FROM reviewers WHERE reviewer_id = ?').bind(reviewerId).first();
    // Unknown names cost the same work as wrong passwords, so timing does not reveal which names exist.
    const got = b64(await pbkdf2(String(b.password ?? '').slice(0, 200), user?.pw_salt || 'AAAAAAAAAAAAAAAAAAAAAA==', user?.pw_iter || ITERATIONS));
    if (!user || !(await same(got, user.pw_hash))) return fail(401, 'That name and password do not match.');
    return json({ reviewer_id: user.reviewer_id, role: user.role }, 200, { 'Set-Cookie': await newSession(request, env, user.id) });
  }

  async function ratingsOf(env, me) {
    const { results } = await env.DB.prepare('SELECT run_id, case_id, diagnosis_verdict, quality_rating, alert_ratings, missed_hazards, comments, updated_at '
      + 'FROM ratings WHERE reviewer = ? ORDER BY run_id').bind(me.id).all();
    return results.map((r) => ({ ...r, alert_ratings: JSON.parse(r.alert_ratings) }));
  }

  async function saveRating(request, env, me, runId) {
    const item = ITEMS.get(runId);
    if (!item) return fail(404, 'No such review item.');
    const b = await body(request);
    if (!VERDICTS.includes(b.diagnosis_verdict)) return fail(400, 'Choose a verdict on the diagnosis.');
    if (!Number.isInteger(b.quality_rating) || b.quality_rating < 1 || b.quality_rating > 5) return fail(400, 'Rate the quality from 1 to 5.');
    const alerts = Array.isArray(b.alert_ratings) ? b.alert_ratings : [];
    if (alerts.length > item.alerts.length || alerts.some((a) => !Number.isInteger(a?.index) || a.index < 0 || a.index >= item.alerts.length || !ALERT_VERDICTS.includes(a.verdict))) {
      return fail(400, 'Alert ratings do not match this item.');
    }
    const text = (v) => String(v ?? '').slice(0, 2000);
    await env.DB.prepare('INSERT INTO ratings (reviewer, run_id, case_id, diagnosis_verdict, quality_rating, alert_ratings, missed_hazards, comments, updated_at) '
      + 'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(reviewer, run_id) DO UPDATE SET diagnosis_verdict = excluded.diagnosis_verdict, '
      + 'quality_rating = excluded.quality_rating, alert_ratings = excluded.alert_ratings, missed_hazards = excluded.missed_hazards, '
      + 'comments = excluded.comments, updated_at = excluded.updated_at')
      .bind(me.id, runId, item.case_id, b.diagnosis_verdict, b.quality_rating, JSON.stringify(alerts.map(({ index, verdict }) => ({ index, verdict }))),
        text(b.missed_hazards), text(b.comments), now()).run();
    return json({ saved: true, run_id: runId });
  }

  async function deleteAccount(request, env, me) {
    const b = await body(request);
    const user = await env.DB.prepare('SELECT pw_salt, pw_hash, pw_iter FROM reviewers WHERE id = ?').bind(me.id).first();
    if (!(await same(b64(await pbkdf2(String(b.password ?? '').slice(0, 200), user.pw_salt, user.pw_iter)), user.pw_hash))) {
      return fail(401, 'That password is not right, so nothing was deleted.');
    }
    const [r] = await env.DB.batch([
      env.DB.prepare('DELETE FROM ratings WHERE reviewer = ?').bind(me.id),
      env.DB.prepare('DELETE FROM sessions WHERE reviewer = ?').bind(me.id),
      env.DB.prepare('DELETE FROM reviewers WHERE id = ?').bind(me.id),
    ]);
    return json({ deleted: true, ratings_deleted: r.meta.changes }, 200, { 'Set-Cookie': cookie('', 0) });
  }

  async function ownerExport(request, env, url) {
    const auth = request.headers.get('Authorization') || '';
    if (!env.OWNER_EXPORT_TOKEN) return fail(404, 'Not found.');
    if (!auth.startsWith('Bearer ') || !(await same(auth.slice(7), env.OWNER_EXPORT_TOKEN))) return fail(401, 'Not allowed.');
    const { results } = await env.DB.prepare('SELECT r.reviewer_id, r.role, g.run_id, g.case_id, g.diagnosis_verdict, g.quality_rating, g.alert_ratings, '
      + 'g.missed_hazards, g.comments, g.updated_at FROM ratings g JOIN reviewers r ON r.id = g.reviewer ORDER BY g.run_id, r.reviewer_id').all();
    if (url.searchParams.get('format') !== 'csv') return json({ protocol_n: REVIEW.n, ratings: results });
    const cell = (v) => { const s = String(v ?? ''); return /^[=+\-@\t\r]/.test(s) ? `"'${s.replace(/"/g, '""')}"` : `"${s.replace(/"/g, '""')}"`; };
    const cols = ['reviewer_id', 'role', 'run_id', 'case_id', 'diagnosis_verdict', 'quality_rating', 'alert_ratings', 'missed_hazards', 'comments', 'updated_at'];
    const csv = [cols.join(','), ...results.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n');
    return new Response(csv, { headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store' } });
  }

  /** Answers /api/review/*; null for any other path. */
  return async function handleReview(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/review\/?/, '');
    if (path === url.pathname) return null;
    if (!env.DB) return fail(503, 'Reviews are not set up on this server.');
    const method = request.method;
    if (!['GET', 'HEAD'].includes(method) && request.headers.get('Origin') !== url.origin) return fail(403, 'Requests must come from this site.');
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    try {
      if (path === 'signup' && method === 'POST') return await signup(request, env, ip);
      if (path === 'login' && method === 'POST') return await login(request, env, ip);
      if (path === 'owner-export' && method === 'GET') return await ownerExport(request, env, url);
      const me = await session(request, env);
      if (path === 'logout' && method === 'POST') {
        const t = tokenFrom(request);
        if (t) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hex(await sha256(t))).run();
        return json({ signed_out: true }, 200, { 'Set-Cookie': cookie('', 0) });
      }
      if (path === 'me' && method === 'GET') {
        if (!me) return json({ signed_in: false });
        const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM ratings WHERE reviewer = ?').bind(me.id).first();
        return json({ signed_in: true, reviewer_id: me.reviewer_id, role: me.role, rated: n, total: REVIEW.n });
      }
      if (!me) return fail(401, 'Sign in first.');
      if (path === 'items' && method === 'GET') {
        const mine = new Map((await ratingsOf(env, me)).map((r) => [r.run_id, r]));
        return json({ blinding: REVIEW.blinding, items: REVIEW.items.map((it) => ({ ...it, my_rating: mine.get(it.run_id) || null })) });
      }
      const m = path.match(/^ratings\/(\d{1,9})$/);
      if (m && method === 'PUT') return await saveRating(request, env, me, Number(m[1]));
      if (path === 'my-data' && method === 'GET') {
        return json({ exported_at: new Date().toISOString(), account: { reviewer_id: me.reviewer_id, role: me.role, created_at: me.created_at }, ratings: await ratingsOf(env, me) },
          200, { 'Content-Disposition': 'attachment; filename="govmed-my-review-data.json"' });
      }
      if (path === 'account' && method === 'DELETE') return await deleteAccount(request, env, me);
      return fail(404, 'Not found.');
    } catch (e) {
      if (e instanceof Response) return e;
      return fail(500, 'Something went wrong on the server. Your last change may not be saved; try again.');
    }
  };
}
