# Audit, December 2026: GovBench-Clinical results viewer

Live: https://govmed.nikshith.cv (Cloudflare Worker `nikshith-govmed`). Older audit notes are in `docs/audit/`.

## What changed

| Area | Change |
|---|---|
| Site | `client/` rewritten as a static, read-only results viewer: `/`, `/results`, `/methodology`, `/datasets`, `/limitations`, `/about`, `/your-data`. No forms, no API calls, no model, no accounts. |
| Removed | The clinician workspace (entered a patient, returned a differential), experiment runner, clinician review page, API-token dialog (kept a token in localStorage), case library, the committed `client/dist`. |
| Numbers | Read at build time from `results/metrics.json` and `results/rigor_report_medqa_paired.json`. `client/src/__tests__/numbers.test.jsx` checks the rendered tables, the overview sentences and `docs/MODEL_CARD.md` against those files, and fails if a decimal or percentage is typed into the screens. |
| Re-score | `scripts/rescore_medqa.py` (stdlib) re-scores all 1,800 stored runs from `results/medqa_paired.db` against the answer key, adds majority-class and random baselines and Wilson intervals, and exits 1 if any accuracy differs from the report. `tests/test_metrics_file.py` re-runs it in pytest; CI also diffs the file. |
| Routing | `src/pages.js` (paths, titles, descriptions) = `cloudflare/routes.js` (Worker) = `public/sitemap.xml`, enforced by `routes.test.js`. History API links; deep links and reload work (Playwright). |
| Worker | Screens 200 (each a prerendered page, scripts/prerender.mjs); unknown paths get the not-found page (404.html) with status 404 and `no-store`; `/api/*` and missing files are plain 404s. Strict CSP (`script-src 'self'`, no inline script or style), HSTS, `X-Frame-Options: DENY`. |
| Domain | Custom domain `govmed.nikshith.cv` plus a Worker route `govmed.nikshith.cv/*` (beats the zone's wildcard portfolio route). No other DNS change. |
| Theme | Ledger: IBM Plex Sans, Plex Mono for numbers only, light/dark/auto (`govmed_theme` in localStorage, the only stored item; `/your-data` deletes it), accent #A2306B / #D46EA3, 4–8 px radii. Errors use `ErrorText` (role=alert, icon + words). |
| Security | No secrets found in tracked files, git history (all branches) or the three result databases. npm audit 0 (vitest 3 → 5); pip-audit 0 known vulnerabilities (pillow 12.3 → 13.0, filelock 3.32 → 4.7). |
| CI | `.github/workflows/ci.yml`: pytest + re-score diff + contrast + pip-audit; npm audit + lint + unit + build + Worker prepare; Playwright e2e (desktop + Pixel 7, `retries: 0`, pinned 1.66.0). Dependabot (npm, uv, actions) targets `main`. |
| Docs | `docs/MODEL_CARD.md` (new); README describes the website and no longer claims the removed pages. |

## Source labels

| Result | Source |
|---|---|
| Answers of every configuration | LLM: `meta/llama-3.2-11b-vision-instruct` (NVIDIA NIM), pretrained, not trained here |
| Attending review | LLM, simulated (not a human) |
| Scoring | Rules: exact option match |
| Contraindication rules | Rules (do not change the scored answer) |
| Baselines | Trivial rule (always "A") and arithmetic (1 in 4) |
| Trained models | None |

## Metrics vs baselines (results/metrics.json, n = 300, seed 42)

| Configuration | Accuracy | 95% Wilson |
|---|---|---|
| Random guess | 25.0% | — |
| Majority class ("A") | 28.0% | 23.2–33.3% |
| V1 no checks | 43.0% | 37.5–48.7% |
| V3-CL attending, closed loop | 44.7% | 39.1–50.3% |
| V5-CL all checks, closed loop | 37.3% | 32.0–42.9% |

## Evidence (first deploy of commit 90f6446; re-checked for the final commit in the report)

- Status: `/`, `/results`, `/methodology`, `/datasets`, `/limitations`, `/about`, `/your-data`, `/results/` 200;
  `/admin`, `/login`, `/no-such-page` 404 (not-found page); `/api/x`, `/missing.js` 404 (text).
- Real browser (Chromium, desktop 1366×900 and Pixel 7, light and dark, live site): body font IBM Plex Sans Variable,
  numbers IBM Plex Mono (both loaded), background rgb(247,247,245) light / rgb(17,19,23) dark, no horizontal page
  overflow, zero console errors except the expected 404 resource error on the not-found page.
- Screenshots: `~/code/nikshith/_audit/screenshots/govmed-ledger/` (local build) and `.../live/` (live), 8 screens × 2 sizes × 2 themes.
- Tests: pytest 190 passed; vitest 14 passed; Playwright 28 passed (0 retries); `ledger_contrast.py` all pass.

## Limits and open items

- MedDialog licence not verified, so the 150-case study (also 79 templated labels) is not shown on the site.
- The Hugging Face MedQA copy's CC BY 4.0 tag is the uploader's; only the original repository's MIT licence was checked.
- The model was not re-run; results come from stored runs. The prompt-injection evaluation and per-run cost estimate are not shown.
- The local FastAPI research API (`src/api/server.py`) still has run-case endpoints and a keyword demo mode (labelled "not AI"). It is not deployed.
- No clinician validation exists (0 reviews).
