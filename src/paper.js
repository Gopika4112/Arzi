// Reads text from any paper using inspectable rules. Nothing leaves the device, and every
// finding keeps the exact place in the text it came from, so a person can check it.
import { addDays, daysBetween, toISO } from './engine.js';

const span = (text, start, end) => ({ start, end, text: text.slice(start, end) });
const all = (re, text) => [...text.matchAll(re)];

export function sentences(text) {
  const parts = all(/[^\n]+?(?:[.।!?](?=\s|$)|$)/gm, text).map((m) => {
    const lead = m[0].length - m[0].trimStart().length;
    return { start: m.index + lead, end: m.index + m[0].trimEnd().length };
  }).filter((s) => s.end > s.start);
  // Scanned letters wrap lines mid-sentence. Rejoin a line that continues in lower case.
  const merged = [];
  for (const p of parts) {
    const prev = merged.at(-1);
    if (prev && /^\s*\n\s*$/.test(text.slice(prev.end, p.start)) && !/[.।!?:]$/.test(text.slice(prev.start, prev.end)) && /^[a-z]/.test(text[p.start])) prev.end = p.end;
    else merged.push({ ...p });
  }
  return merged.map((p) => span(text, p.start, p.end));
}

const EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const HI_MONTHS = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
const EN_MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

function makeISO(d, m, y) {
  const year = y < 100 ? 2000 + y : y;
  const date = new Date(year, m - 1, d);
  return date.getMonth() === m - 1 && date.getDate() === d ? toISO(date) : null;
}

export function findDates(text) {
  const out = [];
  const add = (m, d, mo, y) => { const iso = makeISO(+d, mo, +y); if (iso) out.push({ iso, ...span(text, m.index, m.index + m[0].length) }); };
  for (const m of all(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/g, text)) add(m, m[1], +m[2], m[3]);
  for (const m of all(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${EN_MONTH}\\.?,?\\s+(\\d{4})\\b`, 'gi'), text)) add(m, m[1], EN_MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, m[3]);
  for (const m of all(new RegExp(`\\b${EN_MONTH}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'gi'), text)) add(m, m[2], EN_MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, m[3]);
  for (const m of all(new RegExp(`(\\d{1,2})\\s+(${HI_MONTHS.join('|')}|फरवरी)\\s*,?\\s*(\\d{4})`, 'g'), text)) add(m, m[1], m[2] === 'फरवरी' ? 2 : HI_MONTHS.indexOf(m[2]) + 1, m[3]);
  return out.sort((a, b) => a.start - b.start);
}

function dateRole(text, d) {
  const lineStart = text.lastIndexOf('\n', d.start) + 1;
  const before = text.slice(Math.max(lineStart, d.start - 50), d.start);
  const after = text.slice(d.end, d.end + 18);
  if (/\b(appear|hearing|interview|verification|present yourself)\b/i.test(before) || /उपस्थित|सुनवाई/.test(before + after)) return 'appear';
  if (/\b(review|follow[- ]?up|next visit)\b/i.test(before) || /दोबारा|अगली जाँच/.test(before + after)) return 'followup';
  if (/\b(last date|on or before|before|by|due|deadline|not later than|no later than|until|till|expires?)\b[^.\n]{0,28}$/i.test(before) || /अंतिम तिथि/.test(before) || /^\s*(तक|से पहले)/.test(after)) return 'act';
  if (/\b(date|dated)(\s+of\s+(issue|discharge))?\s*[:-]?\s*$/i.test(before) || /(दिनांक|तिथि)\s*[:-]?\s*$/.test(before)) return 'letter';
  return 'other';
}

