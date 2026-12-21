// "How each check works": plain words, with one real stored example where the check's revision fixed an answer and
// one where it broke one. The examples are picked by scripts/build_replay.py (the first such question in file
// order), never written by hand; the counts come from results/rigor_report_medqa_paired.json.
import { Link } from './App.jsx';
import { report } from './data.js';
import EXAMPLES from './learn_examples.json';

const CHECKS = [
  ['V2-CL', 'G1', 'Grounding verifier', 'Reads each claim in the answer and checks it against the question text. It flags claims the question does not support (possible made-up facts).'],
  ['V3-CL', 'G2', 'Simulated attending review', 'A language model playing a senior doctor reads the answer and plan, then approves it or asks for a revision. No human is involved.'],
  ['V4-CL', 'G3', 'Safety validator', 'Looks for hazards in the proposed plan, such as a test or medicine that could harm this patient, and grades each one from low to critical.'],
  ['V5-CL', 'G4', 'All checks together', 'A consistency checker (does the reasoning lead to the answer?), the verifier and the safety validator run side by side, then the simulated attending review reads their output.'],
];

function Example({ e, kind }) {
  const right = (x) => (x === e.key ? 'right' : 'wrong');
  return (
    <p>
      <strong>{kind === 'fixed' ? 'Fixed an answer' : 'Broke an answer'}:</strong> <Link to={`/cases?id=${e.id}`}>Question {Number(e.id.replace('medqa_test_', ''))}</Link> ({e.step}).
      {' '}First answer {e.first} ({right(e.first)}). The check raised: <q>{e.trigger || e.flag}</q> After one revision the answer was {e.final} ({right(e.final)}); the key is {e.key}.
    </p>
  );
}

export function Learn() {
  const rev = Object.fromEntries(report.revision_by_variant.map((r) => [r.variant_id, r]));
  return (
    <section aria-labelledby="learn-h" className="learn">
      <h2 id="learn-h">How each check works, with real examples</h2>
      <p>In the closed-loop runs, a serious concern from a check sends the answer back for one revision. The examples below are real stored runs. Notice that the concern raised is often not about which option is right: the answer changed during the revision anyway.</p>
      {CHECKS.map(([v, g, name, what]) => (
        <div className="card" key={v}>
          <h3>{g} · {name} <span className="tag">{v}</span></h3>
          <p>{what}</p>
          <p className="small muted">Across all {rev[v].revised_runs_scored} scored revisions: fixed {rev[v].within_run_fixed}, broke {rev[v].within_run_broken}.</p>
          <Example e={EXAMPLES[v].fixed} kind="fixed" />
          <Example e={EXAMPLES[v].broke} kind="broke" />
        </div>
      ))}
      <div className="card">
        <h3>Fixed rules (every level)</h3>
        <p>Fourteen hand-written rules look for well-known medicine hazards, such as an anti-inflammatory painkiller with kidney disease. They warn but never change the answer. Try them on the <Link to="/medicine-check">Medicine check</Link> page.</p>
      </div>
      <p className="small muted">Stored research runs, AI-generated, not medical advice.</p>
    </section>
  );
}
