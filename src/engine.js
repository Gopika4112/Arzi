// Pure functions only: no DOM, no storage, no network. Every result can be explained and tested.
import { QUESTIONS, SCHEMES, DOCS } from './data.js';

const DAY = 86400000;

/** One condition gives pass, fail, unknown (cannot tell yet) or pending (not asked). */
export function evalCond(cond, answers) {
  const value = answers[cond.q];
  if (value === undefined) return 'pending';
  if (value === 'dk') return 'unknown';
  if (cond.q === 'age') {
    if (value.lo >= cond.min && value.hi <= cond.max) return 'pass';
    if (value.hi < cond.min || value.lo > cond.max) return 'fail';
    return 'unknown';
  }
  if (cond.pass.includes(value)) return 'pass';
  return cond.maybe?.includes(value) ? 'unknown' : 'fail';
}

export function evalScheme(scheme, answers) {
  const reasons = scheme.all.map((cond) => ({ cond, result: evalCond(cond, answers) }));
  const has = (r) => reasons.some((x) => x.result === r);
  const status = has('fail') ? 'no' : has('pending') ? 'pending' : has('unknown') ? 'check' : 'likely';
  return { scheme, status, reasons, alternativeTo: null, amount: benefitAmount(scheme, answers) };
}

export function benefitAmount(scheme, answers) {
  const b = scheme.benefit;
  if (b.type === 'monthly') {
    const lo = answers.age && answers.age !== 'dk' ? answers.age.lo : 0;
    return b.tiers.filter((t) => lo >= t.min).at(-1).amt;
  }
  if (b.type === 'once') return b.byAnswer?.map[answers[b.byAnswer.q]] ?? b.amt;
  return 0;
}

/** Only questions that can still change a result are asked. */
export function pendingQuestions(answers, schemes = SCHEMES, questions = QUESTIONS) {
  const needed = new Set();
  for (const s of schemes) {
    const r = evalScheme(s, answers);
    if (r.status === 'pending') r.reasons.filter((x) => x.result === 'pending').forEach((x) => needed.add(x.cond.q));
  }
  return questions.filter((q) => needed.has(q.id));
}

export const nextQuestion = (answers, schemes, questions) => pendingQuestions(answers, schemes, questions)[0] ?? null;

/** Assess all schemes. Within an exclusive group, the highest-paying option leads. */
export function assess(answers, schemes = SCHEMES) {
  const results = schemes.map((s) => evalScheme(s, answers));
  const open = (r) => r.status === 'likely' || r.status === 'check';
  const groups = new Set(results.filter((r) => r.scheme.group && open(r)).map((r) => r.scheme.group));
  for (const g of groups) {
    const members = results.filter((r) => r.scheme.group === g && open(r));
    const rank = (r) => (r.status === 'likely' ? 1e6 : 0) + r.amount;
    const lead = members.reduce((a, c) => (rank(c) > rank(a) ? c : a));
    members.filter((m) => m !== lead).forEach((m) => { m.alternativeTo = lead.scheme.id; });
  }
  return results;
}

export const activeResults = (results) => results.filter((r) => (r.status === 'likely' || r.status === 'check') && !r.alternativeTo);

export function moneySummary(results) {
  const likely = activeResults(results).filter((r) => r.status === 'likely');
  return {
    yearly: likely.filter((r) => r.scheme.benefit.type === 'monthly').reduce((n, r) => n + r.amount * 12, 0),
    once: likely.filter((r) => r.scheme.benefit.type === 'once').reduce((n, r) => n + r.amount, 0),
  };
}

function withPrereqs(ids, docs = DOCS, seen = new Set()) {
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    withPrereqs(docs[id].requires, docs, seen);
  }
  return seen;
}

export function missingDocs(scheme, held, docs = DOCS) {
  return [...withPrereqs(scheme.docs, docs)].filter((d) => !held[d]);
}

/**
 * Orders document errands so each step does the most good: favours documents that are
 * quick, shared by several schemes, and close to completing an application.
 */
export function docPlan(schemes, heldDocs = {}, docs = DOCS) {
  const held = { ...heldDocs };
  const ready = schemes.filter((s) => missingDocs(s, held, docs).length === 0).map((s) => s.id);
  const steps = [];
  for (;;) {
    const waiting = schemes.map((s) => ({ s, miss: missingDocs(s, held, docs) })).filter((x) => x.miss.length);
    if (!waiting.length) return { ready, steps };
    const candidates = [...new Set(waiting.flatMap((x) => x.miss))].filter((d) => docs[d].requires.every((p) => held[p]));
    let best = null;
    for (const d of candidates) {
      const users = waiting.filter((x) => x.miss.includes(d));
      const score = users.reduce((n, x) => n + 1 / x.miss.length, 0) / docs[d].effort;
      if (!best || score > best.score) best = { d, score, users };
    }
    held[best.d] = true;
    steps.push({
      doc: best.d,
      helps: best.users.map((x) => x.s.id),
      unlocks: best.users.filter((x) => missingDocs(x.s, held, docs).length === 0).map((x) => x.s.id),
    });
  }
}

export const daysBetween = (fromISO, now = new Date()) => {
  const a = new Date(`${fromISO}T00:00:00`);
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((b - a) / DAY);
};

export const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

export const toISO = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Arzi's own checkpoints. They are prompts for the helper, not legal deadlines for the office.
export const CHECKPOINTS = { reminder: 30, escalate: 45, payment: 60 };

export function nextAction(app = {}, missing = [], now = new Date()) {
  const stage = app.stage ?? 'prep';
  if (stage === 'paid') return { code: 'done', urgent: false, letters: [] };
  if (stage === 'rejected') return { code: 'rejected', urgent: true, letters: app.paperId ? ['reply', 'reason', 'rti'] : ['reason', 'rti'] };
  if (app.needs?.length) return { code: 'respond', docs: app.needs, urgent: true, letters: ['reply'] };
  if (stage === 'approved') {
    const days = app.decidedOn ? daysBetween(app.decidedOn, now) : 0;
    return days >= CHECKPOINTS.payment
      ? { code: 'paymentLate', days, urgent: true, letters: ['reminder', 'rti'] }
      : { code: 'awaitPayment', days, urgent: false, letters: [] };
  }
  if (stage === 'submitted') {
    const days = app.submittedOn ? daysBetween(app.submittedOn, now) : 0;
    if (days >= CHECKPOINTS.escalate) return { code: 'escalate', days, urgent: true, letters: ['reminder', 'rti', 'grievance'] };
    if (days >= CHECKPOINTS.reminder) return { code: 'remind', days, urgent: true, letters: ['reminder'] };
    return { code: 'wait', days, checkOn: app.submittedOn ? addDays(app.submittedOn, CHECKPOINTS.reminder) : null, urgent: false, letters: [] };
  }
  if (missing.length) return { code: 'getDocs', doc: missing[0], count: missing.length, urgent: false, letters: [] };
  if (!app.visitOn) return { code: 'planVisit', urgent: false, letters: ['request'] };
  const days = daysBetween(app.visitOn, now);
  return { code: days > 0 ? 'visitMissed' : 'visit', days, urgent: days >= 0, letters: ['request'] };
}
