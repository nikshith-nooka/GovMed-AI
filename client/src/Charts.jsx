// Benchmark charts. Every value comes from results/*.json through data.js; nothing is typed in here
// (src/__tests__/numbers.test.jsx checks this file too). Rows keep the configuration order G0..G4, never sorted by
// value, so no chart suggests that more governance means more accuracy. Each chart is a list of focusable rows with a
// full sentence as its name, and the same numbers are in the tables on /results.
import { useState } from 'react';
import { accuracyRows, CHECKS, metrics, pct, pval, report } from './data.js';
import { LEVEL } from './levels.js';

const levelOf = (id) => LEVEL[id] || null;
const at = (x, lo, hi) => `${(((x - lo) / (hi - lo)) * 100).toFixed(2)}%`;
const ticks = (lo, hi, step) => Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
const TENTH = 1 / 10; // axis steps, not results
const TWENTIETH = 1 / 20;
const ceilTo = (x, step) => Math.ceil(x / step - 1e-9) * step;

function Axis({ lo, hi, step, sign = false }) {
  return (
    <div className="ch-axis" aria-hidden="true">
      {ticks(lo, hi, step).map((t) => (
        <span key={t} style={{ '--x': at(t, lo, hi) }}>{sign && t > 0 ? '+' : ''}{pct(t).replace('.0%', '%')}</span>
      ))}
    </div>
  );
}

function Grid({ lo, hi, step }) {
  return <div className="ch-grid" aria-hidden="true">{ticks(lo, hi, step).map((t) => <i key={t} style={{ '--x': at(t, lo, hi) }} />)}</div>;
}

/** Accuracy with 95% Wilson intervals for every configuration, with the random and majority baselines as lines. */
export function AccuracyChart({ compact = false }) {
  const rows = accuracyRows.filter((r) => r.source === 'LLM pipeline');
  const hi = ceilTo(Math.max(...rows.map((r) => r.ci[1])), TENTH);
  const [active, setActive] = useState(null);
  const random = metrics.baselines.uniform_random.accuracy;
  const majority = metrics.baselines.majority_class.accuracy;
  return (
    <figure className={`chart${compact ? ' chart-compact' : ''}`}>
      <figcaption>
        <strong>Accuracy on {metrics.dataset.n} MedQA questions, with 95% intervals</strong>
        <span className="small muted">Dot: measured accuracy. Bar: 95% Wilson interval.</span>
        <span className="ch-legend small"><i className="lg-maj" aria-hidden="true" />Always answer "{metrics.baselines.majority_class.answer}": <span className="num">{pct(majority)}</span> <i className="lg-rand" aria-hidden="true" />Random guess: <span className="num">{pct(random)}</span></span>
      </figcaption>
      <div className="ch-body">
        <Grid lo={0} hi={hi} step={TENTH} />
        <div className="ch-ref ch-rand" style={{ '--x': at(random, 0, hi) }} aria-hidden="true" />
        <div className="ch-ref ch-maj" style={{ '--x': at(majority, 0, hi) }} aria-hidden="true" />
        <ul className="ch-rows">
          {rows.map((r) => (
            <li key={r.id} className={`ch-row${active === r.id ? ' on' : ''}${r.id === 'V1' ? ' ch-base' : ''}`} tabIndex={0} data-chart-row={r.id}
              aria-label={`${levelOf(r.id)}, ${r.id}, ${CHECKS[r.id]}: ${pct(r.accuracy)} correct (${r.correct} of ${r.n}), 95% interval ${pct(r.ci[0])} to ${pct(r.ci[1])}`}
              onMouseEnter={() => setActive(r.id)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(r.id)} onBlur={() => setActive(null)}>
              <span className="ch-label"><b>{levelOf(r.id)}</b> {r.id}<span className="ch-sub">{CHECKS[r.id]}</span></span>
              <span className="ch-track">
                <span className="ch-ci" style={{ '--a': at(r.ci[0], 0, hi), '--b': at(r.ci[1], 0, hi) }} />
                <span className="ch-dot" style={{ '--x': at(r.accuracy, 0, hi) }} />
              </span>
              <span className="ch-val num">{pct(r.accuracy)}</span>
              <span className="ch-tip" aria-hidden="true">{r.correct} of {r.n} right · interval {pct(r.ci[0])} – {pct(r.ci[1])}</span>
            </li>
          ))}
        </ul>
        <Axis lo={0} hi={hi} step={TENTH} />
      </div>
      <p className="ch-note small">Differences from no checks are not significant after Holm correction over {report.multiple_comparisons.family_size} paired tests. Overlapping intervals are expected.</p>
    </figure>
  );
}

