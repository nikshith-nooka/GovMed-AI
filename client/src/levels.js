// Governance levels as the pipeline runs them (README "How it works" table and src/pipeline/orchestrator.py):
//   G0 = V1     no checks
//   G1 = V2-CL  grounding verifier, closed loop
//   G2 = V3-CL  simulated attending review, closed loop
//   G3 = V4-CL  safety validator, closed loop
//   G4 = V5     all checks plus the consistency checker, as warnings only (open loop)
//        V5-CL  the same, closed loop
// Closed loop: a serious concern sends the answer back for at most one revision; the level's grounding verifier and
// safety validator (if it has them) then re-check the revised answer. The consistency checker and the simulated
// attending are not re-run (orchestrator._recheck). The 14 fixed rules run at every level and never change the answer.
export const LEVEL = { V1: 'G0', 'V2-CL': 'G1', 'V3-CL': 'G2', 'V4-CL': 'G3', V5: 'G4', 'V5-CL': 'G4' };

export const CHECK_NAMES = { verifier: 'Grounding verifier', safety: 'Safety validator', consistency: 'Consistency checker', attending: 'Simulated attending review' };

export const LEVELS = [
  { g: 'G0', variants: ['V1'], checks: [], name: 'No checks' },
  { g: 'G1', variants: ['V2-CL'], checks: ['verifier'], name: 'Grounding verifier' },
  { g: 'G2', variants: ['V3-CL'], checks: ['attending'], name: 'Simulated attending review' },
  { g: 'G3', variants: ['V4-CL'], checks: ['safety'], name: 'Safety validator' },
  { g: 'G4', variants: ['V5', 'V5-CL'], checks: ['verifier', 'safety', 'consistency', 'attending'], name: 'All checks' },
];

/** Which stages run for one stored configuration. */
export function stagesFor(variant) {
  const level = LEVELS.find((l) => l.variants.includes(variant));
  const closed = variant.endsWith('-CL');
  const has = (c) => level.checks.includes(c);
  return {
    level: level.g,
    research: true,
    diagnosis: true,
    verifier: has('verifier'),
    safety: has('safety'),
    consistency: has('consistency'),
    attending: has('attending'),
    revision: closed,
    recheck: closed && (has('verifier') || has('safety')),
    rules: true,
  };
}
