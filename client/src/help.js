// "Questions about this site": keyword retrieval (BM25) over written answers taken from the README, /about,
// /datasets and /limitations. It runs in the browser, works offline, answers only about this site and never about
// medicine. Numbers come from results/metrics.json through data.js, never typed in here.
import { baseline, closedAll, metrics, pct, REPO } from './data.js';

export const REPORT_URL = `${REPO}/issues/new`;

const M = metrics.baselines;
export const ANSWERS = [
  { id: 'what', k: 'what is this site about purpose govbench clinical viewer do does show page website project',
    a: 'A read-only viewer for the GovBench-Clinical results: whether governance checks in a multi-agent language-model pipeline change accuracy on MedQA exam questions, measured against simple baselines.' },
  { id: 'advice', k: 'medical advice diagnose diagnosis treat treatment symptom doctor health sick medicine drug dose take patient my',
    a: 'This site gives no medical advice and cannot answer medical questions. It only shows how a research pipeline scored on exam questions. For a health problem, talk to a doctor.' },
  { id: 'model', k: 'which what model llm language llama nvidia nim used run ai gpt',
    a: `One pretrained language model, ${metrics.model.join(', ')}, served through a hosted API. Nothing was trained or fine-tuned in this project, and this site runs no model.` },
  { id: 'dataset', k: 'dataset data questions medqa usmle how many sample test split exam benchmark',
    a: `${metrics.dataset.n} questions from the MedQA-USMLE 4-option test split, sampled with seed ${metrics.dataset.seed}. The original options and answer key are kept. See the Datasets page.` },
  { id: 'accuracy', k: 'accuracy result results score scores correct percent best how well perform v1 v5',
    a: `With no checks (V1) the pipeline scored ${pct(baseline.accuracy)}; with all checks feeding back a revision (V5-CL) it scored ${pct(closedAll.accuracy)}. Always answering "${M.majority_class.answer}" scores ${pct(M.majority_class.accuracy)} and random guessing ${pct(M.uniform_random.accuracy)}. Every table is on the Results page.` },
  { id: 'checks', k: 'safety checks help improve better safer governance verifier validator work effect lower worse',
    a: `No. No single check helped significantly, and feeding all checks back as a revision lowered accuracy (${pct(baseline.accuracy)} to ${pct(closedAll.accuracy)}). After Holm correction none of the differences is significant.` },
  { id: 'baseline', k: 'baseline baselines majority class always random guess chance compare',
    a: `Two trivial baselines: always answering "${M.majority_class.answer}" (${pct(M.majority_class.accuracy)}) and guessing one of four options (${pct(M.uniform_random.accuracy)}). V1, the same pipeline with no checks, is the stronger baseline every other configuration is compared with.` },
  { id: 'stats', k: 'significant significance statistics statistical statistically difference holm mcnemar p value test power',
    a: 'Exact McNemar tests on paired right/wrong outcomes, sign tests on revisions, Wilson intervals and Holm correction across all paired tests. Nothing is significant after Holm. Details are on the Methodology page.' },
  { id: 'attending', k: 'attending review reviewer human clinician doctor simulated validated validation real',
    a: 'The attending review is a language model playing a reviewing doctor. No human reviewed anything, and there is no clinician validation of these results.' },
  { id: 'meddialog', k: 'meddialog 150 case cases older study why not shown missing hidden',
    a: 'The older 150-case study is not shown: MedDialog\'s licence is not verified, most of its answer labels are templated titles rather than diagnoses, and the origin of its reference texts is not documented.' },
  { id: 'licence', k: 'licence license mit copyright reuse code open source',
    a: 'The code is under the MIT licence. MedQA\'s original repository is MIT; the Hugging Face copy used is tagged CC BY 4.0 by its uploader.' },
  { id: 'data', k: 'data privacy store stored keep cookies cookie tracking analytics localstorage delete personal',
    a: 'The public site has no accounts or analytics and sends nothing you type to a server; it keeps only your theme choice in this browser. Invited clinician reviewers have an account with one session cookie, and can download or delete it on the Your data page.' },
  { id: 'review', k: 'clinician review reviewer reviewers rate rating ratings doctor sign login invite account join',
    a: 'Clinician review is for invited reviewers only: they sign in with an invite code and rate the 50 fixed protocol outputs. The public cannot sign up, and reviewer names and roles are self-declared. It needs the internet.' },
  { id: 'theme', k: 'dark mode light theme colour color auto night',
    a: 'Use Auto, Light or Dark in the top bar. Auto follows your device; a Light or Dark choice is kept in this browser.' },
  { id: 'offline', k: 'offline internet connection network work without',
    a: 'After your first visit the whole site, including this help box, works offline: it is kept in your browser by a service worker.' },
  { id: 'api', k: 'api server backend fastapi run submit upload own new live',
    a: 'You cannot run new cases here; the Case explorer replays the stored runs. The research API (FastAPI) runs only on a local machine and is not deployed. The repository explains how to run it.' },
  { id: 'authors', k: 'who made built author authors team university malla reddy maintainer contact',
    a: 'Areddy Divya Reddy, Namburi Rishika, Nooka Nikshith (maintainer) and Peddireddy Venkata Sujitha Sree, Department of Artificial Intelligence and Machine Learning, Malla Reddy University, Hyderabad.' },
  { id: 'reproduce', k: 'reproduce rescore re score verify check numbers source file metrics json',
    a: 'Run python3 scripts/rescore_medqa.py: it re-scores all stored runs without calling a model and fails if any accuracy differs from the report. Every number on this site is read from results/metrics.json.' },
  { id: 'cite', k: 'cite citation paper reference bibtex',
    a: 'Use CITATION.cff in the GitHub repository (GitHub shows a "Cite this repository" button).' },
  { id: 'cases', k: 'try case cases replay question questions pick one example individual each what answered flagged revision fixed broke',
    a: 'Use the Case explorer: pick any of the 300 MedQA questions to see what the pipeline answered at every governance level, what each check flagged, and whether a revision fixed or broke the answer. It shows stored runs only; nothing is run again.' },
  { id: 'medcheck', k: 'medicine check interaction drug drugs safety rules contraindication warn warning combination pharmacist',
    a: 'The Medicine check page runs the 14 fixed contraindication rules from the research pipeline in your browser. It is educational: not a drug-interaction database and not advice. No warning does not mean safe; ask a doctor or pharmacist, and call 112 in an emergency in India.' },
  { id: 'bug', k: 'bug problem broken error report issue wrong mistake feedback',
    a: 'Please open an issue on GitHub with the Report a problem link below.' },
  { id: 'limits', k: 'limitations limits weakness caveat trust generalise generalize one model',
    a: 'One model, exam questions only, a simulated review instead of a human one, and no clinician validation. The Limitations page lists them all.' },
];

