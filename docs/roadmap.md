# What is built and what is planned

The current limitations are in the [README](../README.md#limitations). The research plan is in
[RESEARCH_ROADMAP.md](../RESEARCH_ROADMAP.md).

## Phase 1: built and measured

- A multi-agent clinical pipeline at five governance levels (G0 to G4), open and closed loop. The 14 fixed
  contraindication rules run at every level.
- 1,200 paired runs on 300 MedQA questions, re-scored without model calls against majority-class and random
  baselines, with paired tests and Holm correction. The negative results are published too.
- A 12-attack prompt-injection evaluation, an identifier check and an API token. Runs are stored with their agent
  steps.
- A 50-item clinician review protocol with Fleiss' kappa, and a review site for it: invite-only reviewer accounts on
  Cloudflare D1, with security tests on the real Worker (isolation, CSRF, rate limits, session rotation) and an
  export plus `scripts/review_kappa.py`.
- A results website that works offline. A test checks every number on it against the results files.
- Try a case: all 300 questions replayed from the stored runs, with what each check flagged and whether a revision
  fixed or broke the answer. A test recomputes accuracy and fixed/broke counts from these files.
- A plain-words guide to each check, with one real stored example where it fixed an answer and one where it broke one.
- An educational medicine check: the 14 rules in the browser, kept identical to the Python rules by a 1,854-case test.
- The clinician workspace and experiment runner, restored as a local-only app with a CI check that keeps them out of
  the public site.

Phases 2 and 3 below are plans: none of it is built yet.

## Phase 2: next

- **Carried over from [RESEARCH_ROADMAP.md](../RESEARCH_ROADMAP.md):**
  - repeat the MedQA open- and closed-loop experiment on a second, larger model;
  - recruit at least three clinicians to rate the same 50 outputs on the review site, then report Fleiss' kappa;
  - test better-calibrated checks, starting from the attending simulator, the only one whose feedback trended
    positive.
- **GovBench as a reusable harness.** Package the governance levels, scoring and statistics so any team can plug in
  its own model or pipeline. It gets the same report: what each check changed, what it cost, and how many answers it
  fixed and broke.
- **A tamper-evident audit trail.** A hash-chained log of every run, check and reviewer action, so it can be shown
  later who or what changed an answer. Today there is no log of who did what.
- **Risk-based governance.** Run the expensive checks only when a case looks risky. Measure accuracy, cost and time
  against running every check on every case.
- **An open red-team set.** Grow the 12 injection attacks into a published test set with fixed scoring.

## Phase 3: future scope

- **Evidence for regulators.** Map each check to what guidance asks of AI in healthcare, then generate the evidence
  from stored runs. The guidance: ICMR's ethical guidelines for AI in biomedical research and healthcare, CDSCO's
  rules for software as a medical device, and the EU AI Act's duties for high-risk systems. This maps the checks; it
  doesn't certify compliance.
- **When to hand over to a human.** A study with clinicians on when the pipeline should stop and escalate, and how
  much clinician time each check saves or costs.
- **Indian clinical settings.** Cases and drug names from Indian practice, including the National List of Essential
  Medicines, and questions in Indian languages.
- **Run inside the hospital.** A version of the benchmark that runs on a hospital's own machines, so patient data
  never leaves.
- **Monitoring after deployment.** Track the governance signals (alert rates, revisions) over time to spot when a
  model or its inputs drift.

[Back to the README](../README.md)
