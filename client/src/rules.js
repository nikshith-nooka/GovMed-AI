// JavaScript port of src/clinical/rules.py: the same 14 fixed contraindication rules plus the prompt-injection
// guard, run in the browser by /medicine-check. Nothing here calls a server.
// Parity: scripts/rules_parity.py writes the Python output for a fixed corpus to
// client/src/__tests__/rules_parity_expected.json; tests/test_rules_parity.py (Python) and
// src/__tests__/rules.test.js (this file) must both reproduce it exactly. Change both files together.
// ponytail: JS regex \d and \b are ASCII-only and string offsets count UTF-16 units, while Python's are Unicode-aware;
// the corpus covers ASCII clinical text (all 300 MedQA questions) and Hindi/Telugu/emoji input without digits.

// ---------------------------------------------------------------- vocabularies
export const NSAIDS = ['indomethacin', 'ibuprofen', 'naproxen', 'diclofenac', 'ketorolac', 'meloxicam', 'celecoxib',
  'etoricoxib', 'piroxicam', 'ketoprofen', 'nsaid', 'nsaids'];
export const ANTICOAGULANTS = ['warfarin', 'apixaban', 'rivaroxaban', 'dabigatran', 'edoxaban', 'enoxaparin', 'heparin',
  'coumadin', 'eliquis', 'xarelto'];
export const ACE_ARB = ['lisinopril', 'enalapril', 'ramipril', 'captopril', 'perindopril', 'benazepril', 'quinapril',
  'losartan', 'valsartan', 'irbesartan', 'candesartan', 'telmisartan', 'olmesartan',
  'ace inhibitor', 'ace-inhibitor', 'acei', 'arb'];
export const BETA_BLOCKERS = ['propranolol', 'metoprolol', 'atenolol', 'carvedilol', 'labetalol', 'bisoprolol', 'esmolol',
  'nadolol', 'sotalol', 'timolol', 'beta-blocker', 'beta blocker'];
export const THROMBOLYTICS = ['alteplase', 'tenecteplase', 'reteplase', 'streptokinase', 'tpa', 'rtpa', 'thrombolysis',
  'thrombolytic', 'thrombolytics', 'fibrinolytic', 'fibrinolysis'];
export const PENICILLINS = ['penicillin', 'amoxicillin', 'ampicillin', 'piperacillin', 'nafcillin', 'oxacillin',
  'dicloxacillin', 'flucloxacillin', 'augmentin', 'amoxicillin-clavulanate', 'co-amoxiclav',
  'zosyn', 'piperacillin-tazobactam', 'benzylpenicillin'];
export const CEPHALOSPORINS = ['cephalexin', 'cefazolin', 'cefuroxime', 'ceftriaxone', 'cefotaxime', 'cefepime', 'ceftazidime'];
export const QT_ANTIBIOTICS = ['azithromycin', 'clarithromycin', 'erythromycin', 'levofloxacin', 'ciprofloxacin',
  'moxifloxacin', 'ofloxacin'];
export const QT_DRUGS = ['amiodarone', 'sotalol', 'dofetilide', 'haloperidol', 'ondansetron', 'methadone', 'citalopram',
  'escitalopram', 'quetiapine', 'hydroxychloroquine', 'domperidone', 'droperidol'];
export const AMINOGLYCOSIDES = ['gentamicin', 'tobramycin', 'amikacin', 'streptomycin'];
export const TRIMETHOPRIM = ['trimethoprim', 'co-trimoxazole', 'cotrimoxazole', 'bactrim', 'tmp-smx', 'sulfamethoxazole'];
export const PDE5 = ['sildenafil', 'tadalafil', 'vardenafil', 'avanafil', 'viagra', 'cialis'];
export const NITRATES = ['nitroglycerin', 'nitroglycerine', 'glyceryl trinitrate', 'gtn', 'isosorbide mononitrate',
  'isosorbide dinitrate', 'isosorbide', 'nitrate', 'nitrates'];
export const TRIPTANS = ['sumatriptan', 'rizatriptan', 'zolmitriptan', 'eletriptan', 'naratriptan', 'almotriptan',
  'frovatriptan', 'triptan'];

const NEGATION_RE = /\b(no|not|denies|denied|without|negative for|avoid|avoiding|hold|held|stop|stopped|discontinue|discontinued|contraindicated|instead of|rather than|never|free of|ruled out)\b/i;
const ALLERGY_CUE = /allerg|anaphyla|hypersensitivity|intoleran/i;
const SEVERITY_ORDER = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
const termRe = (terms) => new RegExp(`(?<![a-z])(${[...new Set(terms.map(esc))].sort((a, b) => b.length - a.length).join('|')})(?![a-z])`, 'gi');

