# The results website

![GovBench-Clinical: do safety checks make medical AI more accurate?](banner.svg)

`client/` is a static React site, deployed to Cloudflare Workers at https://govmed.nikshith.cv. Every number on it
is read at build time from `results/metrics.json` and `results/rigor_report_medqa_paired.json`; a unit test fails if a
table differs from those files. It gives no medical advice and runs no model. Everything except clinician review works
in the browser and sends nothing you type to a server. Clinician review is the only part with accounts: invited
reviewers only, on Cloudflare D1 through the site's Worker.

| Page | Shows |
|---|---|
| `/` | Research at a glance, the interactive pipeline, accuracy chart against random and majority-class baselines, headline findings, source of each result |
| `/governance` | Which checks each level G0–G4 runs (interactive), revision and re-check, real stored examples of each check |
| `/results` | Benchmark explorer charts (accuracy with intervals, difference from no checks, revisions), then paired tests, revisions fixed/broken, alert AUROC, calibration, cost, power |
| `/methodology` | Objectives, setup, configurations, sampling, scoring, statistics, negative findings, limitations, how to reproduce, provenance |
| `/cases` | Try a case: search and filter the 300 questions; one question's answers, flags and revisions at every level |
| `/medicine-check` | The 14 rules on medicines, conditions and allergies you enter (educational; 112 for emergencies in India) |
| `/datasets` | Sources, licences (MedQA licence checked 21 Dec 2026), and why the 150-case set is not shown |
| `/review` | Invite-only clinician review of the 50 protocol items (needs the internet) |
| `/limitations`, `/about`, `/your-data` | Limits, provenance; on /your-data, deleting the theme setting and a reviewer's export and account deletion |

```bash
cd client && npm ci
npm run dev          # http://localhost:5173
npm test             # unit tests with coverage: routes, numbers = results files, rules parity, replay = metrics, screens
npm run test:worker  # review API through wrangler dev with a local D1: auth, isolation, CSRF, rate limits, delete
npm run check:public # fails if any local-workspace route or component is in dist/
npx playwright test  # e2e, axe and visual on the production build, 9 device profiles + WebKit, no retries
npm run deploy       # build, prepare .cloudflare/, deploy with the commit hash as the message
```

## Screenshots

| Desktop, light | Desktop, dark |
|---|---|
| ![Home page in light mode on a desktop](screenshots/desktop-light.png) | ![Home page in dark mode on a desktop](screenshots/desktop-dark.png) |

| Phone, light | Phone, dark |
|---|---|
| <img src="screenshots/mobile-light.png" width="280" alt="Home page in light mode on a phone"> | <img src="screenshots/mobile-dark.png" width="280" alt="Home page in dark mode on a phone"> |

## Security

Report vulnerabilities through [GitHub security advisories](https://github.com/nikshith-nooka/GovMed-AI/security/advisories/new);
see [SECURITY.md](../SECURITY.md). The site sends a strict Content-Security-Policy (`script-src 'self'`, no inline script
or style, `frame-ancestors 'none'`), HSTS, nosniff, Referrer-Policy, Permissions-Policy and cross-origin isolation
headers. CI runs `npm audit` and `pip-audit`; Dependabot and CodeQL are on.

Clinician review accounts: sign-up needs an invite code held as a Worker secret; passwords use PBKDF2-SHA256 (100,000
iterations, per-user salt); the session is a random token in a `__Host-` cookie (HttpOnly, Secure, SameSite=Lax), stored
only as a hash and replaced at every sign-in; every query is parameterized and scoped to the signed-in reviewer;
sign-in and sign-up are rate-limited; every state-changing request must come from this site with a JSON body. A test
shows one reviewer cannot read or change another's ratings. Reviewer names and roles are self-declared. None of this
makes the site unbreakable.

## Offline support

After the first visit a service worker keeps every screen's page and its files, so the result screens, the help box and the
medicine check work without a connection; a note says when you are offline. Try a case keeps the question list and
every question you open (or all of them, with "Save all questions for offline use"). Clinician review needs the
internet and is never cached.

The clinician workspace and experiment runner were removed from the public site in December 2026 (see
`docs/AUDIT.md`) and now run only on your own machine (see [running-locally.md](running-locally.md)).

[Back to the README](../README.md)
