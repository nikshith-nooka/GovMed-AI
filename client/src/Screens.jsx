// The site's screens. No number is typed in here: every one is read from results/*.json through src/data.js
// (src/__tests__/numbers.test.jsx fails if a decimal or a percentage appears in this file's text).
import { useState } from 'react';
import { ErrorText, Link } from './App.jsx';
import { ask, REPORT_URL } from './help.js';
import { Learn } from './Learn.jsx';
import {
  accuracyRows, alwaysAlert, aurocRange, baseline, bestSingle, closedAll, closedEffect, closedTest, CHECKS, fileUrl, int,
  majorityGap, metrics, num, pct, pval, report, REPO,
} from './data.js';

const Src = ({ path, children }) => <a href={fileUrl(path)}>{children || path}</a>;
const N = ({ children }) => <span className="num">{children}</span>;
const Ci = ({ ci }) => (ci ? <>{pct(ci[0])} – {pct(ci[1])}</> : '—');

function SourceNote({ files }) {
  return (
    <p className="source">Source: {files.map((f, i) => <span key={f}>{i ? ', ' : ''}<Src path={f} /></span>)}</p>
  );
}

const NoAdvice = () => (
  <div className="notice">
    <strong>Research results only.</strong> This site shows how a research pipeline scored on exam questions. It gives no
    medical advice, does not diagnose or treat anyone, and has no feature that answers medical questions.
  </div>
);