const TYPE_RULES = [
  ['rejection', 3, /\brejected\b|\brejection\b|\bnot (?:been )?(?:approved|accepted|sanctioned)\b|\bineligible\b|\bnot eligible\b|अस्वीकृत|अस्वीकार|ख़ारिज|खारिज|निरस्त/gi],
  ['housing', 3, /\bevict\w*|\bvacate\b|\brent arrears\b|मकान ख़ाली|मकान खाली|बेदख़ल|बेदखल/gi],
  ['medical', 2, /\bdischarge\b|\bdiagnosis\b|\bprescription\b|\bOPD\b|\bhospital\b|अस्पताल|डिस्चार्ज/gi],
  ['education', 2, /\bscholarship\b|\badmission\b|\bschool\b|\bcollege\b|छात्रवृत्ति|प्रवेश|विद्यालय/gi],
  ['hearing', 2, /\bhearing\b|\bsummon\w*|\bappear (?:before|in person|on)\b|सुनवाई|उपस्थित हों/gi],
  ['missing', 2, /\bnot (?:attached|enclosed|submitted)\b|\bmissing\b|\bincomplete\b|\bdeficien\w+|\bplease (?:submit|furnish|provide)\b|संलग्न नहीं|अपूर्ण|अधूरा|जमा करें|प्रस्तुत करें/gi],
  ['approval', 2, /(?<!not )(?<!not been )\b(?:approved|sanctioned)\b|(?<!अ)स्वीकृत|मंज़ूर|मंजूर/gi],
  ['payment', 2, /\bcredited\b|\bdisbursed\b|\bpayment (?:has been )?released\b|भुगतान कर दिया|राशि जमा कर दी/gi],
  ['debt', 2, /\boverdue\b|\boutstanding\b|\brecovery\b|\bEMI\b|बकाया|वसूली/gi],
];

const DOC_RULES = {
  deathCert: /death certificate|मृत्यु प्रमाण/i, aadhaar: /aadhaar|aadhar|आधार/i, bank: /bank (?:account|passbook|details)|passbook|बैंक|पासबुक/i,
  ageProof: /proof of age|age proof|birth certificate|आयु प्रमाण|उम्र का प्रमाण|जन्म प्रमाण/i, bplProof: /\bBPL\b|below poverty|ration card|बीपीएल|राशन कार्ड/i,
  photo: /\bphoto(?:graph)?s?\b|फ़ोटो|फोटो/i, disabilityCert: /disability certificate|\bUDID\b|दिव्यांग(?:ता)? प्रमाण/i, mcpCard: /\bMCP\b|mother and child protection/i,
  incomeCert: /income certificate|आय प्रमाण/i, marksheet: /mark ?sheet|अंक ?पत्र/i,
};
const NEED_CUE = /attach|enclos|submit|missing|required|furnish|provide|bring|संलग्न|जमा|आवश्यक|लाएँ|प्रस्तुत/i;

const SCHEME_RULES = {
  ignwps: /widow pension|IGNWPS|विधवा पेंशन/i, ignoaps: /old age pension|IGNOAPS|वृद्धावस्था पेंशन/i, igndps: /disability pension|IGNDPS|दिव्यांग पेंशन/i,
  nfbs: /family benefit|NFBS|पारिवारिक लाभ/i, pmmvy: /matru vandana|maternity benefit|PMMVY|मातृ वंदना|मातृत्व लाभ/i, vayvandana: /vay vandana|वय वंदना/i,
  eshram: /e-?shram|ई-श्रम/i, pmsym: /PM-?SYM|shram yogi|श्रम योगी/i,
};

const SCAM_RULES = [
  ['secret', 3, /\b(?:share|send|tell|give|enter)\b[^.\n]{0,30}\b(?:OTP|PIN|CVV|password)\b|\bOTP\b[^.\n]{0,25}\b(?:share|send)\b|(?:OTP|पिन|ओटीपी)[^।\n]{0,25}(?:बताएँ|बताएं|भेजें|दें)/gi],
  ['fee', 2, /\b(?:processing|release|registration|activation|verification)\s+(?:fee|charge)s?\b|\bpay\b[^.\n]{0,30}(?:₹|Rs\.?\s*\d|\bfee\b)[^.\n]{0,30}(?:release|receive|continue|unblock|activate)|(?:शुल्क|फीस)[^।\n]{0,25}(?:भेजें|जमा करें)/gi],
  ['threat', 1, /\bwill be (?:blocked|stopped|cancelled|suspended)\b|\b(?:within|in) \d+ (?:hours?|minutes?)\b|\btoday only\b|बंद हो जाएगी|बंद कर दी जाएगी/gi],
  ['payment', 2, /\b[\w.-]+@(?:upi|ybl|oksbi|okaxis|okhdfcbank|okicici|paytm|ibl|axl)\b/gi],
  ['link', 2, /\b(?:bit\.ly|tinyurl\.com|t\.me)\/\S+|https?:\/\/\S+\.(?:xyz|top|click|live|icu)\S*/gi],
  ['arrest', 3, /\bdigital arrest\b|\barrest warrant\b|\bmoney laundering\b|\b(?:CBI|narcotics|customs|crime branch)\b[^.\n]{0,60}\b(?:case|parcel|warrant|arrest|investigation)\b|\bvideo call\b[^.\n]{0,40}\b(?:police|officer|CBI)\b|डिजिटल अरेस्ट|गिरफ़्तार|गिरफ्तार/gi],
  ['prize', 2, /\blottery\b|\byou have won\b|लॉटरी|इनाम जीता/gi],
];

