import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzePaper, findDates, findMeds, findScam, proposeChanges, applyChanges } from '../src/paper.js';
import { parseStory } from '../src/intake.js';
import { samplePapers, sampleCases, SAMPLE_NAMES, SAMPLE_STORY } from '../src/samples.js';
import { community, todayQueue, toICS, timeline, caseStatus } from '../src/insights.js';
import { addDays } from '../src/engine.js';
import { pendingQuestions, nextAction } from '../src/engine.js';
import { DOCS } from '../src/data.js';

const today = '2026-11-19';
const papers = Object.fromEntries(samplePapers(today).map((p) => [p.id, p.text]));
const read = (id) => analyzePaper(papers[id], { today });
const exact = (text, s) => assert.equal(text.slice(s.start, s.end), s.text);

test('reads dates in numeric, English and Hindi forms, and rejects impossible ones', () => {
  assert.deepEqual(findDates('12/01/2027, 3 March 2027, March 4, 2027, 5 जनवरी 2027, 31/02/2027').map((d) => d.iso), ['2027-01-12', '2027-03-03', '2027-03-04', '2027-01-05']);
  assert.equal(findDates('Tab X 1-0-1').length, 0);
});

test('rejection letter: reason, documents, reference and deadline from the letter date', () => {
  const a = read('rejection');
  assert.equal(a.type, 'rejection');
  assert.equal(a.scheme.id, 'ignwps');
  assert.equal(a.ref.value, 'NSAP/RMP/2291');
  assert.match(a.reason.text, /because the death certificate/);
  assert.deepEqual(a.needs.map((n) => n.id), ['deathCert', 'ageProof']);
  assert.equal(a.deadline.iso, addDays(addDays(today, -3), 30));
  assert.equal(a.deadline.basis, 'letter');
});

test('Hindi notice is understood, and अस्वीकृत is never read as स्वीकृत', () => {
  const a = read('hindi');
  assert.equal(a.type, 'missing');
  assert.equal(a.scheme.id, 'ignoaps');
  assert.deepEqual(a.needs.map((n) => n.id), ['aadhaar', 'bank']);
  assert.equal(a.deadline.iso, addDays(addDays(today, -2), 15));
  assert.equal(analyzePaper('आपका आवेदन अस्वीकृत किया गया।', { today }).type, 'rejection');
  assert.equal(analyzePaper('Your application has not been approved.', { today }).type, 'rejection');
  assert.equal(analyzePaper('Your application is approved.', { today }).type, 'approval');
});

test('discharge sheet: copies medicines, follow-up and warning signs', () => {
  const a = read('discharge');
  assert.equal(a.type, 'medical');
  assert.deepEqual(a.meds.map((m) => [m.name, m.morning, m.noon, m.night, m.days]), [['Metformin 500 mg', 1, 0, 1, 30], ['Amlodipine 5 mg', 1, 0, 0, 30], ['Lactulose 15 ml', 0, 0, 1, 7]]);
  assert.equal(a.meds[0].food, 'after');
  assert.equal(a.deadline.kind, 'followup');
  assert.equal(a.warnings.length, 1);
});

test('medicine lines that cannot be read are counted, never guessed', () => {
  const r = findMeds('Tab Paracetamol 500 mg 1-1-1\nTab Unknown twice daily\nCap Other SOS');
  assert.equal(r.meds.length, 1);
  assert.equal(r.unread, 2);
});

test('scam message is flagged and adds nothing to the case', () => {
  const a = read('scam');
  assert.equal(a.scam.level, 'high');
  assert.deepEqual(a.scam.signals.map((s) => s.kind).sort(), ['fee', 'link', 'payment', 'secret', 'threat']);
  assert.deepEqual(proposeChanges(a, { apps: {}, docs: {} }), []);
  assert.equal(findScam('Please visit the office with your documents.').level, 'none');
});

