// Every number on the site must be the one in the committed results files.
import { describe, expect, it, afterEach } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { Methodology, Overview, Results } from '../Screens.jsx';
import { Governance } from '../Pipeline.jsx';
import { RULES } from '../rules.js';

const load = (name) => JSON.parse(readFileSync(`../results/${name}`, 'utf8'));
const metrics = load('metrics.json');
const report = load('rigor_report_medqa_paired.json');
const pct = (x) => `${(x * 100).toFixed(1)}%`;
const pval = (p) => (p < 0.001 ? '<0.001' : p.toFixed(3));

afterEach(cleanup);

const accuracyCell = (container, id) => container.querySelector(`tr[data-row="${id}"] [data-cell="accuracy"]`).textContent;

describe('numbers come from results/', () => {
  it('accuracy table = results/metrics.json (baselines and every configuration)', () => {
    const { container } = render(<Results />);
    expect(accuracyCell(container, 'random')).toBe(pct(metrics.baselines.uniform_random.accuracy));
    expect(accuracyCell(container, 'majority')).toBe(pct(metrics.baselines.majority_class.accuracy));
    for (const v of metrics.variants) {
      expect(accuracyCell(container, v.variant_id)).toBe(pct(v.accuracy));
      expect(v.matches_report).toBe(true);
      expect(v.accuracy).toBe(report.variants.find((r) => r.variant_id === v.variant_id).accuracy_valid_gold);
    }
  });
  it('paired tests = results/rigor_report_medqa_paired.json', () => {
    const { container } = render(<Results />);
    for (const t of report.accuracy_tests) {
      const cells = [...container.querySelectorAll(`tr[data-row="${t.comparison}"] td`)].map((c) => c.textContent);
      expect(cells).toEqual([t.comparison, pct(t.accuracy_diff), `${pct(t.accuracy_diff_ci95_low)} – ${pct(t.accuracy_diff_ci95_high)}`,
        String(t.only_v1_correct), String(t.only_variant_correct), pval(t.mcnemar_exact_p), pval(t.mcnemar_exact_p_holm)]);
    }
  });
  it('overview headline numbers', () => {
    const { container } = render(<Overview />);
    const text = container.textContent;
    const ce = report.closed_loop_effect[0];
    expect(text).toContain(`fixed ${ce.within_run_fixed} answers and broke ${ce.within_run_broken}`);
    expect(text).toContain(`from ${pct(ce.accuracy_open)} to ${pct(ce.accuracy_closed)}`);
    const au = report.alert_discrimination.map((a) => a.auroc);
    expect(text).toContain(`AUROC ${Math.min(...au).toFixed(3)} to ${Math.max(...au).toFixed(3)}`);
    within(container).getAllByText(pct(metrics.baselines.majority_class.accuracy));
  });
  it('no result is typed into the screens by hand', () => {
    for (const f of ['src/Screens.jsx', 'src/App.jsx', 'src/Charts.jsx', 'src/Pipeline.jsx', 'src/Art.jsx', 'src/MedicineCheck.jsx']) {
      const src = readFileSync(f, 'utf8');
      const text = [...src.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).join('\n');
      // Allowed: the interval level ("95% interval") and a licence version ("CC BY 4.0"); neither is a result.
      const found = (text.match(/\d+\.\d+|\d+\s?%/g) || []).filter((m) => !['95%', '4.0'].includes(m));
      expect(found, f).toEqual([]);
    }
  });
  it('research at a glance = the results files (no live or invented counts)', () => {
    const { container } = render(<Overview />);
    const facts = Object.fromEntries([...container.querySelectorAll('.glance dl > div')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd .num').textContent]));
    expect(facts).toEqual({
      'MedQA-USMLE questions': String(metrics.dataset.n),
      'governance levels': String(new Set(['G0', 'G1', 'G2', 'G3', 'G4']).size),
      'stored runs': metrics.runs.toLocaleString('en-US'),
      'fixed safety rules': String(RULES.length),
    });
    expect(metrics.runs).toBe(metrics.dataset.n * metrics.variants.length);
    expect(RULES).toHaveLength(14);
  });
  it('charts show the results files, in level order, with the baselines and intervals', () => {
    const { container } = render(<Results />);
    const rows = [...container.querySelectorAll('[data-chart-row]')].map((r) => [r.dataset.chartRow, r.querySelector('.ch-val').textContent]);
    expect(rows).toEqual(metrics.variants.map((v) => [v.variant_id, pct(v.accuracy)]));
    const label = container.querySelector('[data-chart-row="V5-CL"]').getAttribute('aria-label');
    const v = metrics.variants.find((x) => x.variant_id === 'V5-CL');
    expect(label).toContain(`${pct(v.accuracy_ci95[0])} to ${pct(v.accuracy_ci95[1])}`);
    expect(container.querySelector('.ch-legend').textContent).toContain(pct(metrics.baselines.majority_class.accuracy));
    expect(container.querySelector('.ch-legend').textContent).toContain(pct(metrics.baselines.uniform_random.accuracy));
    expect(container.textContent).toContain('not significant after Holm correction');
  });
  it('the pipeline runs only the checks each level has (README table), and the attending is simulated', () => {
    const { container, getByRole } = render(<Governance />);
    const runs = (g, loop) => {
      fireEvent.click(getByRole('button', { name: new RegExp(`^${g}`) }));
      if (loop) fireEvent.click(getByRole('button', { name: loop }));
      return [...container.querySelectorAll('.pl-node.on .pl-name')].map((n) => n.textContent);
    };
    const base = ['Clinical question', 'Research agent', 'Diagnosis agent'];
    const end = [`${RULES.length} fixed rules`, 'Stored answer'];
    expect(runs('G0')).toEqual([...base, ...end]);
    expect(runs('G1')).toEqual([...base, 'Grounding verifier', 'Conditional revision', 'Re-check', ...end]);
    expect(runs('G2')).toEqual([...base, 'Simulated attending review', 'Conditional revision', ...end]);
    expect(runs('G3')).toEqual([...base, 'Safety validator', 'Conditional revision', 'Re-check', ...end]);
    expect(runs('G4', /Warnings only/)).toEqual([...base, 'Grounding verifier', 'Safety validator', 'Consistency checker', 'Simulated attending review', ...end]);
    expect(runs('G4', /Closed loop/)).toEqual([...base, 'Grounding verifier', 'Safety validator', 'Consistency checker', 'Simulated attending review', 'Conditional revision', 'Re-check', ...end]);
    expect(container.textContent).toMatch(/not a human clinician/);
  });
  it('methodology shows the negative findings', () => {
    const { container } = render(<Methodology />);
    expect(container.querySelector('#negative').textContent).toContain(`fixed ${report.closed_loop_effect[0].within_run_fixed} answers and broke ${report.closed_loop_effect[0].within_run_broken}`);
  });
  it('no clinical feature: nothing on the site takes a question', () => {
    render(<Overview />);
    render(<Results />);
    expect(document.querySelectorAll('input, textarea, form')).toHaveLength(0);
  });
  it('docs/MODEL_CARD.md accuracy table = results/metrics.json', () => {
    const card = readFileSync('../docs/MODEL_CARD.md', 'utf8');
    const row = (start) => card.split('\n').find((l) => l.startsWith(`| ${start}`))?.split('|')[2].trim();
    expect(row('Random guess')).toBe(pct(metrics.baselines.uniform_random.accuracy));
    expect(row('Majority class')).toBe(pct(metrics.baselines.majority_class.accuracy));
    for (const v of metrics.variants) expect(row(`${v.variant_id} `), v.variant_id).toBe(pct(v.accuracy));
  });
});