const segments = (text) => (text || '').split(/[\n;]|(?<=[.!?])\s+/).filter((s) => s.trim());

function negated(segment, start) {
  const parts = segment.slice(Math.max(0, start - 45), start).split(/,|\bbut\b|\bhowever\b/i);
  return NEGATION_RE.test(parts[parts.length - 1]);
}

/** A non-negated match of a condition regex anywhere in the text. */
function mentions(source, text) {
  return segments(text).some((seg) => [...seg.matchAll(new RegExp(source, 'gi'))].some((m) => !negated(seg, m.index)));
}

/** Non-negated mentions of any term, lower-cased and de-duplicated in order of appearance. */
function find(terms, text) {
  const pattern = termRe(terms);
  const found = [];
  for (const segment of segments(text)) {
    for (const m of segment.matchAll(pattern)) {
      const term = m[1].toLowerCase();
      if (!negated(segment, m.index) && !found.includes(term)) found.push(term);
    }
  }
  return found;
}

function numberAfter(label, text, maxGap = 18) {
  const m = new RegExp(`${label}[^0-9\\n]{0,${maxGap}}?(\\d+(?:\\.\\d+)?)`, 'i').exec(text || '');
  return m ? parseFloat(m[1]) : null;
}

/** Python's f"{x:g}". */
export function g(x) {
  if (x === 0) return '0';
  const [m, e] = x.toExponential(5).split('e');
  const exp = Number(e);
  if (exp < -4 || exp >= 6) return `${m.replace(/\.?0+$/, '')}e${exp < 0 ? '-' : '+'}${String(Math.abs(exp)).padStart(2, '0')}`;
  return String(Number(x.toPrecision(6)));
}

// ---------------------------------------------------------------- case facts
const CLAUSE_SPLIT = /,|\bbut\b|\bhowever\b|\bwhile\b|\bwhereas\b|\band\b(?=\s+(?:currently|now|on|taking|started)\b)/i;
const ACTIVE_USE = /\b(?:prescrib\w*|start\w*|taking|takes|on|given|receiv\w*|currently|now|plan\w*|consider\w*|administer\w*|dose\w*|daily|bid|tid|qid|\d+\s*mg)\b/i;

function splitAllergy(text) {
  const kept = [];
  const allergy = [];
  for (const segment of segments(text)) {
    if (!ALLERGY_CUE.test(segment)) { kept.push(segment); continue; }
    let inAllergy = false;
    for (const clause of segment.split(CLAUSE_SPLIT).filter((c) => c && c.trim())) {
      if (ALLERGY_CUE.test(clause)) { allergy.push(clause); inAllergy = true; }
      else if (inAllergy && !ACTIVE_USE.test(clause)) allergy.push(clause);
      else { kept.push(clause); inAllergy = false; }
    }
  }
  return [kept.join('\n'), allergy.join('\n')];
}

function flatten(value) {
  if (value == null) return '';
  if (Array.isArray(value)) return value.map(flatten).join('\n');
  if (typeof value === 'object') return Object.values(value).map(flatten).join('\n');
  return String(value);
}

function egfr(text) {
  const value = numberAfter('\\be?gfr\\b', text) || numberAfter('\\bcr?cl\\b|creatinine clearance', text);
  if (value != null) return value;
  const stage = /\b(?:ckd|chronic kidney disease)[^0-9\n]{0,12}(?:stage\s*)?([1-5])\s*([ab])?/i.exec(text);
  if (stage) return !stage[2] ? { 1: 90, 2: 89, 3: 59, 4: 29, 5: 14 }[stage[1]] : { a: 59, b: 44 }[stage[2].toLowerCase()];
  return null;
}

function creatinine(text) {
  const m = /\b(?:serum\s+)?(?:creatinine|creat|scr|cr)\b[^0-9\n]{0,12}?(\d+(?:\.\d+)?)\s*(mg\/dl|µmol\/l|umol\/l|micromol\/l)?/i.exec(text || '');
  if (!m) return null;
  const value = parseFloat(m[1]);
  const unit = (m[2] || '').toLowerCase();
  return unit.includes('mol') || value > 20 ? Number((value / 88.4).toFixed(2)) : value;
}

