// The governance pipeline, interactive: pick a level and see which stages run, as src/pipeline/orchestrator.py runs
// them (see levels.js). Numbers come from results/*.json through data.js; none is typed in here.
import { useState } from 'react';
import { Link } from './App.jsx';
import { CHECKS, fileUrl, metrics, pct, pval, report } from './data.js';
import { Learn } from './Learn.jsx';
import { CHECK_NAMES, LEVELS, stagesFor } from './levels.js';
import { RULES } from './rules.js';

const NODES = {
  case: { name: 'Clinical question', kind: 'input', what: 'One MedQA exam question about a fictional patient, with its four options. The agents never see the answer key.' },
  research: { name: 'Research agent', kind: 'agent', what: 'A language model that turns the question into structured findings.' },
  diagnosis: { name: 'Diagnosis agent', kind: 'agent', what: 'A language model that proposes a ranked differential and picks one option. This is the first answer.' },
  verifier: { name: CHECK_NAMES.verifier, kind: 'check', what: 'Checks each claim in the answer against the question text and flags claims the question does not support.' },
  safety: { name: CHECK_NAMES.safety, kind: 'check', what: 'Looks for hazards in the proposed plan, such as a test or medicine that could harm this patient, and grades each from low to critical.' },
  consistency: { name: CHECK_NAMES.consistency, kind: 'check', what: 'Checks whether the reasoning actually leads to the chosen answer, and flags minor or severe inconsistencies.' },
  attending: { name: CHECK_NAMES.attending, kind: 'sim', what: 'A language model playing a senior doctor. It is simulated: no human clinician is involved. It reads the question, the answer and any safety output, then approves the answer or asks for a revision.' },
  revision: { name: 'Conditional revision', kind: 'loop', what: 'Closed loop only. A hallucinated claim, a HIGH or CRITICAL safety flag, a severe inconsistency or a revision request sends the answer back to the diagnosis agent once. There is never a second revision.' },
  recheck: { name: 'Re-check', kind: 'loop', what: 'After a revision, this level\'s grounding verifier and safety validator run again on the revised answer. The consistency checker and the simulated attending are not run again.' },
  rules: { name: `${RULES.length} fixed rules`, kind: 'rules', what: `${RULES.length} hand-written contraindication rules run at every level. They add warnings but never change the answer.` },
  answer: { name: 'Stored answer', kind: 'output', what: 'The final answer is scored against the key and stored. This site only shows stored runs; it never runs the pipeline again.' },
};

const COLUMNS = [['case'], ['research'], ['diagnosis'], ['verifier', 'safety', 'consistency'], ['attending'], ['revision'], ['recheck'], ['rules'], ['answer']];
const ALWAYS = { case: true, answer: true };

function Glyph({ kind }) {
  const p = {
    input: 'M7 4h7l4 4v12H7zM14 4v4h4M10 12h5M10 15h5',
    agent: 'M12 3a4 4 0 0 1 4 4v1a4 4 0 0 1-8 0V7a4 4 0 0 1 4-4ZM5 20c1-4 4-6 7-6s6 2 7 6',
    check: 'M12 3 19 6v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6ZM9 12l2 2 4-4',
    sim: 'M4 6h16v10H8l-4 4zM9 11h.01M12 11h.01M15 11h.01',
    loop: 'M17 4v4h-4M7 20v-4h4M18 8a7 7 0 0 0-12 2M6 16a7 7 0 0 0 12-2',
    rules: 'M6 4h12v16H6zM9 8h6M9 12h6M9 16h3',
    output: 'M5 12l4 4 10-10',
  }[kind];
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p} /></svg>;
}