test('every finding points to the exact words in the paper', () => {
  for (const [id, text] of Object.entries(papers)) {
    const a = analyzePaper(text, { today });
    [a.evidence, a.reason, a.issuer, a.ref?.span, a.scheme?.span, ...a.deadlines.map((d) => d.span), ...a.needs.map((n) => n.span), ...a.amounts.map((n) => n.span), ...a.meds.map((m) => m.span), ...a.scam.signals.map((s) => s.span)]
      .filter(Boolean).forEach((s) => exact(text, s), id);
  }
});

test('a paper updates the matching application only after applying', () => {
  const c = sampleCases(today)[0];
  const a = read('rejection');
  const changes = proposeChanges(a, c);
  assert.equal(c.apps.ignwps.stage, 'submitted');
  assert.deepEqual(changes.find((x) => x.kind === 'needs').have, ['ageProof']);
  const paper = { id: 'p1' };
  applyChanges(c, paper, a, changes, today);
  assert.equal(c.apps.ignwps.stage, 'rejected');
  assert.equal(c.deadlines.length, 1);
  assert.ok(nextAction(c.apps.ignwps).letters.includes('reply'));
  applyChanges(c, paper, a, changes, today);
  assert.equal(c.deadlines.length, 1);
});

test('matches by receipt number when the paper names no scheme', () => {
  const c = sampleCases(today)[1];
  const a = analyzePaper('Application No: SAMPLE-1042 is approved.', { today });
  assert.equal(proposeChanges(a, c)[0].sid, 'ignoaps');
});

test('a plain description fills answers and documents, with the words it used', () => {
  const r = parseStory(SAMPLE_STORY.en);
  assert.deepEqual(r.answers.age, { lo: 60, hi: 70 });
  assert.equal(r.answers.widowed, 'yes');
  assert.equal(r.answers.gender, 'woman');
  assert.equal(r.answers.breadwinner, 'yes1859');
  assert.equal(r.answers.bpl, 'card');
  assert.deepEqual(r.docs, { bplProof: true, aadhaar: true, bank: false });
  assert.equal(new Set(r.heard.map((h) => h.words)).size, r.heard.length);
  assert.ok(r.heard.every((h) => !/[.,]$/.test(h.words)));
  const hi = parseStory(SAMPLE_STORY.hi);
  assert.equal(hi.answers.widowed, 'yes');
  assert.deepEqual(hi.answers.age, { lo: 60, hi: 70 });
  assert.equal(hi.docs.bank, false);
});

test('the description does not confuse other people or past years', () => {
  const r = parseStory('Her son is 30 years old. She moved here 12 years ago. She is 45 years old and has no disability.');
  assert.deepEqual(r.answers.age, { lo: 45, hi: 45 });
  assert.equal(r.answers.disability, 'none');
  assert.equal(parseStory('He earns 9000 a month as a construction labourer.').answers.income15k, 'yes');
});

test('sample people are complete, and the community view finds patterns', () => {
  const cases = sampleCases(today);
  assert.deepEqual(Object.keys(SAMPLE_NAMES).sort(), cases.map((c) => c.sample).sort());
  cases.forEach((c) => assert.equal(pendingQuestions(c.answers).length, 0, c.sample));
  const now = new Date(`${today}T12:00:00`);
  const stats = community(cases, now);
  assert.equal(stats.blockers[0].doc in DOCS, true);
  assert.equal(stats.offices[0].office, 'Block Office, Sitapur');
  assert.equal(stats.offices[0].count, 2);
  assert.equal(stats.funnel.received, 1);
  assert.ok(todayQueue(cases, now).length >= 2);
  assert.ok(caseStatus(cases[0], now).items.length >= 1);
  assert.ok(timeline(cases[0]).some((e) => e.kind === 'filed'));
});

test('calendar export is valid and escapes text', () => {
  const ics = toICS([{ id: 'a', iso: '2026-12-01', title: 'Reply, today; now' }], new Date('2026-11-19T00:00:00Z'));
  assert.match(ics, /DTSTART;VALUE=DATE:20261201/);
  assert.ok(ics.includes(String.raw`SUMMARY:Reply\, today\; now`));
  assert.match(ics, /TRIGGER:-P1D/);
});
