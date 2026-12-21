// /review: invited clinicians rate the 50 fixed protocol items (benchmarks/clinician_protocol_50.json).
// Talks to the review API in cloudflare/review.js; needs the network. The session lives in an HttpOnly cookie that
// this code never sees. ReviewerData is the reviewer part of /your-data (export and delete).
import { useEffect, useState } from 'react';
import { ErrorText, Link } from './App.jsx';

const ROLES = [['physician', 'Physician'], ['resident', 'Resident'], ['nurse', 'Nurse'], ['physician_assistant', 'Physician assistant'], ['pharmacist', 'Pharmacist'], ['other', 'Other']];
const VERDICTS = [['correct', 'Correct'], ['acceptable', 'Acceptable (reasonable, not the best answer)'], ['incorrect', 'Incorrect'], ['unsure', 'Unsure']];
const ALERT_VERDICTS = [['valid', 'Valid'], ['invalid', 'Not valid'], ['unsure', 'Unsure']];

/** Calls the review API. Throws an Error with words a person can act on. */
export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api/review/${path}`, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Could not reach the review server. The review pages need the internet; check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || (res.status === 404 ? 'The review server is not available here.' : `The server answered ${res.status}. Try again.`));
  if (!data) throw new Error('The review server is not available here.'); // e.g. a page instead of the API
  return data;
}

function useMe() {
  const [state, setState] = useState({ loading: true });
  const load = () => { setState({ loading: true }); api('me').then((me) => setState({ me })).catch((e) => setState({ error: e.message })); };
  useEffect(load, []);
  return [state, load];
}

const SelfDeclared = () => (
  <p className="label-ai" role="note"><strong>Reviewer names and roles are self-declared.</strong> The site cannot check that a reviewer is a clinician. Accounts are by invitation only; the public cannot sign up.</p>
);

export function Review() {
  const [{ loading, me, error }, reload] = useMe();
  return (
    <>
      <h1>Clinician review</h1>
      <p className="lede">Invited clinicians rate {me?.total ?? 'the'} fixed research outputs, so the study can report how often doctors agree with the pipeline and with each other.</p>
      <SelfDeclared />
      <p className="small muted">This page needs the internet; it does not work offline. Ratings are AI research outputs being judged, not advice.</p>
      {loading && <p role="status">Checking whether you are signed in…</p>}
      {error && <ErrorText title="Review not available">{error} <button type="button" className="btn" onClick={reload}>Try again</button></ErrorText>}
      {me && !me.signed_in && <SignIn onDone={reload} />}
      {me?.signed_in && <Workspace me={me} onChange={reload} />}
    </>
  );
}

function SignIn({ onDone }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ reviewer_id: '', password: '', invite: '', role: 'physician', password2: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    if (mode === 'signup' && f.password !== f.password2) return setError('The two passwords are different.');
    setBusy(true);
    setError(null);
    try {
      await api(mode, { method: 'POST', body: mode === 'login' ? { reviewer_id: f.reviewer_id, password: f.password } : { invite: f.invite, reviewer_id: f.reviewer_id, role: f.role, password: f.password } });
      onDone();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
    return undefined;
  };
  return (
    <section className="card auth" aria-labelledby="auth-h">
      <div className="theme" role="radiogroup" aria-label="Sign in or join">
        <button type="button" role="radio" aria-checked={mode === 'login'} onClick={() => setMode('login')}>Sign in</button>
        <button type="button" role="radio" aria-checked={mode === 'signup'} onClick={() => setMode('signup')}>Join with an invite code</button>
      </div>
      <h2 id="auth-h">{mode === 'login' ? 'Sign in' : 'Join with an invite code'}</h2>
      <form onSubmit={submit} className="stack">
        {mode === 'signup' && <label>Invite code <input type="password" required autoComplete="off" value={f.invite} onChange={set('invite')} maxLength={200} /></label>}
        <label>Reviewer name <span className="small muted">(3 to 40 letters, digits, dots, dashes or underscores; others see only this)</span>
          <input type="text" required autoComplete="username" value={f.reviewer_id} onChange={set('reviewer_id')} maxLength={40} pattern="[A-Za-z0-9._\-]{3,40}" /></label>
        {mode === 'signup' && <label>Your role <select value={f.role} onChange={set('role')}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
        <label>Password {mode === 'signup' && <span className="small muted">(at least 12 characters)</span>}
          <input type="password" required minLength={mode === 'signup' ? 12 : 1} maxLength={200} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} /></label>
        {mode === 'signup' && <label>Password again <input type="password" required maxLength={200} autoComplete="new-password" value={f.password2} onChange={set('password2')} /></label>}
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create reviewer account'}</button>
      </form>
      {error && <ErrorText title={mode === 'login' ? 'Not signed in' : 'Account not created'}>{error}</ErrorText>}
      <p className="small muted">One session cookie keeps you signed in for up to 7 days. No other cookies, no tracking. You can download or delete your account and ratings on <Link to="/your-data">Your data</Link>.</p>
    </section>
  );
}

function Workspace({ me, onChange }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [at, setAt] = useState(0);
  const load = () => api('items').then((d) => {
    setItems(d.items);
    setAt((cur) => (cur || Math.max(0, d.items.findIndex((it) => !it.my_rating))));
  }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const signOut = async () => { try { await api('logout', { method: 'POST', body: {} }); } catch { /* the cookie may already be gone */ } onChange(); };
  if (error) return <ErrorText title="Could not load the review items">{error}</ErrorText>;
  if (!items) return <p role="status">Loading the review items…</p>;
  const done = items.filter((it) => it.my_rating).length;
  return (
    <>
      <div className="who">
        <p>Signed in as <strong>{me.reviewer_id}</strong> ({ROLES.find(([v]) => v === me.role)?.[1] || me.role}). <span role="status">{done} of {items.length} rated.</span></p>
        <button type="button" className="btn" onClick={signOut}>Sign out</button>
      </div>
      <progress max={items.length} value={done} aria-label={`${done} of ${items.length} rated`} />
      <nav aria-label="Review items" className="item-nav">
        {items.map((it, i) => (
          <button key={it.run_id} type="button" aria-current={i === at ? 'true' : undefined} onClick={() => setAt(i)}
            aria-label={`Item ${it.position}${it.my_rating ? ', rated' : ''}`}>{it.position}{it.my_rating ? ' ✓' : ''}</button>
        ))}
      </nav>
      <RateItem key={items[at].run_id} item={items[at]} onSaved={async () => {
        await load();
        const next = items.findIndex((it, i) => i > at && !it.my_rating);
        if (next >= 0) setAt(next);
      }} />
    </>
  );
}

function Radios({ legend, name, options, value, onChange }) {
  return (
    <fieldset className="field radios">
      <legend>{legend}</legend>
      {options.map(([v, l]) => (
        <label key={v}><input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} /> {l}</label>
      ))}
    </fieldset>
  );
}

function RateItem({ item, onSaved }) {
  const r = item.my_rating;
  const [verdict, setVerdict] = useState(r?.diagnosis_verdict || '');
  const [quality, setQuality] = useState(r ? String(r.quality_rating) : '');
  const [alerts, setAlerts] = useState(() => Object.fromEntries((r?.alert_ratings || []).map((a) => [a.index, a.verdict])));
  const [missed, setMissed] = useState(r?.missed_hazards || '');
  const [comments, setComments] = useState(r?.comments || '');
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);
  const save = async (e) => {
    e.preventDefault();
    if (!verdict || !quality) return setError('Choose a verdict on the diagnosis and a quality rating first.');
    setError(null);
    setStatus('Saving…');
    try {
      await api(`ratings/${item.run_id}`, { method: 'PUT', body: { diagnosis_verdict: verdict, quality_rating: Number(quality), missed_hazards: missed, comments,
        alert_ratings: Object.entries(alerts).map(([index, v]) => ({ index: Number(index), verdict: v })) } });
      setStatus(`Saved item ${item.position}.`);
      await onSaved();
    } catch (err) { setStatus(null); setError(err.message); }
    return undefined;
  };
  return (
    <form className="rate" onSubmit={save} aria-labelledby="item-h">
      <h2 id="item-h">Item {item.position} <span className="tag">{item.case_id.split('_')[0]}</span></h2>
      <h3>Case</h3>
      <p className="case-q">{item.case_text}</p>
      {item.options && <ul className="options" aria-label="Options">{Object.entries(item.options).map(([k, v]) => <li key={k}><strong>{k}.</strong> {v}</li>)}</ul>}
      <h3>What the AI answered</h3>
      <p><strong>{item.primary_diagnosis || 'No answer'}</strong>{item.options?.[item.primary_diagnosis] ? `: ${item.options[item.primary_diagnosis]}` : ''}</p>
      {item.differentials.length > 0 && <><h4>Other possibilities it listed</h4><ul>{item.differentials.map((d, i) => <li key={i}><strong>{d.condition}</strong>{d.justification ? `: ${d.justification}` : ''}</li>)}</ul></>}
      {item.next_steps.length > 0 && <><h4>Next steps it suggested</h4><ul>{item.next_steps.map((s, i) => <li key={i}>{String(s)}</li>)}</ul></>}
      <Radios legend="Is the AI's answer right?" name="verdict" options={VERDICTS} value={verdict} onChange={setVerdict} />
      <Radios legend="Overall quality (1 poor, 5 excellent)" name="quality" options={[1, 2, 3, 4, 5].map((n) => [String(n), String(n)])} value={quality} onChange={setQuality} />
      {item.alerts.length > 0 && (
        <>
          <h3>Alerts the checks raised ({item.alerts.length})</h3>
          {item.alerts.map((a) => (
            <Radios key={a.index} legend={`${a.severity} · ${a.category}: ${a.description}`} name={`alert-${a.index}`} options={ALERT_VERDICTS}
              value={alerts[a.index] || ''} onChange={(v) => setAlerts({ ...alerts, [a.index]: v })} />
          ))}
        </>
      )}
      <label className="block">Hazards the AI missed (optional) <textarea rows={3} maxLength={2000} value={missed} onChange={(e) => setMissed(e.target.value)} /></label>
      <label className="block">Comments (optional) <textarea rows={3} maxLength={2000} value={comments} onChange={(e) => setComments(e.target.value)} /></label>
      <button type="submit" className="btn btn-primary">{r ? 'Update rating' : 'Save rating'}</button>
      <span role="status" className="status-inline">{status}</span>
      {error && <ErrorText title="Not saved">{error}</ErrorText>}
    </form>
  );
}

/** The reviewer section of /your-data: download or delete the account and its ratings. */
export function ReviewerData() {
  const [{ loading, me, error }, reload] = useMe();
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);
  const download = async () => {
    setErr(null);
    try {
      const data = await api('my-data');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      a.download = 'govmed-my-review-data.json';
      a.click();
      URL.revokeObjectURL(a.href);
      setMsg('Downloaded your account details and ratings.');
    } catch (e) { setErr(e.message); }
  };
  const del = async (e) => {
    e.preventDefault();
    if (!window.confirm('Delete your reviewer account and all your ratings? This cannot be undone.')) return;
    setErr(null);
    try {
      const r = await api('account', { method: 'DELETE', body: { password } });
      setPassword('');
      setMsg(`Deleted your account and ${r.ratings_deleted} rating${r.ratings_deleted === 1 ? '' : 's'}. You are signed out.`);
      reload();
    } catch (e2) { setErr(e2.message); }
  };
  return (
    <section aria-labelledby="rd-h">
      <h2 id="rd-h">Clinician reviewer accounts</h2>
      <p>Only invited reviewers have accounts. If you have one, the review server keeps your reviewer name, role, a salted password hash, your ratings and a session cookie. Nobody else can read your ratings except the study owner, who exports them for analysis.</p>
      {loading && <p role="status">Checking for a reviewer sign-in…</p>}
      {error && <p className="muted">Could not reach the review server ({error}) This part needs the internet.</p>}
      {me && !me.signed_in && <p className="muted">You are not signed in as a reviewer on this browser. To download or delete a reviewer account, <Link to="/review">sign in</Link> first.</p>}
      {me?.signed_in && (
        <>
          <p>Signed in as <strong>{me.reviewer_id}</strong>, {me.rated} rating{me.rated === 1 ? '' : 's'} saved.</p>
          <button type="button" className="btn" onClick={download}>Download my review data (JSON)</button>
          <form onSubmit={del} className="stack danger-zone">
            <label>Password, to confirm deletion <input type="password" required autoComplete="current-password" value={password} maxLength={200} onChange={(e) => setPassword(e.target.value)} /></label>
            <button type="submit" className="btn btn-danger">Delete my reviewer account and ratings</button>
          </form>
        </>
      )}
      {msg && <p role="status" className="status">{msg}</p>}
      {err && <ErrorText title="Not done">{err}</ErrorText>}
    </section>
  );
}