/** Each configuration minus no checks (V1), with the paired 95% interval and the Holm-adjusted p value. */
export function DiffChart() {
  const tests = report.accuracy_tests;
  const span = ceilTo(Math.max(...tests.flatMap((t) => [Math.abs(t.accuracy_diff_ci95_low), Math.abs(t.accuracy_diff_ci95_high)])), TWENTIETH);
  const [active, setActive] = useState(null);
  return (
    <figure className="chart">
      <figcaption>
        <strong>Difference from no checks (V1), paired, with 95% intervals</strong>
        <span className="small muted">Left of the centre line: fewer right answers than no checks. An interval that crosses the line is consistent with no difference.</span>
      </figcaption>
      <div className="ch-body">
        <Grid lo={-span} hi={span} step={TWENTIETH} />
        <div className="ch-ref ch-zero" style={{ '--x': at(0, -span, span) }} aria-hidden="true" />
        <ul className="ch-rows">
          {tests.map((t) => {
            const id = t.comparison.split(' - ')[0];
            return (
              <li key={t.comparison} className={`ch-row${active === id ? ' on' : ''}`} tabIndex={0} data-chart-row={t.comparison}
                aria-label={`${levelOf(id)}, ${id} minus V1: ${pct(t.accuracy_diff)}, 95% interval ${pct(t.accuracy_diff_ci95_low)} to ${pct(t.accuracy_diff_ci95_high)}, Holm-adjusted p ${pval(t.mcnemar_exact_p_holm)}`}
                onMouseEnter={() => setActive(id)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(id)} onBlur={() => setActive(null)}>
                <span className="ch-label"><b>{levelOf(id)}</b> {id}<span className="ch-sub">{CHECKS[id]}</span></span>
                <span className="ch-track">
                  <span className="ch-ci" style={{ '--a': at(t.accuracy_diff_ci95_low, -span, span), '--b': at(t.accuracy_diff_ci95_high, -span, span) }} />
                  <span className="ch-dot" style={{ '--x': at(t.accuracy_diff, -span, span) }} />
                </span>
                <span className="ch-val num">{t.accuracy_diff > 0 ? '+' : ''}{pct(t.accuracy_diff)}</span>
                <span className="ch-tip" aria-hidden="true">McNemar p {pval(t.mcnemar_exact_p)} · Holm p {pval(t.mcnemar_exact_p_holm)}</span>
              </li>
            );
          })}
        </ul>
        <Axis lo={-span} hi={span} step={TWENTIETH} sign />
      </div>
      <p className="ch-note small">Holm-adjusted p values are all above {report.multiple_comparisons.alpha}: nothing here is significant.</p>
    </figure>
  );
}

/** Closed-loop revisions: answers each revision fixed against answers it broke. */
export function RevisionChart() {
  const rows = report.revision_by_variant;
  const max = Math.max(...rows.flatMap((r) => [r.within_run_fixed, r.within_run_broken]));
  const [active, setActive] = useState(null);
  return (
    <figure className="chart">
      <figcaption>
        <strong>What the closed-loop revisions did</strong>
        <span className="small muted">Answers a revision turned from wrong to right (fixed) and from right to wrong (broke), per configuration.</span>
      </figcaption>
      <ul className="ch-rows ch-rev">
        {rows.map((r) => (
          <li key={r.variant_id} className={`ch-row${active === r.variant_id ? ' on' : ''}`} tabIndex={0} data-chart-row={r.variant_id}
            aria-label={`${levelOf(r.variant_id)}, ${r.variant_id}: fixed ${r.within_run_fixed}, broke ${r.within_run_broken}, sign test p ${pval(r.sign_test_p)}`}
            onMouseEnter={() => setActive(r.variant_id)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(r.variant_id)} onBlur={() => setActive(null)}>
            <span className="ch-label"><b>{levelOf(r.variant_id)}</b> {r.variant_id}<span className="ch-sub">{CHECKS[r.variant_id]}</span></span>
            <span className="rev-bars">
              <span className="rev-broke"><span style={{ '--w': at(r.within_run_broken, 0, max) }} /><em className="num">{r.within_run_broken} broke</em></span>
              <span className="rev-fixed"><span style={{ '--w': at(r.within_run_fixed, 0, max) }} /><em className="num">{r.within_run_fixed} fixed</em></span>
            </span>
            <span className="ch-tip" aria-hidden="true">{pct(r.revision_rate)} of runs revised · sign test p {pval(r.sign_test_p)}</span>
          </li>
        ))}
      </ul>
      <p className="ch-note small">Raw sign-test p values; after Holm correction across the study none of these differences is significant.</p>
    </figure>
  );
}

/** Small read-only version for the home page card: dots only, same order, same data. */
export function MiniAccuracy() {
  const rows = accuracyRows.filter((r) => r.source === 'LLM pipeline');
  const hi = ceilTo(Math.max(...rows.map((r) => r.ci[1])), TENTH);
  return (
    <div className="mini-chart" aria-hidden="true">
      {rows.map((r) => (
        <span key={r.id} className="mini-col">
          <span className="mini-track"><span className="ch-ci" style={{ '--a': at(r.ci[0], 0, hi), '--b': at(r.ci[1], 0, hi) }} /><span className="ch-dot" style={{ '--x': at(r.accuracy, 0, hi) }} /></span>
          <b>{levelOf(r.id)}</b>
        </span>
      ))}
    </div>
  );
}
