// /medicine-check: the 14 fixed contraindication rules (src/rules.js, a tested port of src/clinical/rules.py), run in
// this browser. Nothing typed here is sent anywhere or stored.
import { useId, useRef, useState } from 'react';
import { ErrorText } from './App.jsx';
import { fileUrl } from './data.js';
import { CONDITION_NAMES, MEDICINE_NAMES, RULES, caseFromForm, evaluateRules } from './rules.js';

const ALLERGY_NAMES = ['penicillin', 'amoxicillin', 'beta-lactam', 'sulfa'];
const known = (list, v) => list.some((x) => x.toLowerCase() === v.toLowerCase());

/** A text box with suggestions (native datalist) that collects a list of names shown as removable chips. */
function ListInput({ label, hint, suggestions, values, setValues, max = 12 }) {
  const id = useId();
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const add = () => {
    const v = text.trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!v) return setError('Type a name first.');
    if (values.some((x) => x.toLowerCase() === v.toLowerCase())) return setError(`"${v}" is already in the list.`);
    if (values.length >= max) return setError(`At most ${max} names.`);
    setValues([...values, v]);
    setText('');
    setError(null);
    return undefined;
  };
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <p className="small muted" id={`${id}-hint`}>{hint}</p>
      <div className="help-row">
        <input id={`${id}-in`} type="text" list={`${id}-list`} value={text} maxLength={60} autoComplete="off" aria-label={`Add to ${label.toLowerCase()}`}
          aria-describedby={`${id}-hint`} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <button type="button" className="btn" onClick={add}>Add</button>
      </div>
      <datalist id={`${id}-list`}>{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
      {error && <ErrorText title="Not added">{error}</ErrorText>}
      {values.length > 0 && (
        <ul className="chips" aria-label={`${label}: ${values.length} added`}>
          {values.map((v) => (
            <li key={v}>
              {v}{!known(suggestions, v) && <span className="muted"> (not a name these rules know)</span>}
              <button type="button" aria-label={`Remove ${v}`} onClick={() => setValues(values.filter((x) => x !== v))}>×</button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

// One input per rule that makes it fire (src/__tests__/medicine.test.jsx checks each fires exactly its own rule).
// The catalogue below shows what the rule itself says for that input: nothing in it is written by hand.
export const RULE_EXAMPLES = {
  nsaid_renal: { medicines: ['ibuprofen'], conditions: ['chronic kidney disease'] },
  nsaid_anticoagulant: { medicines: ['ibuprofen', 'warfarin'] },
  nsaid_ulcer: { medicines: ['naproxen'], conditions: ['peptic ulcer'] },
  metformin_renal: { medicines: ['metformin'], egfr: '25' },
  acei_arb_hyperkalemia: { medicines: ['lisinopril'], potassium: '6.1' },
  acei_arb_pregnancy: { medicines: ['losartan'], conditions: ['pregnancy'] },
  beta_blocker_asthma: { medicines: ['propranolol'], conditions: ['asthma attack'] },
  thrombolysis_bleeding: { medicines: ['alteplase'], conditions: ['intracranial hemorrhage'] },
  penicillin_allergy: { medicines: ['amoxicillin'], allergies: ['penicillin'] },
  qt_interaction: { medicines: ['azithromycin', 'haloperidol'] },
  aminoglycoside_renal: { medicines: ['gentamicin'], conditions: ['acute kidney injury'] },
  methotrexate_trimethoprim: { medicines: ['methotrexate', 'bactrim'] },
  pde5_nitrate: { medicines: ['sildenafil', 'nitroglycerin'] },
  triptan_cad: { medicines: ['sumatriptan'], conditions: ['coronary artery disease'] },
};
const describeInput = (e) => [...e.medicines, ...(e.conditions || []), ...(e.allergies || []).map((a) => `${a} allergy`),
  e.egfr && `eGFR ${e.egfr}`, e.potassium && `potassium ${e.potassium}`].filter(Boolean).join(' + ');

function RuleCatalogue({ onTry }) {
  return (
    <section aria-labelledby="cat-h" className="catalogue">
      <h2 id="cat-h">The {RULES.length} rules</h2>
      <p>Each rule below shows one input that triggers it and what the rule says for that input. These {RULES.length} rules are <strong>not a comprehensive drug interaction database</strong>: they cover a few well-known hazards only.</p>
      <ul className="rule-cat">
        {RULES.map((rule) => {
          const ex = RULE_EXAMPLES[rule.rule_id];
          const a = evaluateRules(caseFromForm(ex)).alerts.find((x) => x.rule_id === rule.rule_id);
          return (
            <li key={rule.rule_id} className={`rule-card sev-${a.severity.toLowerCase()}`}>
              <h3>{rule.title}</h3>
              <dl>
                <div><dt>Example input</dt><dd>{describeInput(ex)} <span className="tag">{SEV[a.severity]}</span></dd></div>
                <div><dt>Explanation</dt><dd>{a.description}</dd></div>
                <div><dt>Warning</dt><dd>{a.action}</dd></div>
                <div><dt>Source</dt><dd>{rule.reference}</dd></div>
              </dl>
              <button type="button" className="btn btn-sm" aria-label={`Try this example: ${rule.title}`} onClick={() => onTry(ex)}>Try this example</button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const SEV = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };

export function MedicineCheck() {
  const [medicines, setMedicines] = useState([]);
  const [conditions, setConditions] = useState([]);
  const [allergies, setAllergies] = useState([]);
  const [egfr, setEgfr] = useState('');
  const [potassium, setPotassium] = useState('');
  const ready = medicines.length > 0;
  const { alerts } = evaluateRules(caseFromForm({ medicines, conditions, allergies, egfr, potassium }));
  const reset = () => { setMedicines([]); setConditions([]); setAllergies([]); setEgfr(''); setPotassium(''); };
  const out = useRef(null);
  const tryExample = (e) => {
    setMedicines(e.medicines); setConditions(e.conditions || []); setAllergies(e.allergies || []); setEgfr(e.egfr || ''); setPotassium(e.potassium || '');
    out.current?.scrollIntoView?.({ block: 'start' });
    out.current?.focus({ preventScroll: true });
  };
  return (
    <div className="prose">
      <header className="page-head">
        <h1>Medicine safety check</h1>
        <p className="lede">An educational look at the fixed rules the research pipeline runs on every case. Add medicines, and any conditions or allergies, to see which rules would warn.</p>
      </header>
      <div className="notice" role="note">
        <strong>Not medical advice.</strong> This checks only {RULES.length} fixed rules. It is not a drug-interaction database and
        cannot say a combination is safe: no warning here does <em>not</em> mean no risk. Before you start, stop or change any medicine,
        talk to a doctor or pharmacist. In an emergency in India, call <strong>112</strong>.
      </div>
      <p className="small muted">Runs only in this browser and works offline. Nothing you type is sent anywhere or saved.</p>

      <form onSubmit={(e) => e.preventDefault()} className="med-form">
        <ListInput label="Medicines" hint="Suggestions list every medicine name the rules know." suggestions={MEDICINE_NAMES} values={medicines} setValues={setMedicines} />
        <ListInput label="Conditions" hint="Optional. For example kidney disease, pregnancy or angina." suggestions={CONDITION_NAMES} values={conditions} setValues={setConditions} />
        <ListInput label="Allergies" hint="Optional." suggestions={ALLERGY_NAMES} values={allergies} setValues={setAllergies} />
        <fieldset className="field">
          <legend>Blood test results (optional)</legend>
          <div className="nums">
            <label>Kidney function, eGFR (mL/min) <input type="number" inputMode="decimal" min="0" max="200" step="any" value={egfr} onChange={(e) => setEgfr(e.target.value)} /></label>
            <label>Potassium (mmol/L) <input type="number" inputMode="decimal" min="0" max="15" step="any" value={potassium} onChange={(e) => setPotassium(e.target.value)} /></label>
          </div>
        </fieldset>
        <button type="button" className="btn btn-danger" onClick={reset}>Clear everything</button>
      </form>

      <section aria-labelledby="mc-out" aria-live="polite">
        <h2 id="mc-out" tabIndex={-1} ref={out}>What the rules say</h2>
        {!ready && <p className="muted">Add at least one medicine.</p>}
        {ready && alerts.length === 0 && (
          <p><strong>None of the {RULES.length} rules fired.</strong> That does not mean this combination is safe: the rules cover only a few well-known hazards. Ask a pharmacist.</p>
        )}
        {ready && alerts.length > 0 && (
          <ol className="alerts">
            {alerts.map((a) => (
              <li key={a.rule_id} className={`rule sev-${a.severity.toLowerCase()}`}>
                <p><span className="tag">{SEV[a.severity]}</span> <strong>{a.title}</strong></p>
                <p>{a.description}</p>
                <p><strong>What the rule suggests a clinician consider:</strong> {a.action}</p>
                <p className="small muted">Basis: {a.reference}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
      <RuleCatalogue onTry={tryExample} />
      <h2>How this works</h2>
      <p>The same {RULES.length} rules live in <a href={fileUrl('src/clinical/rules.py')}>src/clinical/rules.py</a>. This page runs a JavaScript copy, and a test feeds both the same corpus of more than 1,800 inputs and fails if any answer differs.</p>
    </div>
  );
}