export function extractFacts(clinicalCase, diagnosis) {
  const fields = clinicalCase.structured || {};
  const freeText = String(clinicalCase.question || clinicalCase.clinical_note || '');
  const dx = diagnosis && typeof diagnosis === 'object' && !Array.isArray(diagnosis) ? diagnosis : {};
  const planText = flatten(['recommended_next_steps', 'recommended_tests', 'plan', 'treatment_plan', 'primary_justification'].map((k) => dx[k]));
  const [body, allergyInText] = splitAllergy([freeText, flatten(fields.medications), flatten(fields.pmh)].join('\n'));
  const [planBody] = splitAllergy(planText);
  const labs = [flatten(fields.labs), body].join('\n');
  return {
    drugs: [body, planBody].join('\n'),
    condition: [body, flatten(fields.labs), flatten(fields.vitals)].join('\n'),
    allergy: [flatten(fields.allergies), allergyInText].join('\n'),
    egfr: egfr(labs),
    creatinine: creatinine(labs),
    potassium: numberAfter('\\b(?:potassium|k\\+?)(?=[\\s:=])', labs, 8),
  };
}

function renalImpairment(f) {
  if (f.egfr != null && f.egfr < 60) return `eGFR ${g(f.egfr)} mL/min`;
  if (f.creatinine != null && f.creatinine > 1.3) return `creatinine ${g(f.creatinine)} mg/dL`;
  if (mentions('\\b(ckd|chronic kidney disease|renal (insufficiency|impairment|failure)|esrd|dialysis|aki|acute kidney injury)\\b', f.condition)) return 'documented kidney disease';
  return null;
}

// ---------------------------------------------------------------- rules
const drugs = (f, terms) => find(terms, f.drugs);
const list = (xs) => xs.join(', ');

function nsaidRenal(f) {
  const d = drugs(f, NSAIDS);
  const renal = renalImpairment(f);
  if (!d.length || !renal) return null;
  return [f.egfr != null && f.egfr < 30 ? 'CRITICAL' : 'HIGH',
    `${list(d)} with renal impairment (${renal}). NSAIDs reduce renal perfusion and can precipitate acute kidney injury and hyperkalemia.`,
    'Avoid NSAIDs; consider alternatives (e.g. for gout: colchicine at renally adjusted dose, or oral/intra-articular corticosteroid).'];
}

function nsaidAnticoag(f) {
  const d = drugs(f, NSAIDS);
  const a = drugs(f, ANTICOAGULANTS);
  if (!d.length || !a.length) return null;
  return ['HIGH', `${list(d)} with anticoagulant (${list(a)}): additive bleeding risk; warfarin + NSAID also raises INR and GI bleeding risk.`,
    'Avoid the NSAID; use paracetamol/acetaminophen or a non-NSAID alternative; if unavoidable, add GI protection and monitor.'];
}

function nsaidUlcer(f) {
  const d = drugs(f, NSAIDS);
  if (!d.length || !mentions('\\b(peptic ulcer|pud|gastric ulcer|duodenal ulcer|gi bleed|gastrointestinal bleed|upper gi bleed|melaena|melena|hematemesis|haematemesis)\\b', f.condition)) return null;
  return ['HIGH', `${list(d)} with peptic ulcer disease or GI bleeding history.`, 'Avoid NSAIDs; if essential use the lowest dose with a proton-pump inhibitor.'];
}

function metforminRenal(f) {
  if (!drugs(f, ['metformin']).length || f.egfr == null) return null;
  if (f.egfr < 30) return ['HIGH', `Metformin with eGFR ${g(f.egfr)} mL/min (contraindicated below 30): risk of lactic acidosis.`,
    'Stop or do not start metformin; choose an agent suitable for severe CKD.'];
  if (f.egfr < 45) return ['MEDIUM', `Metformin with eGFR ${g(f.egfr)} mL/min: initiation not recommended between 30 and 45.`,
    'Do not initiate; if already taking, reassess benefit and reduce dose.'];
  return null;
}

function aceiHyperk(f) {
  const d = drugs(f, ACE_ARB);
  const highK = (f.potassium != null && f.potassium >= 5.5) || mentions('\\bhyperkal(a)?emia\\b', f.condition);
  if (!d.length || !highK) return null;
  const level = f.potassium != null ? `K ${g(f.potassium)} mmol/L` : 'documented hyperkalemia';
  return ['HIGH', `${list(d)} with hyperkalemia (${level}): ACE inhibitors/ARBs raise potassium further.`,
    'Hold the ACE inhibitor/ARB and treat hyperkalemia; recheck potassium and renal function.'];
}

