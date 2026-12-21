// Every screen has its own address, so a reload or a shared link opens the same screen.
// cloudflare/routes.js lists the same paths for the Worker and public/sitemap.xml lists them for search engines;
// src/__tests__/routes.test.js fails if the three differ.
export const PATHS = {
  overview: '/',
  cases: '/cases',
  medicine: '/medicine-check',
  results: '/results',
  review: '/review',
  methodology: '/methodology',
  datasets: '/datasets',
  limitations: '/limitations',
  about: '/about',
  data: '/your-data',
};

export const NAV = [
  ['overview', 'Overview'], ['cases', 'Try a case'], ['medicine', 'Medicine check'], ['results', 'Results'], ['methodology', 'Methodology'], ['datasets', 'Datasets'],
  ['limitations', 'Limitations'], ['about', 'About'], ['review', 'Clinician review'], ['data', 'Your data'],
];

export const TITLES = {
  overview: 'GovBench-Clinical: do safety checks make medical AI safer?',
  cases: 'Try a case',
  medicine: 'Medicine safety check (educational)',
  results: 'Results',
  review: 'Clinician review',
  methodology: 'Methodology',
  datasets: 'Datasets and licences',
  limitations: 'Limitations',
  about: 'About this site',
  data: 'Your data',
};

export const DESCRIPTIONS = {
  overview: 'Results of a measurement audit: whether governance checks in a multi-agent language-model pipeline change accuracy on 300 MedQA questions, with baselines. No medical advice.',
  cases: 'Pick one of the 300 MedQA questions and see what the pipeline answered at every governance level, what each check flagged and whether a revision fixed or broke the answer. Stored runs only.',
  medicine: 'Enter medicines, conditions and allergies to see which of the 14 fixed contraindication rules warn. Runs in your browser; not medical advice.',
  review: 'Invited clinicians sign in to rate the 50 fixed research outputs of the clinician-review protocol. Accounts by invitation only; reviewer identity is self-declared.',
  results: 'Accuracy against random and majority-class baselines, paired tests, revisions, alert AUROC, calibration and cost for each governance level on 300 MedQA questions.',
  methodology: 'How GovBench-Clinical runs each governance level, samples the questions, scores answers and tests differences.',
  datasets: 'The datasets behind GovBench-Clinical, with sources, licences and what is and is not shown.',
  limitations: 'What the GovBench-Clinical results do not show: one model, no clinician validation, simulated review.',
  about: 'What this results viewer is, who made it, where each number comes from, and why it gives no medical advice.',
  data: 'What this site keeps in your browser, and a button to delete it.',
};

const BY_PATH = new Map(Object.entries(PATHS).map(([page, path]) => [path, page]));

/** The screen at a path (a trailing slash is allowed), or null for an unknown path. */
export function pageOf(pathname) {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return BY_PATH.get(p || '/') ?? null;
}

/** Tab title for a path. */
export function titleOf(pathname) {
  const page = pageOf(pathname);
  if (page === 'overview') return TITLES.overview;
  return `${page ? TITLES[page] : 'Page not found'} · GovBench-Clinical`;
}
