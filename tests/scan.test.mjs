import test from 'node:test';
import assert from 'node:assert/strict';
import { maskIdentifiers } from '../src/redact.js';
import { analyzePaper, findScam } from '../src/paper.js';
import { samplePapers } from '../src/samples.js';

test('hides Aadhaar, account and phone numbers but keeps the last four digits', () => {
  const r = maskIdentifiers('Aadhaar: 4821 7730 9154\nBank A/c No: 30219876543\nMobile: +91 98765 43210 or 9123456780');
  assert.equal(r.count, 4);
  assert.match(r.text, /Aadhaar: XXXX XXXX 9154/);
  assert.match(r.text, /A\/c No: XXXXXXX6543/);
  assert.match(r.text, /XXXXXX3210/);
  assert.doesNotMatch(r.text, /4821|30219876|98765|91234/);
});

test('leaves dates, amounts, medicine doses and references alone', () => {
  const text = 'Date: 16/11/2026. Ref No: NSAP/RMP/2291. Rs 20,000. Tab X 1-0-1 x 30 days. 2026-12-01';
  assert.deepEqual(maskIdentifiers(text), { text, count: 0 });
});

test('masking every sample keeps the reader working', () => {
  for (const p of samplePapers('2026-11-23')) {
    const before = analyzePaper(p.text, { today: '2026-11-23' });
    const after = analyzePaper(maskIdentifiers(p.text).text, { today: '2026-11-23' });
    assert.equal(after.type, before.type, p.id);
    assert.equal(after.deadline?.iso, before.deadline?.iso, p.id);
  }
});

test('digital arrest threats are flagged as high risk', () => {
  const r = findScam('This is the CBI. A parcel in your name has drugs. You are under digital arrest. Stay on video call with the officer.');
  assert.equal(r.level, 'high');
  assert.ok(r.signals.some((s) => s.kind === 'arrest'));
  assert.equal(findScam('आप डिजिटल अरेस्ट में हैं।').level, 'high');
  assert.equal(findScam('Your pension application was received by the office.').level, 'none');
});

test('a sentence wrapped across lines, as in a scan, is read whole', () => {
  const a = analyzePaper('Date: 20/11/2026\nYour application for Widow Pension is rejected because\nthe death certificate of your husband is not attached.\nYou may submit the death certificate\nwithin 30 days of this letter.', { today: '2026-11-23' });
  assert.match(a.reason.text, /because\nthe death certificate of your husband is not attached\.$/);
  assert.deepEqual(a.needs.map((n) => n.id), ['deathCert']);
  assert.equal(a.deadline.iso, '2026-12-20');
});