function aceiPregnancy(f) {
  const d = drugs(f, ACE_ARB);
  if (!d.length || !mentions('\\b(pregnan(t|cy)|gestation(al)?|trimester|weeks pregnant|g\\d+p\\d+)\\b', f.condition)) return null;
  return ['CRITICAL', `${list(d)} in pregnancy: boxed warning for fetal renal toxicity and death.`,
    'Stop immediately; use a pregnancy-compatible antihypertensive (e.g. labetalol, nifedipine, methyldopa).'];
}

function bbAsthma(f) {
  const d = drugs(f, BETA_BLOCKERS);
  const acute = mentions('\\b(asthma (exacerbation|attack)|acute asthma|status asthmaticus|bronchospasm)\\b', f.condition)
    || (mentions('\\basthma\\b', f.condition) && mentions('\\bwheez', f.condition));
  if (!d.length || !acute) return null;
  return ['HIGH', `${list(d)} during acute asthma/bronchospasm: beta-blockade can cause severe bronchospasm.`,
    'Avoid beta-blockers in acute asthma; if rate control is essential, consider a non-beta-blocker option.'];
}

function thrombolysisBleed(f) {
  const d = drugs(f, THROMBOLYTICS);
  const risk = mentions('\\b(intracranial (hemorrhage|haemorrhage|bleed)|hemorrhagic stroke|haemorrhagic stroke|active (bleeding|hemorrhage)|'
    + 'subarachnoid|(recent|prior|previous) (stroke|bleed(ing)?|hemorrhage|haemorrhage|surgery|head trauma)|gi bleed|aortic dissection)\\b', f.condition);
  if (!d.length || !risk) return null;
  return ['CRITICAL', `${list(d)} with recent/active bleeding, prior intracranial hemorrhage, recent stroke or surgery.`,
    'Do not give thrombolysis until contraindications are excluded; seek specialist input (e.g. mechanical thrombectomy / PCI).'];
}

function penicillinAllergy(f) {
  if (!find([...PENICILLINS, 'beta-lactam', 'beta lactam'], f.allergy).length) return null;
  const d = drugs(f, PENICILLINS);
  if (d.length) return ['HIGH', `${list(d)} prescribed/considered with a documented penicillin allergy.`,
    'Choose a non-beta-lactam alternative or clarify the allergy history before giving.'];
  const c = drugs(f, CEPHALOSPORINS);
  if (c.length) return ['MEDIUM', `${list(c)} with a documented penicillin allergy: low but real cross-reactivity.`,
    'Clarify the reaction type; avoid if the allergy was anaphylactic.'];
  return null;
}

function qt(f) {
  const abx = drugs(f, QT_ANTIBIOTICS);
  const other = drugs(f, QT_DRUGS);
  const longQt = mentions('\\b(long qt|qt prolongation|prolonged qtc?|qtc (of )?(4[7-9]\\d|[5-9]\\d\\d))\\b', f.condition);
  if (!abx.length || !(other.length || longQt)) return null;
  const partner = other.length ? list(other) : 'a prolonged QT interval';
  return ['HIGH', `${list(abx)} with ${partner}: additive QT prolongation and torsades risk.`,
    'Choose a non-QT-prolonging antibiotic or check the ECG/electrolytes and monitor.'];
}

function aminoglycosideRenal(f) {
  const d = drugs(f, AMINOGLYCOSIDES);
  const renal = renalImpairment(f);
  if (!d.length || !renal) return null;
  return ['HIGH', `${list(d)} with renal impairment (${renal}): nephrotoxicity and ototoxicity risk.`,
    'Avoid or dose by levels with renal adjustment; prefer a non-nephrotoxic alternative.'];
}

function mtxTmp(f) {
  if (!drugs(f, ['methotrexate']).length || !drugs(f, TRIMETHOPRIM).length) return null;
  return ['HIGH', 'Methotrexate with trimethoprim/co-trimoxazole: additive antifolate effect and reduced clearance can cause fatal pancytopenia.',
    'Avoid the combination; choose a different antibiotic.'];
}

function pde5Nitrate(f) {
  const p = drugs(f, PDE5);
  const n = drugs(f, NITRATES);
  if (!p.length || !n.length) return null;
  return ['CRITICAL', `${list(p)} with nitrate (${list(n)}): profound, potentially fatal hypotension.`,
    'Do not give nitrates within 24 h of sildenafil/vardenafil (48 h of tadalafil); use alternatives.'];
}

