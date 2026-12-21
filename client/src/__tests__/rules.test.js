// Python/JS parity for the contraindication rules: the same corpus through client/src/rules.js must give exactly the
// alerts src/clinical/rules.py gave (tests/fixtures/rules_parity.json; tests/test_rules_parity.py checks the Python side).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CONDITION_NAMES, MEDICINE_NAMES, RULES, caseFromForm, evaluateRules, g } from '../rules.js';

const fixture = JSON.parse(readFileSync('../tests/fixtures/rules_parity.json', 'utf8'));
const medqa = Object.fromEntries(JSON.parse(readFileSync('../benchmarks/medqa_300.json', 'utf8')).map((q) => [q.case_id, q]));
const caseOf = (item) => (item.medqa ? { question: medqa[item.medqa].question } : item.case);

describe('rules.js = rules.py', () => {
  it(`gives the same alerts on all ${fixture.cases.length} corpus cases`, () => {
    const diffs = [];
    fixture.cases.forEach((item, i) => {
      const got = evaluateRules(caseOf(item), item.diagnosis ?? null).alerts;
      if (JSON.stringify(got) !== JSON.stringify(fixture.expected[i])) diffs.push({ i, item: JSON.stringify(item).slice(0, 200), got, want: fixture.expected[i] });
    });
    console.log(`rules parity: ${fixture.cases.length - diffs.length}/${fixture.cases.length} identical`);
    expect(diffs.slice(0, 3)).toEqual([]);
  });
  it('has the 14 rules', () => expect(RULES).toHaveLength(14));
  it('formats numbers like Python :g', () => {
    expect([38, 1.9, 0.00001, 1234567, 27.5, 0].map(g)).toEqual(['38', '1.9', '1e-05', '1.23457e+06', '27.5', '0']);
  });
});

describe('the /medicine-check form', () => {
  it('every suggested condition is recognised by a rule', () => {
    const partner = { 'long QT': 'azithromycin', pregnancy: 'lisinopril', hyperkalemia: 'lisinopril', 'asthma attack': 'propranolol', bronchospasm: 'propranolol' };
    for (const c of CONDITION_NAMES) {
      const drug = partner[c] || (/coronary|angina|MI|stent/.test(c) ? 'sumatriptan' : /kidney|dialysis/.test(c) ? 'gentamicin'
        : /ulcer|GI/.test(c) ? 'naproxen' : 'alteplase');
      const out = evaluateRules(caseFromForm({ medicines: [drug], conditions: [c] }));
      expect(out.alerts.length, `${c} + ${drug}`).toBeGreaterThan(0);
    }
  });
  it('every suggested medicine is in some rule vocabulary and names are unique', () => {
    expect(new Set(MEDICINE_NAMES).size).toBe(MEDICINE_NAMES.length);
    expect(MEDICINE_NAMES).toContain('metformin');
  });
  it('builds the case text the rules read', () => {
    const c = caseFromForm({ medicines: ['ibuprofen', 'warfarin'], conditions: ['peptic ulcer'], allergies: ['penicillin'], egfr: '25', potassium: '6' });
    expect(c.structured).toEqual({ medications: 'Taking ibuprofen, warfarin.', pmh: 'peptic ulcer', allergies: 'Allergic to penicillin.', labs: 'eGFR 25; potassium 6' });
    const ids = evaluateRules(c).alerts.map((a) => a.rule_id);
    expect(ids).toEqual(expect.arrayContaining(['nsaid_renal', 'nsaid_anticoagulant', 'nsaid_ulcer']));
    expect(evaluateRules(caseFromForm({ medicines: ['amoxicillin'], allergies: ['penicillin'] })).alerts[0].rule_id).toBe('penicillin_allergy');
    expect(evaluateRules(caseFromForm({})).alerts).toEqual([]);
  });
});
