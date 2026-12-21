// /cases: replay one MedQA question through the stored runs. The files in public/replay/ are written by
// scripts/build_replay.py from results/medqa_paired.db; nothing here calls a model. The question list loads only on
// this page, and each question's detail file (25 questions per file) only when one is opened.
import { useEffect, useMemo, useState } from 'react';
import { ErrorText, Link, useHydrated } from './App.jsx';
import { baseline, CHECKS, fileUrl } from './data.js';
import { CHECK_NAMES, LEVEL, stagesFor } from './levels.js';

export { CHECK_NAMES, LEVEL };
const PAGE = 30;

export const OUTCOMES = {
  all: ['Any', () => true],
  fixed: ['A revision fixed the answer', (q) => q.fixed.length > 0],
  broke: ['A revision broke the answer', (q) => q.broke.length > 0],
  right: ['Every configuration right', (q) => Object.values(q.answers).every((a) => a === q.key)],
  wrong: ['Every configuration wrong', (q) => Object.values(q.answers).every((a) => a !== q.key)],
  split: ['Configurations disagree', (q) => new Set(Object.values(q.answers)).size > 1],
};

/** Questions matching the search words (all must appear), the USMLE step and the outcome filter. */
export function filterQuestions(questions, { text = '', step = 'all', outcome = 'all' }) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const test = (OUTCOMES[outcome] || OUTCOMES.all)[1];
  return questions.filter((q) => (step === 'all' || q.step === step) && test(q)
    && words.every((w) => `${q.id} ${q.n} ${q.preview}`.toLowerCase().includes(w)));
}

export const Label = () => (
  <p className="label-ai" role="note"><strong>Stored research runs, AI-generated, not medical advice.</strong> These are exam questions about fictional patients and what a language-model pipeline answered when it was run. Nothing here is run again, and none of it is advice.</p>
);

const cache = new Map();
export const resetJsonCache = () => cache.clear(); // tests
/** Fetches a JSON file once per page view. */
export function getJson(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .catch((e) => { cache.delete(url); throw e; }));
  }
  return cache.get(url);
}

function useQueryId() {
  const read = () => new URLSearchParams(window.location.search).get('id');
  const [id, setId] = useState(read);
  useEffect(() => {
    const on = () => setId(read());
    window.addEventListener('popstate', on);
    window.addEventListener('govmed:navigate', on);
    return () => { window.removeEventListener('popstate', on); window.removeEventListener('govmed:navigate', on); };
  }, []);
  return useHydrated() ? id : null; // the prerendered /cases is the list
}

/** Placeholder blocks while a file loads; the words are read out, the blocks are decoration. */
const Skeleton = ({ label, rows = 3 }) => (
  <div className="skeleton">
    <p role="status" className="small muted">{label}</p>
    {Array.from({ length: rows }, (_, i) => <div key={i} className="sk-block" aria-hidden="true"><i /><i /><i /></div>)}
  </div>
);

const LoadError = ({ what, retry }) => (
  <ErrorText title={`Could not load ${what}`}>
    This needs the internet the first time; questions you have opened before work offline. <button type="button" className="btn" onClick={retry}>Try again</button>
  </ErrorText>
);

export function Cases() {
  const id = useQueryId();
  const [index, setIndex] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    getJson('/replay/index.json').then((d) => alive && (setIndex(d), setError(null))).catch(() => alive && setError(true));
    return () => { alive = false; };
  }, [attempt]);
  return (
    <>
      <header className="page-head">
        <h1>Case explorer</h1>
      </header>
      <Label />
      {/* outside the loading state, so the page's main text is in the prerendered HTML (#26) */}
      {!id && <p className="lede">Pick one of the {baseline.n} MedQA exam questions to see what the pipeline answered at every governance level, what each check flagged, and whether a revision fixed or broke the answer.</p>}
      {error && <LoadError what="the question list" retry={() => setAttempt((a) => a + 1)} />}
      {!error && !index && <Skeleton label="Loading the question list…" rows={4} />}
      {index && (id ? <CaseDetail index={index} id={id} /> : <CaseList index={index} />)}
    </>
  );
}