export function findScam(text) {
  const signals = SCAM_RULES.flatMap(([kind, weight, re]) => all(re, text).slice(0, 1).map((m) => ({ kind, weight, span: span(text, m.index, m.index + m[0].length) })));
  const score = signals.reduce((n, s) => n + s.weight, 0);
  return { level: score >= 3 ? 'high' : score > 0 ? 'caution' : 'none', signals };
}

export function findMeds(text) {
  const meds = [];
  let unread = 0;
  for (const m of all(/^[ \t]*(?:\d+[.)]\s*)?(?:tab(?:let)?|cap(?:sule)?|syp|syrup|inj(?:ection)?)\b.*$/gim, text)) {
    const line = m[0];
    const dose = line.match(/^\s*(?:\d+[.)]\s*)?(tab(?:let)?|cap(?:sule)?|syp|syrup|inj(?:ection)?)\.?\s+(.+?)\s+(\d)\s*-\s*(\d)\s*-\s*(\d)(?!\d)(.*)$/i);
    if (!dose) { unread += 1; continue; }
    const rest = dose[6];
    const days = rest.match(/(?:x|×|for)\s*(\d{1,3})\s*days?/i) ?? rest.match(/(\d{1,3})\s*दिन/);
    meds.push({ form: dose[1], name: dose[2].trim(), morning: +dose[3], noon: +dose[4], night: +dose[5],
      food: /after (?:food|meals?)|खाने के बाद/i.test(rest) ? 'after' : /before (?:food|meals?)|खाने से पहले/i.test(rest) ? 'before' : null,
      days: days ? +days[1] : null, span: span(text, m.index + line.length - line.trimStart().length, m.index + line.trimEnd().length) });
  }
  return { meds, unread };
}