export function AccuracyTable() {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Table (scrolls sideways on small screens)">
      <table>
        <caption>Accuracy on <N>{metrics.dataset.n}</N> MedQA-USMLE test questions (4 options, exact option scoring)</caption>
        <thead><tr><th>Configuration</th><th>Kind</th><th className="n">Correct</th><th className="n">Accuracy</th><th className="n">95% interval (Wilson)</th></tr></thead>
        <tbody>
          {accuracyRows.map((r) => (
            <tr key={r.id} className={r.source === 'LLM pipeline' ? '' : 'base'} data-row={r.id}>
              <td>{r.label}</td>
              <td><span className="tag">{r.source}</span></td>
              <td className="n">{r.correct != null ? `${r.correct} / ${r.n}` : r.id === 'majority' ? `${metrics.baselines.majority_class.correct} / ${metrics.dataset.n}` : '—'}</td>
              <td className="n" data-cell="accuracy">{pct(r.accuracy)}</td>
              <td className="n"><Ci ci={r.ci} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Overview() {
  return (
    <>
      <h1>Do safety checks make medical AI more accurate?</h1>
      <p className="lede">
        GovBench-Clinical is a measurement audit of a multi-agent language-model pipeline. It adds governance checks
        (a grounding verifier, a safety validator, a simulated attending review) one at a time and measures what each
        one changes, on the same questions, against simple baselines.
      </p>
      <NoAdvice />

      <div className="grid">
        <div className="card stat"><span className="big num">{pct(baseline.accuracy)}</span>No checks (V1), the ungoverned pipeline</div>
        <div className="card stat"><span className="big num">{pct(closedAll.accuracy)}</span>All checks feeding back a revision (V5-CL)</div>
        <div className="card stat"><span className="big num">{pct(metrics.baselines.majority_class.accuracy)}</span>Majority-class baseline: always answer "{metrics.baselines.majority_class.answer}"</div>
      </div>

      <h2>Main result</h2>
      <AccuracyTable />
      <SourceNote files={['results/metrics.json', 'results/medqa_paired.db', 'scripts/rescore_medqa.py']} />

      <h2>What the numbers say</h2>
      <ul className="prose">
        <li>The pipeline beats the trivial majority-class baseline by <N>{num(majorityGap * 100, 1)}</N> percentage points (<N>{pct(baseline.accuracy)}</N> vs <N>{pct(metrics.baselines.majority_class.accuracy)}</N>).</li>
        <li>
          Feeding all checks back as a revision <strong>lowered</strong> accuracy from <N>{pct(closedEffect.accuracy_open)}</N> to <N>{pct(closedEffect.accuracy_closed)}</N>:
          revisions fixed <N>{closedEffect.within_run_fixed}</N> answers and broke <N>{closedEffect.within_run_broken}</N> (exact McNemar p = <N>{pval(closedTest.mcnemar_exact_p)}</N>;
          after Holm correction over all <N>{report.multiple_comparisons.family_size}</N> paired tests p = <N>{pval(closedTest.mcnemar_exact_p_holm)}</N>, so not significant).
        </li>
        <li>No single check helped significantly; the closest was {CHECKS[bestSingle.find((r) => r.within_run_fixed > r.within_run_broken)?.variant_id] || 'none'} (sign test p = <N>{pval(bestSingle.find((r) => r.within_run_fixed > r.within_run_broken)?.sign_test_p)}</N>).</li>
        <li>No governance signal tells right answers from wrong ones much better than chance: AUROC <N>{num(aurocRange[0])}</N> to <N>{num(aurocRange[1])}</N> (<N>{num(0.5, 1)}</N> is chance).</li>
        <li>The safety validator raised at least one alert on <N>{pct(alwaysAlert[0].fire_rate)}</N> of runs, so an alert says nothing about whether an answer is wrong.</li>
      </ul>
      <p className="btns"><Link to="/results" className="btn btn-primary">See every table</Link> <Link to="/cases" className="btn">Try a case: see one question</Link> <Link to="/methodology#learn-h" className="btn">Learn how each check works</Link></p>

      <h2>Where each result comes from</h2>
      <SourceLabels />
    </>
  );
}

export function SourceLabels() {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Table (scrolls sideways on small screens)">
      <table>
        <thead><tr><th>Part</th><th>Source label</th><th>Notes</th></tr></thead>
        <tbody>
          <tr><td>Research, diagnosis, verifier, safety validator, consistency checker</td><td><span className="tag">LLM (pretrained, not trained here)</span></td><td>{metrics.model.join(', ')} via a hosted API; temperature and seed recorded per run</td></tr>
          <tr><td>Attending review (V3, V5)</td><td><span className="tag">LLM, simulated</span></td><td>A language model playing a reviewing doctor. No human reviewed anything.</td></tr>
          <tr><td>Contraindication rules</td><td><span className="tag">Rules</span></td><td>Fixed rules in <Src path="src/clinical/rules.py" />; they run on every level and do not change the scored answer.</td></tr>
          <tr><td>Scoring</td><td><span className="tag">Rules</span></td><td>The answer counts only if it maps to exactly the key option. Re-scored without any model call by <Src path="scripts/rescore_medqa.py" />.</td></tr>
          <tr><td>Baselines</td><td><span className="tag">Trivial rule / arithmetic</span></td><td>Majority class (most common key letter) and uniform random guessing.</td></tr>
          <tr><td>Trained models</td><td><span className="tag">None</span></td><td>This project trains no model.</td></tr>
        </tbody>
      </table>
    </div>
  );
}

export function Results() {
  const r = report;
  return (
    <>
      <h1>Results</h1>
      <p className="lede">
        Paired study: <N>{metrics.dataset.n}</N> MedQA-USMLE questions × <N>{metrics.variants.length}</N> configurations = <N>{int(metrics.runs)}</N> stored runs,
        one model ({metrics.model.join(', ')}). Every closed-loop run starts from the baseline's own stored first answer, so the comparisons are paired.
      </p>
      <NoAdvice />

      <h2>1. Accuracy against baselines</h2>
      <AccuracyTable />
      <SourceNote files={['results/metrics.json']} />

      <h2>2. Each configuration against no checks (V1)</h2>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Table (scrolls sideways on small screens)">
        <table>
          <thead><tr><th>Comparison</th><th className="n">Difference</th><th className="n">95% interval</th><th className="n">Only V1 right</th><th className="n">Only variant right</th><th className="n">McNemar p</th><th className="n">Holm p</th></tr></thead>
          <tbody>
            {r.accuracy_tests.map((t) => (
              <tr key={t.comparison} data-row={t.comparison}>
                <td>{t.comparison}</td>
                <td className="n">{pct(t.accuracy_diff)}</td>
                <td className="n">{pct(t.accuracy_diff_ci95_low)} – {pct(t.accuracy_diff_ci95_high)}</td>
                <td className="n">{t.only_v1_correct}</td>
                <td className="n">{t.only_variant_correct}</td>
                <td className="n">{pval(t.mcnemar_exact_p)}</td>
                <td className="n">{pval(t.mcnemar_exact_p_holm)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">Exact McNemar test on right/wrong per question. Holm correction over the <N>{r.multiple_comparisons.family_size}</N> paired tests in the report.</p>
      <SourceNote files={['results/rigor_report_medqa_paired.json']} />

      <h2>3. What the closed-loop revisions did</h2>
      <p>Real examples of a revision fixing and breaking an answer are under <Link to="/methodology#learn-h">How each check works</Link>; every question is in <Link to="/cases">Try a case</Link>.</p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Table (scrolls sideways on small screens)">
        <table>
          <thead><tr><th>Configuration</th><th className="n">Runs revised</th><th className="n">Fixed</th><th className="n">Broke</th><th className="n">Sign test p</th></tr></thead>
          <tbody>
            {r.revision_by_variant.map((v) => (
              <tr key={v.variant_id}><td>{v.variant_id} · {CHECKS[v.variant_id]}</td><td className="n">{pct(v.revision_rate)}</td>
                <td className="n">{v.within_run_fixed}</td><td className="n">{v.within_run_broken}</td><td className="n">{pval(v.sign_test_p)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <SourceNote files={['results/rigor_report_medqa_paired.json']} />

      <h2>4. Do the checks' alerts point at wrong answers?</h2>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Table (scrolls sideways on small screens)">
        <table>
          <thead><tr><th>Signal</th><th>Configuration</th><th className="n">Fires on</th><th className="n">Sensitivity</th><th className="n">False-positive rate</th><th className="n">AUROC</th></tr></thead>
          <tbody>
            {r.alert_discrimination.map((a) => (
              <tr key={`${a.signal}-${a.variant_id}`}><td>{a.signal.replaceAll('_', ' ')}</td><td>{a.variant_id}</td>
                <td className="n">{pct(a.fire_rate)}</td><td className="n">{num(a.sensitivity)}</td><td className="n">{num(a.false_positive_rate)}</td><td className="n">{num(a.auroc)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">Target: the answer is wrong. AUROC <N>{num(0.5, 1)}</N> is chance.</p>
      <SourceNote files={['results/rigor_report_medqa_paired.json']} />

      <h2>5. Is the model's stated confidence reliable?</h2>
      <p>Expected calibration error <N>{num(r.calibration.ece)}</N>, Brier score <N>{num(r.calibration.brier)}</N>, on <N>{r.calibration.n}</N> runs that stated a probability.</p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Table (scrolls sideways on small screens)">
        <table>
          <thead><tr><th>Stated probability</th><th className="n">Runs</th><th className="n">Mean stated</th><th className="n">Actually right</th></tr></thead>
          <tbody>
            {r.calibration.bins.map((b) => (
              <tr key={b.bin}><td className="num">{b.bin}</td><td className="n">{b.n}</td><td className="n">{pct(b.mean_confidence)}</td><td className="n">{pct(b.observed_accuracy)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <SourceNote files={['results/rigor_report_medqa_paired.json']} />

      <h2>6. What the checks cost</h2>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Table (scrolls sideways on small screens)">
        <table>
          <thead><tr><th>Configuration</th><th className="n">Model calls</th><th className="n">Tokens</th><th className="n">Latency median (s)</th><th className="n">Latency p95 (s)</th></tr></thead>
          <tbody>
            {r.variants.map((v) => (
              <tr key={v.variant_id}><td>{v.variant_id} · {CHECKS[v.variant_id]}</td><td className="n">{num(v.model_calls_mean, 2)}</td><td className="n">{int(v.tokens_mean)}</td>
                <td className="n">{num(v.e2e_latency_p50_s, 1)}</td><td className="n">{num(v.e2e_latency_p95_s, 1)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">Means per question. Latency is the sum of every model call in a run (parallel checks counted one after another), measured while other runs shared the same API endpoint.</p>
      <SourceNote files={['results/rigor_report_medqa_paired.json']} />

      <h2>7. Is the study large enough?</h2>
      <p className="prose">
        With <N>{r.power_analysis.pooled.n_pairs}</N> paired questions, the smallest accuracy difference this design detects (alpha <N>{r.power_analysis.alpha}</N>, power <N>{r.power_analysis.target_power}</N>)
        is <N>{pct(r.power_analysis.pooled.min_detectable_accuracy_diff)}</N>. A <N>{pct(r.power_analysis.target_accuracy_diff)}</N> difference would need about <N>{r.power_analysis.pooled.required_n_for_5pt_diff}</N> pairs.
      </p>
      <SourceNote files={['results/rigor_report_medqa_paired.json']} />
    </>
  );
}

export function Methodology() {
  return (
    <div className="prose">
      <h1>Methodology</h1>
      <p className="lede">Full protocol: <Src path="docs/EXPERIMENT_PROTOCOL.md" />. Metric definitions: <Src path="docs/METRIC_DEFINITIONS.md" />.</p>
      <h2>Configurations</h2>
      <p>Every configuration runs a research agent (structures the question) and a diagnosis agent (answers it). Then:</p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Table (scrolls sideways on small screens)">
        <table>
          <thead><tr><th>Id</th><th>Checks</th></tr></thead>
          <tbody>{metrics.variants.map((v) => <tr key={v.variant_id}><td className="num">{v.variant_id}</td><td>{v.checks}</td></tr>)}</tbody>
        </table>
      </div>
      <p><strong>Open loop</strong> (V5): checks only add warnings; the answer is the baseline's. <strong>Closed loop</strong> (-CL): a serious concern (a hallucination flag, a HIGH or CRITICAL safety flag, a severe inconsistency or a revision request) sends the answer back for exactly one revision, and the checks run again on it.</p>
      <Learn />
      <h2>Questions</h2>
      <p>
        <N>{metrics.dataset.n}</N> questions sampled from the <N>{int(metrics.dataset.split_size)}</N>-question {metrics.dataset.split} split of {metrics.dataset.name},
        with <code>{metrics.dataset.sampler}</code> and seed <N>{metrics.dataset.seed}</N>. The original options and answer key are kept. Agents never see the key.
      </p>
      <h2>Scoring</h2>
      <p>{metrics.task}. An empty, unparseable or ambiguous answer counts as wrong. There is no partial credit and no abstention.</p>
      <h2>Baselines</h2>
      <ul>
        <li><strong>Majority class:</strong> {metrics.baselines.majority_class.what}.</li>
        <li><strong>Random:</strong> {metrics.baselines.uniform_random.what}.</li>
        <li><strong>Stronger baseline:</strong> V1, the same pipeline with no checks. Every other configuration is compared with it on the same questions.</li>
      </ul>
      <h2>Statistics</h2>
      <p>Exact McNemar tests on paired right/wrong outcomes, sign tests on the answers each revision fixed or broke, Wilson intervals for accuracy, Holm correction across the report's paired tests, and a power analysis for the paired design.</p>
      <h2>Reproduce</h2>
      <p>Re-score without calling any model: <code>python3 scripts/rescore_medqa.py</code> (writes <Src path="results/metrics.json" /> and fails if it differs from the report). Full re-analysis: <code>uv run govbench-rigor</code>. Re-running the model needs an API key and costs money; it was not re-run for this site.</p>
      <h2>Where each result comes from</h2>
      <SourceLabels />
    </div>
  );
}

export function Datasets() {
  return (
    <div className="prose">
      <h1>Datasets and licences</h1>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Table (scrolls sideways on small screens)">
        <table>
          <thead><tr><th>Dataset</th><th>Used for</th><th>Licence</th><th>Shown here</th></tr></thead>
          <tbody>
            <tr>
              <td>MedQA-USMLE, 4 options (Jin et al., 2021). Original: <a href="https://github.com/jind11/MedQA">jind11/MedQA</a>. Copy used: <a href="https://huggingface.co/datasets/GBaker/MedQA-USMLE-4-options">GBaker/MedQA-USMLE-4-options</a></td>
              <td><N>{metrics.dataset.n}</N> test questions, seed <N>{metrics.dataset.seed}</N>: <Src path="benchmarks/medqa_300.json" /></td>
              <td>Original repository: MIT (its LICENSE file, checked 21 Dec 2026; the README asks users of the data to cite the paper, which this page does). Hugging Face copy: tagged CC BY 4.0 by its uploader (checked the same day). Both allow sharing with attribution.</td>
              <td>Yes: all results, and the questions, options and answer key on <Link to="/cases">Try a case</Link>, credited to Jin et al.</td>
            </tr>
            <tr>
              <td>Mixed 150-case set (MedQA, <a href="https://github.com/pubmedqa/pubmedqa">PubMedQA</a>, MedDialog): <Src path="benchmarks/curated_sample.json" /></td>
              <td>An earlier open-loop study</td>
              <td>MedQA and PubMedQA: MIT. MedDialog: <strong>not verified</strong>.</td>
              <td>No. Most of its answer labels are templated titles rather than diagnoses, one source's licence is unverified, and the origin of its reference texts is not documented.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>File checksum of the question set (SHA-256): <code className="num">{metrics.dataset.sha256}</code>.</p>
      <p>No patient data is used. The exam questions describe fictional patients. Synthetic cases exist only in the repository's tests and are not shown on this site.</p>
    </div>
  );
}

export function Limitations() {
  const cv = report.clinician_validation;
  return (
    <div className="prose">
      <h1>Limitations</h1>
      <ul>
        {report.limitations.map((l) => <li key={l}>{l}</li>)}
        <li>No clinician has rated the outputs: <N>{cv.n_reviews}</N> clinician reviews collected.</li>
        <li>{report.jru_measurement.status.replace(/^not measured/, 'An independent judge score is not reported')}.</li>
        <li>The majority-class baseline is computed on the same <N>{metrics.dataset.n}</N> questions it is compared on, which slightly flatters it.</li>
        <li>Exam questions are not patients. Accuracy on them says nothing about safety in clinical use.</li>
        <li>The model was not re-run for this site; the numbers come from the stored runs.</li>
      </ul>
      <p>Read the full list and what comes next in the repository: <Src path="README.md" />, <Src path="RESEARCH_ROADMAP.md" />.</p>
    </div>
  );
}

export function About() {
  return (
    <div className="prose">
      <h1>About this site</h1>
      <p>This is a read-only viewer for the GovBench-Clinical research results. It was built so that every number can be traced to a file in the <a href={REPO}>repository</a>.</p>
      <h2>Not medical advice</h2>
      <p>The pipeline was tested on exam questions. It is research software, not a medical device. This site does not run any model and does not answer medical questions.</p>
      <HelpBox />
      <h2>Where the numbers come from</h2>
      <ul>
        <li><Src path="results/metrics.json" />: accuracy and baselines, re-scored from the stored runs by <Src path="scripts/rescore_medqa.py" />.</li>
        <li><Src path="results/rigor_report_medqa_paired.json" />: paired tests, revisions, alerts, calibration, cost and power.</li>
        <li>A test in the repository fails if a table on this site differs from those files.</li>
      </ul>
      <h2>Synthetic data</h2>
      <p>None of the results shown here are synthetic. Some columns in the older 150-case database were filled in by a script rather than measured; the analysis excludes them and this site does not show them.</p>
      <h2>Model card</h2>
      <p><Src path="docs/MODEL_CARD.md" /></p>
      <h2>Authors</h2>
      <p>Areddy Divya Reddy, Namburi Rishika, Nooka Nikshith (maintainer) and Peddireddy Venkata Sujitha Sree, Department of Artificial Intelligence and Machine Learning, Malla Reddy University, Hyderabad.</p>
    </div>
  );
}

/** Questions about this site only: keyword search over written answers (src/help.js), in the browser, offline. */
function HelpBox() {
  const [q, setQ] = useState('');
  const [reply, setReply] = useState(null);
  const submit = (e) => {
    e.preventDefault();
    setReply(q.trim() ? { q: q.trim(), hit: ask(q) } : { empty: true });
  };
  return (
    <section aria-labelledby="help-h" className="card help">
      <h2 id="help-h">Questions about this site</h2>
      <p className="muted">Answers come from this site's own help text. They are about the site and the study only, never medical advice. Nothing you type leaves your browser.</p>
      <form onSubmit={submit} className="help-form">
        <label htmlFor="help-q">Your question about this site</label>
        <div className="help-row">
          <input id="help-q" type="text" value={q} maxLength={300} autoComplete="off" onChange={(e) => setQ(e.target.value)} placeholder="e.g. Which model was used?" />
          <button type="submit" className="btn btn-primary">Ask</button>
        </div>
      </form>
      <div aria-live="polite">
        {reply?.empty && <ErrorText title="No question">Type a question about this site first.</ErrorText>}
        {reply?.hit && <p className="answer"><strong>Answer:</strong> {reply.hit.a}</p>}
        {reply && !reply.empty && !reply.hit && <ErrorText title="No answer">This box only knows about this site and the study, and found nothing for that question. It cannot answer medical questions.</ErrorText>}
      </div>
      <p><a href={REPORT_URL}>Report a problem</a> (opens a GitHub issue)</p>
    </section>
  );
}