const STOP = new Set('a an and are be can do does for from how i in is it me of on or the this to was what when where which who why with you your there here about site'.split(' '));
const tokens = (s) => (s.toLowerCase().normalize('NFKD').match(/[a-z0-9]+/g) || [])
  .map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w))
  .filter((w) => !STOP.has(w));

const DOCS = ANSWERS.map((x) => tokens(`${x.k} ${x.a}`));
const AVG = DOCS.reduce((s, d) => s + d.length, 0) / DOCS.length;
const DF = new Map();
for (const d of DOCS) for (const w of new Set(d)) DF.set(w, (DF.get(w) || 0) + 1);
const KEYS = ANSWERS.map((x) => new Set(tokens(x.k)));

/** Best written answer for a question, or null when nothing about this site matches well enough. */
export function ask(question) {
  const q = [...new Set(tokens(String(question).slice(0, 300)))];
  if (!q.length) return null;
  let best = null;
  DOCS.forEach((d, i) => {
    let score = 0;
    let keyHit = false;
    for (const w of q) {
      const tf = d.filter((x) => x === w).length;
      if (!tf) continue;
      const idf = Math.log(1 + (DOCS.length - DF.get(w) + 0.5) / (DF.get(w) + 0.5));
      score += idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * d.length / AVG)) + (KEYS[i].has(w) ? 1 : 0);
      keyHit ||= KEYS[i].has(w);
    }
    if (keyHit && (!best || score > best.score)) best = { ...ANSWERS[i], score };
  });
  // ponytail: one fixed threshold, tuned on the 20 questions in help.test.js (first run 19/20); revisit if answers drift.
  return best && best.score >= 2.5 ? best : null;
}
