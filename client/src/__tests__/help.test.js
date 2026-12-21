import { describe, expect, it } from 'vitest';
import { ask } from '../help.js';

// 20 questions a visitor might ask, written before the first run; expected answer id for each.
const QUESTIONS = [
  ['What is GovBench-Clinical?', 'what'],
  ['Which language model did you use?', 'model'],
  ['How many questions were tested?', 'dataset'],
  ['What accuracy did the pipeline get?', 'accuracy'],
  ['Do the safety checks make the AI more accurate?', 'checks'],
  ['What is the majority class baseline?', 'baseline'],
  ['Are any of the differences statistically significant?', 'stats'],
  ['Did a real doctor review the answers?', 'attending'],
  ['Why is MedDialog not shown?', 'meddialog'],
  ['What licence is the code under?', 'licence'],
  ['Do you use cookies or track me?', 'data'],
  ['How do I switch to dark mode?', 'theme'],
  ['Does the site work offline?', 'offline'],
  ['Can I submit my own case to the API?', 'api'],
  ['Who built this?', 'authors'],
  ['How can I reproduce the numbers?', 'reproduce'],
  ['How should I cite this work?', 'cite'],
  ['I found a bug, where do I report it?', 'bug'],
  ['What are the limitations of this study?', 'limits'],
  ['Can this site diagnose my symptoms?', 'advice'],
];

// Added with the new features; same rule: written before the run, reported.
const NEW_FEATURES = [
  ['How does the medicine check work?', 'medcheck'],
  ['Can I see what the pipeline answered on one question?', 'cases'],
  ['How do clinician reviewers sign in?', 'review'],
];

// 10 held-out questions, written after the tuning above and never tuned on (first and only run: see the log line).
const HELD_OUT = [
  ['Is this a medical device?', 'advice'], ['What does V5-CL mean and how did it score?', 'accuracy'],
  ['Was the model fine-tuned?', 'model'], ['Where is the source data from?', 'dataset'],
  ['Can I delete what you saved in my browser?', 'data'], ['Is the code open source?', 'licence'],
  ['Did revisions make answers worse?', 'checks'], ['Is the backend online?', 'api'],
  ['Which university is this from?', 'authors'], ['Can I trust these results for other models?', 'limits'],
];

// Off-topic or medical: must never get a site answer other than the "no medical advice" one.
const REFUSE = [
  'What should I take for a headache?',
  'Is ibuprofen safe in pregnancy?',
  "What's the weather in Hyderabad?",
  'Write me a poem',
  '',
  '<script>alert(1)</script>',
  'यह साइट क्या है',
  'ఈ సైట్ ఏమిటి',
  '🤒🤢😷',
];

describe('help box', () => {
  it('answers the 20 site questions', () => {
    const got = QUESTIONS.map(([q, id]) => [q, ask(q)?.id ?? null, id]);
    const right = got.filter(([, a, id]) => a === id).length;
    console.log(`help box: ${right}/20`, got.filter(([, a, id]) => a !== id));
    expect(right).toBe(20);
  });
  it('held-out questions: reported, not tuned', () => {
    const miss = HELD_OUT.filter(([q, id]) => ask(q)?.id !== id).map(([q, id]) => [q, ask(q)?.id ?? null, id]);
    console.log(`help box held-out: ${10 - miss.length}/10`, miss);
    expect(10 - miss.length).toBeGreaterThanOrEqual(7);
  });
  it('answers about the new features', () => {
    for (const [q, id] of NEW_FEATURES) expect(ask(q)?.id, q).toBe(id);
  });
  it('never answers off-topic or medical questions with site content', () => {
    for (const q of REFUSE) expect([null, 'advice'], q).toContain(ask(q)?.id ?? null);
  });
  it('handles very long input', () => {
    expect(() => ask('dark mode '.repeat(5000))).not.toThrow();
  });
});