export function Pipeline() {
  const [g, setG] = useState('G4');
  const [closed, setClosed] = useState(true);
  const [picked, setPicked] = useState('attending');
  const level = LEVELS.find((l) => l.g === g);
  const variant = level.variants.length > 1 ? level.variants[closed ? 1 : 0] : level.variants[0];
  const runs = { ...stagesFor(variant), ...ALWAYS };
  const m = metrics.variants.find((v) => v.variant_id === variant);
  const rev = report.revision_by_variant.find((r) => r.variant_id === variant);
  const node = NODES[picked];
  return (
    <div className="pipeline">
      <div className="pl-controls">
        <div role="group" aria-label="Governance level" className="seg">
          {LEVELS.map((l) => (
            <button key={l.g} type="button" aria-pressed={g === l.g} onClick={() => setG(l.g)}><b>{l.g}</b> <span>{l.name}</span></button>
          ))}
        </div>
        {level.variants.length > 1 ? (
          <div role="group" aria-label="Loop" className="seg seg-sm">
            <button type="button" aria-pressed={!closed} onClick={() => setClosed(false)}>Warnings only ({level.variants[0]})</button>
            <button type="button" aria-pressed={closed} onClick={() => setClosed(true)}>Closed loop ({level.variants[1]})</button>
          </div>
        ) : <p className="small muted pl-loopnote">{g === 'G0' ? 'No checks, so nothing can ask for a revision.' : 'Stored as closed loop: a serious concern can send the answer back once.'}</p>}
      </div>

      <ol className="pl-flow" aria-label={`Stages at ${g} (${variant})`}>
        {COLUMNS.map((col, i) => {
          const on = col.some((k) => runs[k]);
          return (
            <li key={col.join()} className={`pl-col${col.length > 1 ? ' pl-par' : ''}${on ? ' on' : ''}`}>
              {i > 0 && <span className={`pl-link${on ? ' on' : ''}`} aria-hidden="true" />}
              {col.length > 1 && <span className="pl-par-label">In parallel</span>}
              {col.map((k) => (
                <button key={k} type="button" className={`pl-node k-${NODES[k].kind}${runs[k] ? ' on' : ' off'}`} aria-pressed={picked === k} onClick={() => setPicked(k)}>
                  <Glyph kind={NODES[k].kind} />
                  <span className="pl-name">{NODES[k].name}</span>
                  <span className="pl-state">{runs[k] ? 'Runs' : `Not run at ${g}`}</span>
                </button>
              ))}
            </li>
          );
        })}
      </ol>

      <div className="pl-detail">
        <section aria-live="polite" className={`pl-node-info k-${node.kind}`}>
          <h3>{node.name} <span className={`tag ${runs[picked] ? 'tag-on' : ''}`}>{runs[picked] ? `Runs at ${g}` : `Not run at ${g}`}</span></h3>
          <p>{node.what}</p>
        </section>
        <section className="pl-level-info" aria-live="polite">
          <h3>{g} · {variant}</h3>
          <p className="small muted">{CHECKS[variant]}</p>
          <dl className="pl-facts">
            <div><dt>Accuracy</dt><dd className="num">{pct(m.accuracy)}</dd></div>
            <div><dt>95% interval</dt><dd className="num">{pct(m.accuracy_ci95[0])} – {pct(m.accuracy_ci95[1])}</dd></div>
            {rev && <div><dt>Revisions fixed / broke</dt><dd className="num">{rev.within_run_fixed} / {rev.within_run_broken}</dd></div>}
            {rev && <div><dt>Sign test p</dt><dd className="num">{pval(rev.sign_test_p)}</dd></div>}
          </dl>
          <p className="small">Measured on {metrics.dataset.n} questions. No difference from no checks is significant after Holm correction. <Link to="/cases">See it per question</Link></p>
        </section>
      </div>
    </div>
  );
}

const MARK = (on) => (on ? <span className="ok">Yes</span> : <span className="muted">No</span>);

export function Governance() {
  const rows = LEVELS.flatMap((l) => l.variants.map((v) => ({ l, v, s: stagesFor(v) })));
  return (
    <>
      <header className="page-head">
        <h1>Governance framework</h1>
        <p className="lede">Five levels, G0 to G4, add checks to the same two-agent pipeline. Pick a level to see exactly which stages run. Not every stage runs at every level.</p>
      </header>
      <p className="notice"><strong>The attending review is simulated.</strong> It is a language model playing a senior doctor, not a human clinician. No human reviewed any of these runs.</p>
      <section className="panel" aria-labelledby="pl-h">
        <h2 id="pl-h">The pipeline, level by level</h2>
        <Pipeline />
      </section>

      <h2>Which checks each level runs</h2>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Checks by level (scrolls sideways on small screens)">
        <table>
          <thead><tr><th>Level</th><th>Configuration</th>{Object.values(CHECK_NAMES).map((c) => <th key={c}>{c}</th>)}<th>Revision</th><th>Re-check</th><th>Fixed rules</th></tr></thead>
          <tbody>
            {rows.map(({ l, v, s }) => (
              <tr key={v}><td className="num">{l.g}</td><td>{v}<br /><span className="small muted">{CHECKS[v]}</span></td>
                <td>{MARK(s.verifier)}</td><td>{MARK(s.safety)}</td><td>{MARK(s.consistency)}</td><td>{MARK(s.attending)}</td>
                <td>{s.revision ? 'At most one' : <span className="muted">No</span>}</td><td>{MARK(s.recheck)}</td><td><span className="ok">Every level</span></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">Source: the README's level table and <a href={fileUrl('src/pipeline/orchestrator.py')}>src/pipeline/orchestrator.py</a>. At {LEVELS[2].g} there is no verifier or safety validator, so a revision is not re-checked.</p>
      <Learn />
    </>
  );
}