export function analyzePaper(text, { today = toISO() } = {}) {
  const sents = sentences(text);
  const scores = TYPE_RULES.map(([type, weight, re]) => {
    const hits = all(re, text);
    return { type, score: hits.length * weight, evidence: hits[0] ? span(text, hits[0].index, hits[0].index + hits[0][0].length) : null };
  });
  const top = scores.reduce((a, b) => (b.score > a.score ? b : a));
  const type = top.score ? top.type : 'unknown';

  const dates = findDates(text).map((d) => ({ ...d, role: dateRole(text, d) }));
  const letterDate = dates.find((d) => d.role === 'letter') ?? null;
  const deadlines = dates.filter((d) => ['act', 'appear', 'followup'].includes(d.role)).map((d) => ({ iso: d.iso, kind: d.role, basis: 'stated', span: span(text, d.start, d.end) }));
  for (const m of all(/\bwithin\s+(\d{1,3})\s+days?\b|(\d{1,3})\s+दिन(?:ों)?\s*(?:के\s*)?(?:भीतर|अंदर)/gi, text)) {
    const base = letterDate?.iso ?? today;
    deadlines.push({ iso: addDays(base, +(m[1] ?? m[2])), kind: 'act', basis: letterDate ? 'letter' : 'today', span: span(text, m.index, m.index + m[0].length) });
  }
  const now = new Date(`${today}T00:00:00`);
  deadlines.forEach((d) => { d.daysLeft = -daysBetween(d.iso, now); });
  const upcoming = deadlines.filter((d) => d.daysLeft >= 0).sort((a, b) => a.daysLeft - b.daysLeft);
  const deadline = upcoming[0] ?? deadlines[0] ?? null;

  const firstMatch = (re) => { const m = re.exec(text); return m ? m : null; };
  const refMatch = firstMatch(/(?:\b(?:ref(?:erence)?|application|receipt|case|file|acknowledg\w+)\s*(?:no\.?|number|id|#)|(?:आवेदन|रसीद|संदर्भ)\s*(?:संख्या|क्रमांक))\s*[:-]?\s*([A-Z0-9][A-Za-z0-9/-]{2,})/i);
  const ref = refMatch ? { value: refMatch[1], span: span(text, refMatch.index + refMatch[0].length - refMatch[1].length, refMatch.index + refMatch[0].length) } : null;
  const amounts = all(/(?:₹|\bRs\.?|\bINR|रु\.?)\s*([\d,]{2,})/gi, text).map((m) => ({ value: +m[1].replace(/,/g, ''), span: span(text, m.index, m.index + m[0].length) }));

  const issuer = sents.slice(0, 4).find((s) => /office of|department|hospital|school|college|\bcourt\b|कार्यालय|विभाग|अस्पताल|विद्यालय|न्यायालय/i.test(s.text)) ?? null;
  let scheme = null;
  for (const [id, re] of Object.entries(SCHEME_RULES)) {
    const m = re.exec(text);
    if (m && (!scheme || m.index < scheme.span.start)) scheme = { id, span: span(text, m.index, m.index + m[0].length) };
  }

  const reason = type === 'rejection'
    ? sents.find((s) => /\bbecause\b|\bdue to\b|\breason\b|\bsince\b|क्योंकि|कारण/i.test(s.text)) ?? sents.find((s) => top.evidence && s.start <= top.evidence.start && s.end >= top.evidence.end) ?? null
    : null;

  const needs = [];
  if (['rejection', 'missing', 'education', 'hearing'].includes(type)) {
    for (const s of sents.filter((x) => NEED_CUE.test(x.text))) {
      for (const [id, re] of Object.entries(DOC_RULES)) {
        const m = re.exec(s.text);
        if (m && !needs.some((n) => n.id === id)) needs.push({ id, span: span(text, s.start + m.index, s.start + m.index + m[0].length) });
      }
    }
  }

  const { meds, unread } = findMeds(text);
  const warnings = type === 'medical' ? sents.filter((s) => /\bimmediately\b|\bemergency\b|\burgent\w*|तुरंत/i.test(s.text)) : [];

  return { type, evidence: top.evidence, letterDate: letterDate?.iso ?? null, deadlines, deadline, ref, amounts, issuer, scheme, reason, needs, meds, unreadMeds: unread, warnings, scam: findScam(text) };
}

const FILED = ['submitted', 'approved', 'rejected', 'paid'];

function matchApplication(a, c) {
  if (a.scheme) return a.scheme.id;
  const entries = Object.entries(c.apps ?? {});
  if (a.ref) {
    const hit = entries.find(([, app]) => app.receipt && app.receipt.toLowerCase() === a.ref.value.toLowerCase());
    if (hit) return hit[0];
  }
  const filed = entries.filter(([, app]) => FILED.includes(app.stage));
  return filed.length === 1 ? filed[0][0] : null;
}

/** What Arzi suggests changing. Nothing is applied until the person confirms. */
export function proposeChanges(a, c) {
  const changes = [];
  const applicationTypes = ['rejection', 'missing', 'approval', 'payment', 'hearing'];
  const sid = applicationTypes.includes(a.type) ? matchApplication(a, c) : null;
  const stage = { rejection: 'rejected', approval: 'approved', payment: 'paid' }[a.type];
  if (sid && stage) changes.push({ kind: 'stage', sid, stage });
  if (sid && a.needs.length) changes.push({ kind: 'needs', sid, docs: a.needs.map((n) => n.id), have: a.needs.filter((n) => c.docs?.[n.id]).map((n) => n.id) });
  if (a.scam.level !== 'high') {
    for (const d of a.deadlines.filter((x) => x.daysLeft >= 0)) changes.push({ kind: 'deadline', iso: d.iso, type: d.kind, sid });
    if (a.meds.length) changes.push({ kind: 'meds', count: a.meds.length });
  }
  return changes;
}

export function applyChanges(c, paper, analysis, changes, today = toISO()) {
  c.deadlines ??= [];
  for (const ch of changes) {
    if (ch.kind === 'deadline') {
      if (!c.deadlines.some((d) => d.iso === ch.iso && d.paperId === paper.id)) c.deadlines.push({ id: `${paper.id}-${c.deadlines.length}`, iso: ch.iso, kind: ch.type, paperType: analysis.type, paperId: paper.id, sid: ch.sid, done: false });
      continue;
    }
    if (ch.kind === 'meds') { c.meds = analysis.meds.map((m) => ({ ...m, paperId: paper.id })); continue; }
    const app = (c.apps[ch.sid] ??= { stage: 'prep' });
    Object.assign(app, { paperId: paper.id, paperRef: analysis.ref?.value ?? app.paperRef, paperDate: analysis.letterDate ?? app.paperDate });
    if (ch.kind === 'stage') {
      app.stage = ch.stage;
      app.decidedOn = analysis.letterDate ?? today;
      if (analysis.reason) app.reason = analysis.reason.text.replace(/\s+/g, ' ');
    }
    if (ch.kind === 'needs') app.needs = ch.docs;
  }
  paper.applied = true;
}
