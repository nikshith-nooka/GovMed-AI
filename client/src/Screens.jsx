// The site's screens. No number is typed in here: every one is read from results/*.json through src/data.js
// (src/__tests__/numbers.test.jsx fails if a decimal or a percentage appears in this file's text).
import { useState } from 'react';
import { ErrorText, Link } from './App.jsx';
import { ask, REPORT_URL } from './help.js';
import { BrainArt, CapsuleArt, DocsArt, HeroAnatomy, MicroscopeArt, ShieldArt } from './Art.jsx';
import { AccuracyChart, DiffChart, MiniAccuracy, RevisionChart } from './Charts.jsx';
import EXAMPLES from './learn_examples.json';
import { LEVELS } from './levels.js';
import { Pipeline } from './Pipeline.jsx';
import { RULES } from './rules.js';
import {
  accuracyRows, alwaysAlert, aurocRange, baseline, bestSingle, closedEffect, closedTest, CHECKS, fileUrl, int,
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
  <div className="notice" role="note">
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

/** The negative findings, every number from results/*.json. */
function Findings() {
  const closest = bestSingle.find((r) => r.within_run_fixed > r.within_run_broken);
  return (
    <ul className="findings">
      <li>The pipeline beats the trivial majority-class baseline by <N>{num(majorityGap * 100, 1)}</N> percentage points (<N>{pct(baseline.accuracy)}</N> vs <N>{pct(metrics.baselines.majority_class.accuracy)}</N>).</li>
      <li>
        Feeding all checks back as a revision <strong>lowered</strong> accuracy from <N>{pct(closedEffect.accuracy_open)}</N> to <N>{pct(closedEffect.accuracy_closed)}</N>:
        revisions fixed <N>{closedEffect.within_run_fixed}</N> answers and broke <N>{closedEffect.within_run_broken}</N> (exact McNemar p = <N>{pval(closedTest.mcnemar_exact_p)}</N>;
        after Holm correction over all <N>{report.multiple_comparisons.family_size}</N> paired tests p = <N>{pval(closedTest.mcnemar_exact_p_holm)}</N>, so not significant).
      </li>
      <li>No single check helped significantly; the closest was {CHECKS[closest?.variant_id] || 'none'} (sign test p = <N>{pval(closest?.sign_test_p)}</N>).</li>
      <li>No governance signal tells right answers from wrong ones much better than chance: AUROC <N>{num(aurocRange[0])}</N> to <N>{num(aurocRange[1])}</N> (<N>{num(0.5, 1)}</N> is chance).</li>
      <li>The safety validator raised at least one alert on <N>{pct(alwaysAlert[0].fire_rate)}</N> of runs, so an alert says nothing about whether an answer is wrong.</li>
    </ul>
  );
}

const BENTO = [
  ['b-brain', BrainArt, 'Clinical Intelligence', 'Follow one real exam question through the pipeline: the first answer, what each check said and whether the revision helped.', `/cases?id=${EXAMPLES['V5-CL'].fixed.id}`, 'Open a stored case'],
  ['b-shield', ShieldArt, 'Governance Framework', `Five levels, ${LEVELS[0].g} to ${LEVELS[LEVELS.length - 1].g}. See which checks each level runs and when a revision is allowed.`, '/governance', 'See the five levels'],
  ['b-chart', MiniAccuracy, 'Benchmark Explorer', 'Accuracy for every level with 95% intervals, against random and majority baselines.', '/results', 'Explore the benchmarks'],
  ['b-capsule', CapsuleArt, 'Medicine Safety', `Try the ${RULES.length} fixed contraindication rules in your browser. Educational, not a drug database.`, '/medicine-check', 'Check medicines'],
  ['b-docs', DocsArt, 'Case Replay', `All ${metrics.dataset.n} questions with every stored answer, flag and revision. Nothing is run again.`, '/cases', 'Browse the cases'],
  ['b-scope', MicroscopeArt, 'Research Methodology', 'Sampling, scoring, statistics, and how to reproduce every number without calling a model.', '/methodology', 'Read the methodology'],
];

export function Overview() {
  const levels = LEVELS.length;
  const glance = [
    [metrics.dataset.n, 'MedQA-USMLE questions', `sampled with seed ${metrics.dataset.seed} from the ${metrics.dataset.split} split`],
    [levels, 'governance levels', `${LEVELS[0].g} to ${LEVELS[levels - 1].g}, ${metrics.variants.length} stored configurations`],
    [int(metrics.runs), 'stored runs', 'every question at every configuration'],
    [RULES.length, 'fixed safety rules', 'run at every level, never change the answer'],
  ];
  return (
    <>
      <section className="hero" aria-labelledby="hero-h">
        <div className="hero-text">
          <p className="chip"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M2 12h4l2-5 4 10 2-5h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>The GovBench-Clinical study</p>
          <h1 id="hero-h">Inside the science of Clinical AI.</h1>
          <p className="hero-lede">Investigating how governance, verification and clinical safeguards influence multi-agent medical reasoning.</p>
          <p className="btns"><Link to="/results" className="btn btn-primary btn-lg">Explore Research</Link><Link to="/cases" className="btn btn-glass btn-lg">Explore Platform</Link></p>
        </div>
        <div className="hero-art"><HeroAnatomy /></div>
      </section>
      <NoAdvice />

      <section className="glance" aria-labelledby="glance-h" data-reveal>
        <div className="glance-head">
          <h2 id="glance-h">Research at a glance</h2>
          <p className="muted">Counts read from the committed results files. Nothing here is live.</p>
        </div>
        <dl>
          {glance.map(([n, what, note]) => (
            <div key={what}><dt>{what}</dt><dd><span className="num">{n}</span><span className="small muted">{note}</span></dd></div>
          ))}
        </dl>
      </section>

      <section className="bento" aria-labelledby="bento-h">
        <h2 id="bento-h" className="sr-only">Explore the platform</h2>
        {BENTO.map(([cls, Art, title, text, to, cta]) => (
          <article key={cls} className={`bento-card ${cls}`} data-reveal>
            <div className="b-art"><Art /></div>
            <div className="b-text">
              <h3>{title}</h3>
              <p>{text}</p>
              <Link to={to} className="b-link">{cta}</Link>
            </div>
          </article>
        ))}
      </section>

      <section id="pipeline" className="panel" aria-labelledby="pipe-h" data-reveal>
        <div className="section-head">
          <h2 id="pipe-h">How a question moves through the pipeline</h2>
          <p className="muted">Choose a governance level. Stages that level does not run are dimmed. The attending review is simulated by a language model, not a human.</p>
        </div>
        <Pipeline />
      </section>

      <section id="findings" aria-labelledby="find-h" className="findings-wrap">
        <div className="section-head">
          <h2 id="find-h">What we measured</h2>
          <p className="muted">Governance did not make the pipeline more accurate. The negative results stay on the front page.</p>
        </div>
        <div className="split">
          <div className="panel"><AccuracyChart compact /></div>
          <div className="panel prose"><h3>What the numbers say</h3><Findings /></div>
        </div>
        <h3>Main result</h3>
        <AccuracyTable />
        <SourceNote files={['results/metrics.json', 'results/medqa_paired.db', 'scripts/rescore_medqa.py']} />
        <p className="btns"><Link to="/results" className="btn btn-primary">See every table</Link> <Link to="/cases" className="btn">Open the case explorer</Link> <Link to="/governance#learn-h" className="btn">Learn how each check works</Link></p>
      </section>

      <section aria-labelledby="tr-h" className="transparency" data-reveal>
        <div className="section-head">
          <h2 id="tr-h">Transparency, built in</h2>
          <p className="muted">How the study was run, what it cannot show, and where every number comes from.</p>
        </div>
        <ul className="tr-grid">
          <li><h3><Link to="/methodology">Methodology</Link></h3><p>Objectives, setup, scoring, statistics and how to reproduce the results.</p></li>
          <li><h3><Link to="/datasets">Datasets and licences</Link></h3><p>Where the questions come from, their licences, and what is not shown.</p></li>
          <li><h3><Link to="/limitations">Limitations</Link></h3><p>One model, exam questions, no clinician validation, a simulated attending.</p></li>
          <li><h3><Link to="/about">Provenance</Link></h3><p>Every table is tested against the results files in the repository.</p></li>
        </ul>
        <h3>Where each result comes from</h3>
        <SourceLabels />
      </section>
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
      <header className="page-head">
        <h1>Benchmarks</h1>
        <p className="lede">
        Paired study: <N>{metrics.dataset.n}</N> MedQA-USMLE questions × <N>{metrics.variants.length}</N> configurations = <N>{int(metrics.runs)}</N> stored runs,
        one model ({metrics.model.join(', ')}). Every closed-loop run starts from the baseline's own stored first answer, so the comparisons are paired.
        </p>
      </header>
      <NoAdvice />
      <BenchmarkExplorer />
      <Provenance />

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
      <p>Real examples of a revision fixing and breaking an answer are under <Link to="/governance#learn-h">How each check works</Link>; every question is in the <Link to="/cases">Case explorer</Link>.</p>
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

const VIEWS = [['accuracy', 'Accuracy', AccuracyChart], ['difference', 'Difference from no checks', DiffChart], ['revisions', 'Revisions fixed and broken', RevisionChart]];

/** One chart at a time, chosen with a segmented control. The tables below show the same numbers. */
function BenchmarkExplorer() {
  const [view, setView] = useState('accuracy');
  const Chart = VIEWS.find(([k]) => k === view)[2];
  return (
    <section className="panel explorer" aria-labelledby="explorer-h">
      <div className="explorer-head">
        <h2 id="explorer-h">Benchmark explorer</h2>
        <div role="group" aria-label="Chart" className="seg seg-sm">
          {VIEWS.map(([k, label]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>{label}</button>)}
        </div>
      </div>
      <Chart />
      <p className="small muted">Hover or focus a row for details. Every number is also in the tables below.</p>
    </section>
  );
}

function Provenance() {
  return (
    <dl className="prov">
      <div><dt>Dataset</dt><dd>{metrics.dataset.name}, <N>{metrics.dataset.n}</N> of <N>{int(metrics.dataset.split_size)}</N> {metrics.dataset.split} questions</dd></div>
      <div><dt>Model</dt><dd>{metrics.model.join(', ')}</dd></div>
      <div><dt>Stored runs</dt><dd><N>{int(metrics.runs)}</N></dd></div>
      <div><dt>Report generated</dt><dd className="num">{typeof report.generated_at === 'number' ? new Date(report.generated_at * 1000).toISOString().slice(0, 10) : String(report.generated_at).slice(0, 10)}</dd></div>
      <div><dt>Files</dt><dd><Src path="results/metrics.json" />, <Src path="results/rigor_report_medqa_paired.json" /></dd></div>
    </dl>
  );
}

const METHOD_TOC = [['objectives', 'Objectives'], ['setup', 'Setup'], ['configurations', 'Governance configurations'], ['medqa', 'MedQA questions'],
  ['metrics', 'Scoring and metrics'], ['baselines', 'Baselines'], ['statistics', 'Statistics'], ['negative', 'Negative findings'], ['limits', 'Limitations'],
  ['reproduce', 'Reproducibility'], ['provenance', 'Licensing and provenance']];

export function Methodology() {
  return (
    <>
      <header className="page-head">
        <h1>Methodology</h1>
        <p className="lede">Full protocol: <Src path="docs/EXPERIMENT_PROTOCOL.md" />. Metric definitions: <Src path="docs/METRIC_DEFINITIONS.md" />.</p>
      </header>
      <div className="doc">
        <nav className="toc" aria-label="On this page">
          <ol>{METHOD_TOC.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ol>
        </nav>
        <div className="prose">
          <section id="objectives"><h2>Objectives</h2>
            <p>Measure whether governance checks (a grounding verifier, a safety validator, a consistency checker and a simulated attending review) change the accuracy of a multi-agent language-model pipeline, on the same questions, against simple baselines. The study reports what it finds, including negative results.</p>
          </section>
          <section id="setup"><h2>Setup</h2>
            <p>One pretrained model, {metrics.model.join(', ')}, through a hosted API. Nothing is trained here. <N>{metrics.dataset.n}</N> questions × <N>{metrics.variants.length}</N> configurations = <N>{int(metrics.runs)}</N> stored runs. Every closed-loop run starts from the baseline's own stored first answer, so the comparisons are paired.</p>
          </section>
          <section id="configurations"><h2>Governance configurations</h2>
            <p>Every configuration runs a research agent (structures the question) and a diagnosis agent (answers it). Then:</p>
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Table (scrolls sideways on small screens)">
              <table>
                <thead><tr><th>Id</th><th>Checks</th></tr></thead>
                <tbody>{metrics.variants.map((v) => <tr key={v.variant_id}><td className="num">{v.variant_id}</td><td>{v.checks}</td></tr>)}</tbody>
              </table>
            </div>
            <p><strong>Open loop</strong> (V5): checks only add warnings; the answer is the baseline's. <strong>Closed loop</strong> (-CL): a serious concern (a hallucination flag, a HIGH or CRITICAL safety flag, a severe inconsistency or a revision request) sends the answer back for exactly one revision, and the checks run again on it.</p>
            <p>Which stages run at each level, with real examples of each check: <Link to="/governance">Governance framework</Link>.</p>
          </section>
          <section id="medqa"><h2>MedQA questions</h2>
            <p>
              <N>{metrics.dataset.n}</N> questions sampled from the <N>{int(metrics.dataset.split_size)}</N>-question {metrics.dataset.split} split of {metrics.dataset.name},
              with <code>{metrics.dataset.sampler}</code> and seed <N>{metrics.dataset.seed}</N>. The original options and answer key are kept. Agents never see the key.
            </p>
          </section>
          <section id="metrics"><h2>Scoring and metrics</h2>
            <p>{metrics.task}. An empty, unparseable or ambiguous answer counts as wrong. There is no partial credit and no abstention. The report also measures revisions fixed and broken, how well each alert separates right from wrong answers (AUROC), calibration of the model's stated confidence, and cost per question.</p>
          </section>
          <section id="baselines"><h2>Baselines</h2>
            <ul>
              <li><strong>Majority class:</strong> {metrics.baselines.majority_class.what}.</li>
              <li><strong>Random:</strong> {metrics.baselines.uniform_random.what}.</li>
              <li><strong>Stronger baseline:</strong> V1, the same pipeline with no checks. Every other configuration is compared with it on the same questions.</li>
            </ul>
          </section>
          <section id="statistics"><h2>Statistics</h2>
            <p>Exact McNemar tests on paired right/wrong outcomes, sign tests on the answers each revision fixed or broke, Wilson intervals for accuracy, Holm correction across the report's <N>{report.multiple_comparisons.family_size}</N> paired tests, and a power analysis for the paired design.</p>
          </section>
          <section id="negative"><h2>Negative findings</h2>
            <Findings />
          </section>
          <section id="limits"><h2>Limitations</h2>
            <ul>{report.limitations.slice(0, 3).map((l) => <li key={l}>{l}</li>)}</ul>
            <p><Link to="/limitations">Every limitation</Link></p>
          </section>
          <section id="reproduce"><h2>Reproducibility</h2>
            <p>Re-score without calling any model: <code>python3 scripts/rescore_medqa.py</code> (writes <Src path="results/metrics.json" /> and fails if it differs from the report). Full re-analysis: <code>uv run govbench-rigor</code>. Re-running the model needs an API key and costs money; it was not re-run for this site.</p>
          </section>
          <section id="provenance"><h2>Licensing and provenance</h2>
            <p>Question text: MedQA-USMLE (Jin et al., 2021), see <Link to="/datasets">Datasets and licences</Link>. Code: MIT. Where each result comes from:</p>
            <SourceLabels />
          </section>
        </div>
      </div>
    </>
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
              <td>Yes: all results, and the questions, options and answer key in the <Link to="/cases">Case explorer</Link>, credited to Jin et al.</td>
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
      <h2>Illustrations</h2>
      <p>The logo, the anatomy figure and every illustration on this site are original SVG drawn in code for this project (<Src path="client/src/Art.jsx" />). No stock photos, no AI-generated images and no third-party artwork are used.</p>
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
