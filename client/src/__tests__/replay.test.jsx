// The replay files (public/replay/, written by scripts/build_replay.py) must give exactly the published numbers.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { readFileSync, readdirSync } from 'node:fs';
import { Cases, filterQuestions, resetJsonCache } from '../Cases.jsx';
import { Learn } from '../Learn.jsx';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const metrics = read('../results/metrics.json');
const report = read('../results/rigor_report_medqa_paired.json');
const index = read('public/replay/index.json');
const chunkFiles = readdirSync('public/replay').filter((f) => f.startsWith('chunk-')).sort();
const questions = chunkFiles.flatMap((f) => read(`public/replay/${f}`));
const examples = read('src/learn_examples.json');

afterEach(() => { cleanup(); resetJsonCache(); vi.unstubAllGlobals(); window.history.replaceState(null, '', '/'); });

describe('replay files = published results', () => {
  it('accuracy recomputed from the replay files equals results/metrics.json for every configuration', () => {
    expect(questions).toHaveLength(metrics.dataset.n);
    for (const v of metrics.variants) {
      const runs = questions.map((q) => q.runs.find((r) => r.v === v.variant_id));
      const correct = runs.filter((r, i) => r.answer && r.answer === questions[i].key).length;
      expect(correct, v.variant_id).toBe(v.correct);
      expect(runs.filter((r) => r.correct).length).toBe(v.correct);
      expect(Number((correct / runs.length).toFixed(4))).toBe(v.accuracy);
    }
  });
  it('fixed and broke add up to the report for every closed-loop configuration', () => {
    for (const r of report.revision_by_variant) {
      const runs = questions.map((q) => q.runs.find((x) => x.v === r.variant_id));
      expect(runs.filter((x) => x.outcome === 'fixed').length, r.variant_id).toBe(r.within_run_fixed);
      expect(runs.filter((x) => x.outcome === 'broke').length, r.variant_id).toBe(r.within_run_broken);
      expect(runs.filter((x) => x.outcome).length, r.variant_id).toBe(r.revised_runs_scored);
    }
  });
  it('the index agrees with the detail files, and every question sits in the chunk it names', () => {
    expect(index.questions.map((q) => q.id)).toEqual(questions.map((q) => q.id));
    index.questions.forEach((row) => {
      const q = read(`public/replay/chunk-${String(row.chunk).padStart(2, '0')}.json`).find((x) => x.id === row.id);
      expect(q, row.id).toBeTruthy();
      expect(row.answers).toEqual(Object.fromEntries(q.runs.map((r) => [r.v, r.answer])));
    });
  });
  it('the Learn examples are real runs with the outcome they claim', () => {
    for (const [v, pair] of Object.entries(examples)) {
      for (const [kind, e] of Object.entries(pair)) {
        const r = questions.find((q) => q.id === e.id).runs.find((x) => x.v === v);
        expect(r.outcome, `${v} ${kind}`).toBe(kind);
        expect([r.first_answer, r.answer]).toEqual([e.first, e.final]);
      }
    }
  });
});

describe('search and filters', () => {
  const qs = index.questions;
  it('filters by words, step and outcome', () => {
    expect(filterQuestions(qs, {})).toHaveLength(qs.length);
    expect(filterQuestions(qs, { outcome: 'fixed' }).every((q) => q.fixed.length)).toBe(true);
    expect(filterQuestions(qs, { outcome: 'broke' }).length).toBeGreaterThan(0);
    const step = qs[0].step;
    expect(filterQuestions(qs, { step }).every((q) => q.step === step)).toBe(true);
    expect(filterQuestions(qs, { text: 'MEDQA_TEST_0013' }).map((q) => q.id)).toEqual(['medqa_test_0013']);
    expect(filterQuestions(qs, { text: 'zzzz-no-such-word' })).toEqual([]);
    const split = new Set(filterQuestions(qs, { outcome: 'split' }));
    const sameWrong = filterQuestions(qs, { outcome: 'wrong' }).filter((q) => !split.has(q));
    expect(filterQuestions(qs, { outcome: 'right' }).length + sameWrong.length + split.size).toBe(qs.length);
  });
});

const serve = () => vi.stubGlobal('fetch', vi.fn(async (url) => ({ ok: true, json: async () => read(`public${url}`) })));

describe('/cases screen', () => {
  it('lists questions with the AI label', async () => {
    serve();
    render(<Cases />);
    expect(screen.getByRole('note').textContent).toMatch(/Stored research runs, AI-generated, not medical advice/);
    await screen.findByText(/matching questions/);
    expect(document.querySelectorAll('.case-list li')).toHaveLength(30);
  });
  it('opens one question with its key, answers and flags', async () => {
    serve();
    window.history.replaceState(null, '', '/cases?id=medqa_test_0013');
    render(<Cases />);
    await screen.findByText('What each configuration answered');
    const q = questions.find((x) => x.id === 'medqa_test_0013');
    expect(document.querySelectorAll('tr[data-run]')).toHaveLength(6);
    expect(screen.getByText(/answer key/).closest('li').textContent).toContain(q.options[q.key]);
    expect(document.querySelectorAll('details.run')).toHaveLength(6);
  });
  it('an unknown id and a failed download both explain themselves', async () => {
    serve();
    window.history.replaceState(null, '', '/cases?id=nope');
    render(<Cases />);
    await screen.findByText('Question not found.');
    cleanup();
    resetJsonCache();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    window.history.replaceState(null, '', '/cases');
    render(<Cases />);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Could not load the question list/));
  });
});

describe('Learn', () => {
  it('shows a fixed and a broken example for each check, with the report counts', () => {
    render(<Learn />);
    for (const r of report.revision_by_variant) {
      expect(document.body.textContent).toContain(`fixed ${r.within_run_fixed}, broke ${r.within_run_broken}`);
    }
    expect(screen.getAllByText('Fixed an answer:')).toHaveLength(4);
    expect(screen.getAllByText('Broke an answer:')).toHaveLength(4);
  });
});
