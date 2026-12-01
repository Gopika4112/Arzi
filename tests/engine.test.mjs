import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, SCHEMES, DOCS, AGE_BANDS } from '../src/data.js';
import { evalCond, assess, activeResults, nextQuestion, pendingQuestions, docPlan, nextAction, moneySummary, addDays, toISO } from '../src/engine.js';
import { buildLetter, LETTER_NAMES } from '../src/letters.js';

const age = (n) => ({ lo: n, hi: n });
const of = (answers, id) => assess(answers).find((r) => r.scheme.id === id);
const ago = (n) => addDays(toISO(), -n);

function interview(person) {
  const answers = {};
  const asked = [];
  for (let q; (q = nextQuestion(answers)); ) { asked.push(q.id); answers[q.id] = person[q.id] ?? 'dk'; }
  return { answers, asked };
}

test('age boundaries are inclusive', () => {
  const cond = { q: 'age', min: 60, max: 120 };
  assert.equal(evalCond(cond, { age: age(59) }), 'fail');
  assert.equal(evalCond(cond, { age: age(60) }), 'pass');
  assert.equal(evalCond(cond, { age: { lo: 40, hi: 60 } }), 'unknown');
  assert.equal(evalCond(cond, { age: 'dk' }), 'unknown');
  assert.equal(evalCond(cond, {}), 'pending');
});

test('a widow in her sixties is led to the higher pension, with old age as the alternative', () => {
  const a = { age: { lo: 60, hi: 69 }, gender: 'woman', widowed: 'yes', bpl: 'card', disability: 'none', breadwinner: 'no' };
  assert.equal(of(a, 'ignwps').status, 'likely');
  assert.equal(of(a, 'ignwps').alternativeTo, null);
  assert.equal(of(a, 'ignoaps').alternativeTo, 'ignwps');
  assert.deepEqual(moneySummary(assess(a)), { yearly: 3600, once: 0 });
});

test('uncertainty gives "check", never a false yes or no', () => {
  const r = of({ age: age(65), bpl: 'nocard' }, 'ignoaps');
  assert.equal(r.status, 'check');
  assert.equal(of({ age: age(65), bpl: 'no' }, 'ignoaps').status, 'no');
  assert.equal(of({ age: 'dk', bpl: 'card' }, 'ignoaps').status, 'check');
});

test('pension amount rises at 80', () => {
  assert.equal(of({ age: age(79), bpl: 'card' }, 'ignoaps').amount, 200);
  assert.equal(of({ age: age(80), bpl: 'card' }, 'ignoaps').amount, 500);
});

test('the interview skips questions that cannot matter', () => {
  const { asked } = interview({ age: age(30), gender: 'other', bpl: 'no', disability: 'none', breadwinner: 'no', unorganised: 'no' });
  assert.ok(!asked.includes('widowed'));
  assert.ok(!asked.includes('pregnant'));
  assert.ok(!asked.includes('income15k'));
  const senior = interview({ age: age(75), gender: 'other', bpl: 'no', disability: 'none', breadwinner: 'no' });
  assert.ok(!senior.asked.includes('unorganised'));
  assert.equal(of(senior.answers, 'vayvandana').status, 'likely');
});

test('every interview finishes, even if every answer is unknown', () => {
  const { answers } = interview({});
  assert.equal(pendingQuestions(answers).length, 0);
  assert.ok(assess(answers).every((r) => r.status === 'check'));
});

test('document plan respects prerequisites and covers all gaps', () => {
  const schemes = SCHEMES.filter((s) => ['eshram', 'pmsym'].includes(s.id));
  const plan = docPlan(schemes, {});
  const order = plan.steps.map((s) => s.doc);
  assert.equal(order[0], 'aadhaar');
  assert.deepEqual([...order].sort(), ['aadhaar', 'bank', 'mobile']);
  assert.deepEqual([...plan.steps.at(-1).unlocks].sort(), ['eshram', 'pmsym']);
});

test('document plan reports schemes already ready', () => {
  const plan = docPlan([SCHEMES.find((s) => s.id === 'vayvandana')], { aadhaar: true });
  assert.deepEqual(plan, { ready: ['vayvandana'], steps: [] });
});

test('follow-up ladder moves from waiting to reminder to escalation', () => {
  const at = (n) => nextAction({ stage: 'submitted', submittedOn: ago(n) });
  assert.equal(at(29).code, 'wait');
  assert.equal(at(30).code, 'remind');
  assert.equal(at(45).code, 'escalate');
  assert.ok(at(45).letters.includes('rti'));
  assert.equal(nextAction({ stage: 'paid' }).code, 'done');
  assert.equal(nextAction({ stage: 'prep' }, ['bank']).code, 'getDocs');
  assert.equal(nextAction({ stage: 'prep' }, []).code, 'planVisit');
});

test('letters fill in known facts and leave blanks for the rest', () => {
  const scheme = SCHEMES[0];
  for (const lang of ['en', 'hi']) for (const kind of Object.keys(LETTER_NAMES)) {
    const text = buildLetter(kind, { person: { name: 'Test Name' }, scheme, app: { receipt: 'R-1', submittedOn: '2026-10-01' }, docNames: ['A'], lang, today: '2026-11-19' });
    assert.ok(text.includes('Test Name'), `${kind} ${lang}`);
    assert.ok(!text.includes('undefined'), `${kind} ${lang}`);
    assert.ok(text.includes('____'), `${kind} ${lang}`);
  }
});

test('data is consistent and fully bilingual', () => {
  const ids = new Map(QUESTIONS.map((q) => [q.id, q]));
  const both = (o, where) => assert.ok(o?.en && o?.hi, `missing translation: ${where}`);
  for (const q of QUESTIONS) {
    both(q.text, q.id);
    q.options?.forEach((o) => both(o.l, `${q.id}.${o.v}`));
  }
  AGE_BANDS.forEach((b) => both(b.l, 'band'));
  for (const [id, d] of Object.entries(DOCS)) {
    both(d.name, id); both(d.how, id);
    d.requires.forEach((r) => assert.ok(DOCS[r], `${id} requires ${r}`));
  }
  for (const s of SCHEMES) {
    for (const k of ['name', 'office', 'note', 'script']) both(s[k], `${s.id}.${k}`);
    assert.match(s.source, /^https:\/\//);
    s.docs.forEach((d) => assert.ok(DOCS[d], `${s.id} doc ${d}`));
    for (const c of s.all) {
      both(c.why, s.id);
      const q = ids.get(c.q);
      assert.ok(q, `${s.id} uses ${c.q}`);
      if (q.options) [...c.pass, ...(c.maybe ?? [])].forEach((v) => assert.ok(q.options.some((o) => o.v === v), `${s.id}: ${c.q}=${v}`));
    }
  }
});

test('active results exclude alternatives', () => {
  const a = { age: age(82), gender: 'woman', widowed: 'yes', bpl: 'card', disability: 'none', breadwinner: 'no' };
  assert.deepEqual(activeResults(assess(a)).map((r) => r.scheme.id), ['ignwps', 'vayvandana']);
});