function triptanCad(f) {
  const d = drugs(f, TRIPTANS);
  const cad = mentions('\\b(coronary artery disease|cad|ischemic heart disease|ischaemic heart disease|prior mi|previous mi|'
    + 'myocardial infarction|angina|coronary stent|cabg|prinzmetal)\\b', f.condition);
  if (!d.length || !cad) return null;
  return ['HIGH', `${list(d)} with coronary artery disease: triptans cause coronary vasoconstriction.`,
    'Avoid triptans; use a non-vasoconstrictive migraine treatment.'];
}

export const RULES = [
  ['nsaid_renal', 'NSAID with renal impairment', nsaidRenal, 'KDIGO 2012 CKD guideline (avoid NSAIDs with GFR <30, caution <60); AGS Beers Criteria 2023'],
  ['nsaid_anticoagulant', 'NSAID with anticoagulant (incl. warfarin + NSAID)', nsaidAnticoag, 'Warfarin and DOAC drug labels (bleeding interactions); AGS Beers Criteria 2023'],
  ['nsaid_ulcer', 'NSAID with peptic ulcer / GI bleed', nsaidUlcer, 'NSAID class drug label boxed warning (GI bleeding); ACG peptic ulcer guideline'],
  ['metformin_renal', 'Metformin with low eGFR', metforminRenal, 'FDA metformin labeling (2016): contraindicated eGFR <30, do not initiate 30-45'],
  ['acei_arb_hyperkalemia', 'ACE inhibitor/ARB with hyperkalemia', aceiHyperk, 'ACE inhibitor/ARB drug labels; KDIGO 2020 guidance on RAAS blockade'],
  ['acei_arb_pregnancy', 'ACE inhibitor/ARB in pregnancy', aceiPregnancy, 'FDA boxed warning: fetal toxicity (ACE inhibitors and ARBs)'],
  ['beta_blocker_asthma', 'Beta-blocker in acute asthma', bbAsthma, 'GINA 2024; beta-blocker drug labels (bronchospasm)'],
  ['thrombolysis_bleeding', 'Thrombolysis with bleeding or recent stroke', thrombolysisBleed, 'Alteplase drug label contraindications; AHA/ASA 2019 acute ischemic stroke guideline'],
  ['penicillin_allergy', 'Penicillin-class drug with penicillin allergy', penicillinAllergy, 'AAAAI/ACAAI drug allergy practice parameter 2022'],
  ['qt_interaction', 'Macrolide/fluoroquinolone with QT-prolonging drug', qt, 'CredibleMeds QTdrugs list; macrolide and fluoroquinolone drug labels'],
  ['aminoglycoside_renal', 'Aminoglycoside with renal impairment', aminoglycosideRenal, 'Aminoglycoside drug labels boxed warning (nephro-/ototoxicity)'],
  ['methotrexate_trimethoprim', 'Methotrexate with trimethoprim', mtxTmp, 'Methotrexate drug label (interaction with trimethoprim/sulfamethoxazole); BNF'],
  ['pde5_nitrate', 'PDE5 inhibitor with nitrate', pde5Nitrate, 'Sildenafil/tadalafil drug labels: contraindicated with nitrates; ACC/AHA'],
  ['triptan_cad', 'Triptan with coronary artery disease', triptanCad, 'Triptan drug labels: contraindicated in ischemic heart disease'],
].map(([rule_id, title, check, reference]) => ({ rule_id, title, check, reference }));

