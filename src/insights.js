// Views across a helper's whole caseload: what is due, what is blocked, and which offices are slow.
import { DOCS } from './data.js';
import { assess, activeResults, missingDocs, nextAction, daysBetween, toISO, CHECKPOINTS } from './engine.js';

const FILED = ['submitted', 'approved', 'paid', 'rejected'];

export function caseStatus(c, now = new Date()) {
  const results = assess(c.answers);
  const items = activeResults(results).map((r) => {
    const app = c.apps[r.scheme.id] ?? { stage: 'prep' };
    const miss = missingDocs(r.scheme, c.docs);
    return { r, sid: r.scheme.id, app, miss, action: nextAction(app, miss, now) };
  });
  return { results, items, urgent: items.filter((i) => i.action.urgent) };
}

export function todayQueue(cases, now = new Date()) {
  const queue = [];
  for (const c of cases) {
    for (const d of c.deadlines ?? []) if (!d.done) queue.push({ kind: 'deadline', c, d, days: -daysBetween(d.iso, now) });
    for (const i of caseStatus(c, now).urgent) queue.push({ kind: 'action', c, item: i, days: 1 });
  }
  return queue.sort((a, b) => a.days - b.days);
}

export function community(cases, now = new Date()) {
  const funnel = { found: 0, ready: 0, filed: 0, decided: 0, received: 0 };
  const blockers = {};
  const offices = {};
  const asked = {};
  let yearly = 0;
  for (const c of cases) {
    for (const i of caseStatus(c, now).items) {
      const { app } = i;
      funnel.found += 1;
      if (FILED.includes(app.stage)) funnel.filed += 1;
      else if (!i.miss.length) funnel.ready += 1;
      else for (const d of i.miss) (blockers[d] ??= new Set()).add(c.id);
      if (['approved', 'paid', 'rejected'].includes(app.stage)) funnel.decided += 1;
      if (app.stage === 'paid') { funnel.received += 1; if (i.r.scheme.benefit.type === 'monthly') yearly += i.r.amount * 12; }
      for (const d of app.needs ?? []) asked[d] = (asked[d] ?? 0) + 1;
      if (app.stage === 'submitted' && app.submittedOn) {
        const o = (offices[app.office || ''] ??= { office: app.office || '', count: 0, total: 0, late: 0 });
        const days = daysBetween(app.submittedOn, now);
        o.count += 1; o.total += days; if (days >= CHECKPOINTS.reminder) o.late += 1;
      }
    }
  }
  return {
    funnel, yearly,
    blockers: Object.entries(blockers).map(([doc, s]) => ({ doc, count: s.size, people: cases.filter((c) => s.has(c.id)) })).sort((a, b) => b.count - a.count || DOCS[a.doc].effort - DOCS[b.doc].effort),
    offices: Object.values(offices).map((o) => ({ ...o, avg: Math.round(o.total / o.count) })).sort((a, b) => b.avg - a.avg),
    asked: Object.entries(asked).map(([doc, count]) => ({ doc, count })).sort((a, b) => b.count - a.count),
  };
}

export function timeline(c) {
  const ev = [{ on: c.createdOn, kind: 'opened' }];
  for (const p of c.papers ?? []) ev.push({ on: p.addedOn, kind: 'paper', paper: p });
  for (const [sid, a] of Object.entries(c.apps ?? {})) {
    if (a.visitOn) ev.push({ on: a.visitOn, kind: 'visit', sid });
    if (a.submittedOn) ev.push({ on: a.submittedOn, kind: 'filed', sid });
    if (a.decidedOn) ev.push({ on: a.decidedOn, kind: a.stage === 'rejected' ? 'rejected' : 'approved', sid });
  }
  for (const d of c.deadlines ?? []) ev.push({ on: d.iso, kind: 'deadline', d });
  return ev.filter((e) => e.on).sort((a, b) => a.on.localeCompare(b.on));
}

const icsText = (s) => String(s).replace(/([\;,])/g, '\\$1').replace(/\n/g, '\\n');

export function toICS(events, stamp = new Date()) {
  const dt = stamp.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const body = events.flatMap((e) => {
    const day = e.iso.replace(/-/g, '');
    return ['BEGIN:VEVENT', `UID:${e.id}@arzi.local`, `DTSTAMP:${dt}`, `DTSTART;VALUE=DATE:${day}`, `SUMMARY:${icsText(e.title)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(e.title)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Arzi//EN', ...body, 'END:VCALENDAR'].join('\r\n');
}

export const todayISO = () => toISO();