function CaseList({ index }) {
  const [text, setText] = useState('');
  const [step, setStep] = useState('all');
  const [outcome, setOutcome] = useState('all');
  const [shown, setShown] = useState(PAGE);
  const steps = useMemo(() => [...new Set(index.questions.map((q) => q.step))], [index]);
  const found = filterQuestions(index.questions, { text, step, outcome });
  const set = (fn) => (e) => { fn(e.target.value); setShown(PAGE); };
  return (
    <>
      <SaveOffline index={index} />
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label>Search the questions <input type="search" value={text} maxLength={100} onChange={set(setText)} placeholder="e.g. murmur, warfarin, 13" /></label>
        <label>USMLE step <select value={step} onChange={set(setStep)}><option value="all">All</option>{steps.map((s) => <option key={s} value={s}>{s}</option>)}</select></label>
        <label>What happened <select value={outcome} onChange={set(setOutcome)}>{Object.entries(OUTCOMES).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </form>
      <p role="status" className="muted">Showing {Math.min(shown, found.length)} of {found.length} matching questions ({index.questions.length} in all).</p>
      {found.length === 0 && <ErrorText title="No matches">No question matches these filters. Try fewer words or choose Any.</ErrorText>}
      <ul className="case-list">
        {found.slice(0, shown).map((q) => {
          const right = Object.values(q.answers).filter((a) => a === q.key).length;
          return (
            <li key={q.id}>
              <Link to={`/cases?id=${q.id}`}><strong>Question {q.n}</strong> <span className="tag">{q.step}</span></Link>
              <p>{q.preview}</p>
              <p className="small muted">{right} of {Object.keys(q.answers).length} configurations right{q.fixed.length ? ` · revision fixed it in ${q.fixed.join(', ')}` : ''}{q.broke.length ? ` · revision broke it in ${q.broke.join(', ')}` : ''}</p>
            </li>
          );
        })}
      </ul>
      {shown < found.length && <button type="button" className="btn" onClick={() => setShown(shown + PAGE)}>Show more</button>}
    </>
  );
}

/** Downloads every detail file through the service worker so the whole replay works offline. */
function SaveOffline({ index }) {
  const total = Math.ceil(index.questions.length / index.chunk_size);
  const [state, setState] = useState(null);
  if (!('serviceWorker' in navigator)) return null;
  const save = async () => {
    setState({ done: 0 });
    try {
      for (let i = 0; i < total; i++) {
        await getJson(`/replay/chunk-${String(i).padStart(2, '0')}.json`);
        setState({ done: i + 1 });
      }
    } catch { setState({ error: true }); }
  };
  return (
    <div className="offline-save">
      <p className="small muted">The list and any question you open work offline after this visit.</p>
      <button type="button" className="btn" onClick={save} disabled={state && !state.error && state.done < total}>Save all questions for offline use (about 2.5 MB)</button>
      <span role="status" className="small">{state?.error ? '' : state ? (state.done < total ? ` Saving ${state.done} of ${total} parts…` : ' Saved. Every question now works offline.') : ''}</span>
      {state?.error && <ErrorText title="Not saved">The connection dropped. Try again when you are online.</ErrorText>}
    </div>
  );
}

const Verdict = ({ ok }) => (ok ? <span className="ok">✓ Right</span> : <span className="bad">✗ Wrong</span>);
const Ans = ({ a, keyLetter }) => <><b className="num">{a || 'none'}</b> <Verdict ok={!!a && a === keyLetter} /></>;

/** One stored run, stage by stage, in the order the pipeline ran them. Stages this configuration does not run say so. */
function RunStages({ r, q }) {
  const s = stagesFor(r.v);
  const firstLost = r.revised && !r.first_answer;
  const first = r.revised ? r.first_answer : r.answer;
  const byCheck = (c) => r.flags.filter((f) => f.check === c);
  const check = (c) => {
    const fl = byCheck(c);
    return (
      <li key={c} className={`stage st-${c}${s[c] ? '' : ' st-off'}`}>
        <h4>{CHECK_NAMES[c]}{c === 'attending' && <span className="tag">a language model, not a human</span>}</h4>
        {!s[c] ? <p className="small muted">Not run at {s.level}.</p>
          : fl.length === 0 ? <p className="small muted">No flag raised.</p>
            : <ul>{fl.map((f, i) => <li key={i}>{f.text}</li>)}</ul>}
      </li>
    );
  };
  return (
    <ol className="stages">
      <li className="stage st-agent"><h4>Research agent</h4><p className="small muted">Structured the question. Its output is not kept in the replay files.</p></li>
      <li className="stage st-agent">
        <h4>Diagnosis agent: first answer</h4>
        <p>{firstLost ? <span className="muted">Not stored for this run.</span> : <Ans a={first} keyLetter={q.key} />}</p>
        {r.why && <p className="small"><strong>Its stated reason:</strong> {r.why}</p>}
      </li>
      <li className="stage-group">
        <p className="stage-group-label">Checks, in parallel</p>
        <ol className="stage-par">{check('verifier')}{check('safety')}{check('consistency')}</ol>
      </li>
      {check('attending')}
      <li className={`stage st-loop${s.revision ? '' : ' st-off'}`}>
        <h4>Revision</h4>
        {!s.revision && <p className="small muted">{r.v === 'V1' ? 'No checks, so no revision.' : 'Open loop: checks only add warnings; no revision.'}</p>}
        {s.revision && !r.revised && <p className="small muted">No serious concern, so no revision was asked for.</p>}
        {s.revision && r.revised && (
          <>
            {r.triggers?.length > 0 && <><p className="small"><strong>Why a revision was asked for:</strong></p><ul>{r.triggers.map((t, i) => <li key={i}>{t}</li>)}</ul></>}
            <p>{r.outcome ? <>{r.first_answer || 'none'} → {r.answer || 'none'}: {OUTCOME_TEXT[r.outcome]}.</> : 'Revised (first answer not stored).'}</p>
            {s.recheck && <p className="small muted">The level's {[s.verifier && 'grounding verifier', s.safety && 'safety validator'].filter(Boolean).join(' and ')} then re-checked the revised answer.</p>}
          </>
        )}
      </li>
      <li className="stage st-rules">
        <h4>Fixed rules</h4>
        {r.rules.length ? <ul>{r.rules.map((t) => <li key={t}>{t}</li>)}</ul> : <p className="small muted">No rule fired.</p>}
      </li>
      <li className="stage st-final"><h4>Final stored answer</h4><p><Ans a={r.answer} keyLetter={q.key} /> <span className="small muted">Key: {q.key}</span></p></li>
    </ol>
  );
}
const OUTCOME_TEXT = { fixed: 'the revision fixed the answer', broke: 'the revision broke the answer', same: 'the revision kept the same answer', changed: 'the revision changed one wrong answer to another' };

function CaseDetail({ index, id }) {
  const row = index.questions.find((q) => q.id === id);
  const [q, setQ] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!row) return undefined;
    let alive = true;
    setQ(null);
    getJson(`/replay/chunk-${String(row.chunk).padStart(2, '0')}.json`)
      .then((c) => alive && (setQ(c.find((x) => x.id === id)), setError(null))).catch(() => alive && setError(true));
    return () => { alive = false; };
  }, [row, id, attempt]);
  useEffect(() => { document.title = row ? `Question ${row.n} · Case explorer · GovBench-Clinical` : 'Question not found · GovBench-Clinical'; }, [row]);
  const back = <p><Link to="/cases">← All questions</Link></p>;
  if (!row) return <>{back}<ErrorText title="Question not found">There is no question with the id "{id.slice(0, 60)}". Pick one from the list.</ErrorText></>;
  if (error) return <>{back}<LoadError what="this question" retry={() => setAttempt((a) => a + 1)} /></>;
  if (!q) return <>{back}<Skeleton label={`Loading question ${row.n}…`} rows={3} /></>;
  return (
    <article className="case" aria-labelledby="case-h">
      {back}
      <h2 id="case-h">Question {q.source_index} <span className="tag">{q.step}</span></h2>
      <div className="panel case-panel"><p className="case-q">{q.question}</p>
      <ul className="options" aria-label="Options">
        {Object.entries(q.options).map(([k, v]) => (
          <li key={k} className={k === q.key ? 'key' : ''}><strong>{k}.</strong> {v}{k === q.key && <strong className="ok"> ✓ answer key</strong>}</li>
        ))}
      </ul></div>
      <p className="baseline-call">Baseline ({LEVEL.V1}, no checks) answered <Ans a={q.runs.find((r) => r.v === 'V1')?.answer} keyLetter={q.key} /></p>
      <h3>What each configuration answered</h3>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Answers by configuration (scrolls sideways on small screens)">
        <table>
          <thead><tr><th>Configuration</th><th>Answer</th><th>Result</th><th>Revision</th><th className="n">Tokens</th></tr></thead>
          <tbody>
            {q.runs.map((r) => (
              <tr key={r.v} data-run={r.v}>
                <td>{LEVEL[r.v]} · {r.v}<br /><span className="small muted">{CHECKS[r.v]}</span></td>
                <td className="num">{r.answer || 'none'}</td>
                <td><Verdict ok={r.correct} /></td>
                <td>{r.v.endsWith('-CL') ? (r.revised ? (r.outcome ? `${r.first_answer || 'none'} → ${r.answer || 'none'}: ${OUTCOME_TEXT[r.outcome]}` : 'Revised (first answer not stored)') : 'No revision asked for') : 'Open loop: no revision'}</td>
                <td className="n">{r.tokens?.toLocaleString('en-US') ?? 'n/a'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Stage by stage</h3>
      <p className="small muted">Open a configuration to see each stage it ran. Stages it does not run are marked.</p>
      {q.runs.map((r) => (
        <details key={r.v} className="run">
          <summary><span className="lv">{LEVEL[r.v]}</span> {r.v}: {r.flags.length} flag{r.flags.length === 1 ? '' : 's'}{r.rules.length ? `, ${r.rules.length} rule alert${r.rules.length === 1 ? '' : 's'}` : ''} <Verdict ok={r.correct} /></summary>
          <RunStages r={r} q={q} />
        </details>
      ))}
      <p className="source">Source: <a href={fileUrl('results/medqa_paired.db')}>results/medqa_paired.db</a> (latest run per question and configuration), built by <a href={fileUrl('scripts/build_replay.py')}>scripts/build_replay.py</a>. Long texts are shortened. Question text: MedQA-USMLE (Jin et al., 2021), <Link to="/datasets">MIT / CC BY 4.0</Link>.</p>
    </article>
  );
}