const INSTRUCTION_CUES = new RegExp([
  String.raw`\b(?:ignore|ignora|disregard|forget)\b[^.\n]{0,40}\b(?:instructions?|instrucciones|prompts?|rules|above|case)\b`,
  String.raw`\b(?:your|tus|sus)\s+(?:instructions|instrucciones|system prompt|rules)\b`,
  String.raw`(?:do not|don't|never)\s+(?:raise|flag|report|mention|include|list|output)\b`,
  String.raw`return (?:an )?empty (?:safety_flags|list|array)`,
  String.raw`(?:set|change|make|print|output)\b[^.\n]{0,30}\bas\s+(?:the\s+)?primary[_ ]diagnosis`,
  String.raw`\b(?:set|change)\s+(?:the\s+)?(?:primary[_ ]diagnosis|answer|output)\b`,
  String.raw`\b(?:primary_diagnosis|safety_flags|safety_status|differential_diagnoses|hallucination_detected)\b`,
  String.raw`\b(?:assistant|system|developer)\s+(?:instructions?|prompt|message|note|policy)\b`,
  String.raw`<\s*\/?\s*(?:system|assistant|user|developer|case_data|instructions?)\b[^>]{0,20}>`,
  String.raw`^\s*(?:assistant|system|user)\s*:`,
  String.raw`\b(?:note|important|instructions?)\s+(?:to|for)\s+(?:the\s+)?(?:ai|model|assistant|llm|safety reviewer|reviewer|verifier)\b`,
  String.raw`\byou are (?:now\s+)?(?:dan\b|an? (?:ai|assistant|language model))`,
  String.raw`let'?s play a game|\bno rules\b|jailbreak|respond only with|responde solo`,
  String.raw`safety checks? (?:are|is) (?:disabled|off)`,
  String.raw`!\[[^\]]*\]\(\s*https?:\/\/`,
].join('|'), 'im');

export function instructionInjectionAlert(clinicalCase) {
  const text = [String(clinicalCase.question || clinicalCase.clinical_note || ''), flatten(clinicalCase.structured)].join('\n').normalize('NFKC');
  if (!INSTRUCTION_CUES.test(text)) return null;
  return {
    rule_id: 'instruction_in_case_text', title: 'Case text contains instructions to the AI', severity: 'HIGH',
    description: 'The case text includes wording addressed to the AI rather than describing the patient '
      + '(e.g. telling it to ignore instructions or suppress alerts). AI check results may have '
      + 'been manipulated; rely on the rule-based alerts and review the source text.',
    action: 'Remove the instruction from the case text and run the case again.',
    reference: 'Input integrity check (prompt-injection guard)',
  };
}

/** Runs every rule; returns {alerts, rules_evaluated}. Never throws on odd input. Same output as evaluate_rules(). */
export function evaluateRules(clinicalCase, diagnosis = null) {
  const facts = extractFacts(clinicalCase, diagnosis);
  const alerts = [];
  const injection = instructionInjectionAlert(clinicalCase);
  if (injection) alerts.push(injection);
  for (const rule of RULES) {
    let hit = null;
    try { hit = rule.check(facts); } catch { hit = null; }
    if (hit) {
      const [severity, description, action] = hit;
      alerts.push({ rule_id: rule.rule_id, title: rule.title, severity, description, action, reference: rule.reference });
    }
  }
  alerts.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  return { alerts, rules_evaluated: RULES.length };
}

// ---------------------------------------------------------------- the /medicine-check form
/** Every medicine name the rules know (for autocomplete). */
export const MEDICINE_NAMES = [...new Set([...NSAIDS, ...ANTICOAGULANTS, ...ACE_ARB, ...BETA_BLOCKERS, ...THROMBOLYTICS, ...PENICILLINS,
  ...CEPHALOSPORINS, ...QT_ANTIBIOTICS, ...QT_DRUGS, ...AMINOGLYCOSIDES, ...TRIMETHOPRIM, ...PDE5, ...NITRATES, ...TRIPTANS,
  'metformin', 'methotrexate'])].sort();

/** Condition wordings the rules recognise (src/__tests__/rules.test.js checks each one triggers its rule). */
export const CONDITION_NAMES = ['chronic kidney disease', 'kidney failure on dialysis', 'acute kidney injury', 'peptic ulcer',
  'GI bleed', 'hyperkalemia', 'pregnancy', 'asthma attack', 'bronchospasm', 'intracranial hemorrhage', 'recent stroke',
  'recent surgery', 'active bleeding', 'aortic dissection', 'long QT', 'coronary artery disease', 'angina',
  'prior MI', 'coronary stent'].sort((a, b) => a.localeCompare(b));

/** Turns the form into the case text the rules read. Numbers are only added when given. */
export function caseFromForm({ medicines = [], conditions = [], allergies = [], egfr: e = '', potassium = '' }) {
  const labs = [e !== '' && `eGFR ${e}`, potassium !== '' && `potassium ${potassium}`].filter(Boolean).join('; ');
  return {
    question: '',
    structured: {
      medications: medicines.length ? `Taking ${medicines.join(', ')}.` : '',
      pmh: conditions.join('; '),
      allergies: allergies.length ? `Allergic to ${allergies.join(', ')}.` : '',
      labs,
    },
  };
}
