import { schemeById, DOCS } from './data.js';
import { nextQuestion, toISO } from './engine.js';
import { LETTER_NAMES } from './letters.js';
import { analyzePaper, proposeChanges, applyChanges } from './paper.js';
import { parseStory } from './intake.js';
import { maskIdentifiers } from './redact.js';
import { scanImage } from './scan.js';
import { toICS, caseStatus } from './insights.js';
import { samplePapers, SAMPLE_STORY } from './samples.js';
import { S, save, tr, L, getCase, displayName, appOf, go, uid, addSamples, localizeSamples, fmtDate } from './state.js';
import * as V from './views.js';

const root = document.getElementById('app');
const NAV = { '': () => tr('Today', 'आज'), people: () => tr('People', 'लोग'), inbox: () => tr('Add paper', 'काग़ज़'), community: () => tr('Community', 'समुदाय') };
let lastRoute = null;

function viewFor(route) {
  const [a, id, b, sid, d, kind] = route.split('/');
  const c = a === 'c' ? getCase(id) : null;
  const s = b === 'a' && sid ? schemeById(sid) : null;
  if (a === 'new') return V.viewNew();
  if (a === 'about') return V.viewAbout();
  if (a === 'people') return V.viewPeople();
  if (a === 'community') return id === 'letter' ? V.viewCollective() : V.viewCommunity();
  if (a === 'inbox') return V.viewInbox(id);
  if (a === 'loose' && S.loose) return V.viewPaper(null, S.loose);
  if (c) {
    if (b === 'q') { if (nextQuestion(c.answers)) return V.viewQuestion(c); setTimeout(() => go(`c/${c.id}`)); return ''; }
    if (b === 't') return V.viewCase(c, sid);
    if (b === 'meds') return V.viewMeds(c);
    if (b === 'p') { const p = c.papers.find((x) => x.id === sid); if (p) return V.viewPaper(c, p); }
    if (s && d === 'l' && LETTER_NAMES[kind]) return V.viewLetter(c, s, kind);
    if (s && d === 'packet') return V.viewPacket(c, s);
    if (s) return V.viewApp(c, s);
    return V.viewCase(c);
  }
  return V.viewToday();
}

function render() {
  const route = location.hash.replace(/^#\/?/, '');
  root.innerHTML = viewFor(route);
  document.documentElement.lang = S.lang;
  document.title = tr('Arzi: keep the case moving', 'अर्ज़ी: मामला आगे बढ़ाएँ');
  document.querySelector('[data-i18n-about]').textContent = tr('About', 'जानकारी');
  document.querySelector('[data-act="lang"]').textContent = S.lang === 'hi' ? 'English' : 'हिन्दी';
  document.querySelector('.brand span').textContent = tr('Arzi', 'अर्ज़ी');
  const head = route.split('/')[0];
  document.querySelectorAll('.bottom a').forEach((n) => {
    const key = n.dataset.nav;
    n.querySelector('span').textContent = NAV[key]();
    n.classList.toggle('on', key === head || (key === 'people' && head === 'c'));
  });
  const isQuestion = /\/q$/.test(route);
  if (isQuestion) { scrollTo(0, document.body.scrollHeight); root.querySelector('h1')?.focus({ preventScroll: true }); }
  else if (route !== lastRoute) { scrollTo(0, 0); root.querySelector('h1')?.focus({ preventScroll: true }); }
  lastRoute = route;
}

const current = () => { const [, id, , sid] = location.hash.replace(/^#\/?/, '').split('/'); return { c: getCase(id), sid }; };
function answer(value) {
  const { c } = current();
  const q = nextQuestion(c.answers);
  c.answers[q.id] = value;
  c.history.push(q.id);
  save();
  if (nextQuestion(c.answers)) render(); else go(`c/${c.id}`);
}
async function shareText(text, el) {
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); if (el) el.textContent = tr('Copied', 'कॉपी हुआ'); }
  } catch { /* The person closed the share sheet. */ }
}
function download(name, type, content) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
const SAMPLE_OWNER = { rejection: 'kamla', hindi: 'hari', discharge: 'gopal', scholarship: 'sita', eviction: 'meena' };

const actions = {
  lang() { S.lang = S.lang === 'hi' ? 'en' : 'hi'; localStorage.setItem('arzi.lang', S.lang); localizeSamples(); render(); },
  samples() { addSamples(); go(''); render(); },
  fillStory() { root.querySelector('textarea[name=story]').value = L(SAMPLE_STORY); },
  samplePaper(el) {
    if (!S.db.cases.some((c) => c.sample)) addSamples();
    const p = samplePapers().find((x) => x.id === el.dataset.id);
    S.draft = p.text;
    S.target = S.db.cases.find((c) => c.sample === SAMPLE_OWNER[p.id])?.id ?? '';
    if (location.hash === '#/inbox') render(); else go('inbox');
    root.querySelector('textarea')?.scrollIntoView({ block: 'center' });
  },
  async scanSample() {
    if (!S.db.cases.some((c) => c.sample)) { addSamples(); render(); }
    S.target = S.db.cases.find((c) => c.sample === 'kamla')?.id ?? '';
    render();
    const blob = await (await fetch('samples/scan-sample.jpg')).blob();
    runScan(new File([blob], 'sample.jpg', { type: blob.type }));
  },
  answer: (el) => answer(el.dataset.v),
  band: (el) => answer({ lo: +el.dataset.lo, hi: +el.dataset.hi }),
  prev() { const { c } = current(); delete c.answers[c.history.pop()]; save(); render(); },
  redo() { const { c } = current(); c.answers = {}; c.history = []; c.heard = []; save(); go(`c/${c.id}/q`); },
  delete() { const { c } = current(); if (confirm(tr('Delete this person’s record from this device?', 'इस व्यक्ति का रिकॉर्ड इस डिवाइस से हटाएँ?'))) { S.db.cases = S.db.cases.filter((x) => x !== c); save(); go('people'); } },
  stage(el) {
    const { c, sid } = current(); const app = appOf(c, sid); app.stage = el.dataset.v;
    if (['approved', 'rejected'].includes(app.stage)) app.decidedOn = toISO();
    save(); render();
  },
  replied() { const { c, sid } = current(); Object.assign(appOf(c, sid), { stage: 'submitted', submittedOn: toISO(), needs: [], decidedOn: undefined }); c.deadlines.filter((d) => d.sid === sid).forEach((d) => { d.done = true; }); save(); render(); scrollTo(0, 0); },
  applyPaper() {
    const { c, sid: pid } = current();
    const p = c.papers.find((x) => x.id === pid);
    const a = analyzePaper(p.text, { today: p.addedOn });
    applyChanges(c, p, a, proposeChanges(a, c)); save(); render(); scrollTo(0, 0);
  },
  where(el) {
    const at = +el.dataset.start;
    const m = [...root.querySelectorAll('#original mark')].find((x) => +x.dataset.s <= at && at < +x.dataset.e);
    if (!m) return;
    m.scrollIntoView({ behavior: 'smooth', block: 'center' });
    m.classList.remove('flash'); void m.offsetWidth; m.classList.add('flash');
  },
  deadlineDone(el) { const { c } = current(); c.deadlines.find((d) => d.id === el.dataset.id).done = true; save(); render(); },
  ics() {
    const { c } = current();
    const ev = c.deadlines.filter((d) => !d.done).map((d) => ({ id: d.id, iso: d.iso, title: `${V.deadlineLabel(d)}: ${displayName(c)}` }));
    download('arzi-deadlines.ics', 'text/calendar', toICS(ev));
  },
  share(el) {
    const { c } = current();
    const lines = caseStatus(c).items.map((i) => `- ${L(i.r.scheme.name)}: ${V.actionText(i.action)}`);
    const dates = c.deadlines.filter((d) => !d.done).map((d) => `- ${V.deadlineLabel(d)}: ${fmtDate(d.iso)}`);
    shareText([tr(`Update for ${displayName(c)}`, `${displayName(c)} की जानकारी`), ...lines, ...dates].join('\n'), el);
  },
  print: () => window.print(),
  async copy(el) { const n = document.getElementById('letter'); try { await navigator.clipboard.writeText(n.innerText); el.textContent = tr('Copied', 'कॉपी हुआ'); } catch { getSelection().selectAllChildren(n); } },
  speak(el) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(el.dataset.text); u.voice = V.voiceFor(); u.lang = u.voice.lang; u.rate = 0.9; speechSynthesis.speak(u); },
  export: () => download(`arzi-backup-${toISO()}.json`, 'application/json', JSON.stringify(S.db, null, 2)),
  wipe() { if (confirm(tr('Delete every record on this device? This cannot be undone.', 'इस डिवाइस के सभी रिकॉर्ड हटाएँ? इसे वापस नहीं लाया जा सकता।'))) { S.db = { cases: [] }; save(); go(''); render(); } },
};

const forms = {
  new(f) {
    f.story = maskIdentifiers(f.story || '').text;
    const parsed = parseStory(f.story);
    const c = { id: uid(), name: f.name.trim(), place: f.place.trim(), story: f.story.trim(), createdOn: toISO(), answers: parsed.answers, heard: parsed.heard, history: [], docs: Object.fromEntries(Object.entries(parsed.docs)), apps: {}, papers: [], deadlines: [] };
    S.db.cases.unshift(c); save(); go(`c/${c.id}/q`);
  },
  age(f) { const n = Math.round(+f.age); answer({ lo: n, hi: n }); },
  visit(f) { const { c, sid } = current(); Object.assign(appOf(c, sid), { visitOn: f.visitOn, companion: f.companion.trim() }); save(); render(); scrollTo(0, 0); },
  filed(f) { const { c, sid } = current(); Object.assign(appOf(c, sid), { stage: 'submitted', submittedOn: f.submittedOn, receipt: f.receipt.trim(), office: f.office.trim() }); save(); render(); scrollTo(0, 0); },
  paper(f) {
    const { text, count } = maskIdentifiers(f.text.trim());
    const p = { id: uid(), text, addedOn: toISO(), applied: false, scanned: Boolean(S.scanned), masked: count };
    S.draft = ''; S.target = ''; S.scanned = null;
    const c = getCase(f.target);
    if (c) { c.papers.push(p); save(); go(`c/${c.id}/p/${p.id}`); } else { S.loose = p; go('loose'); render(); }
  },
};

document.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (el) actions[el.dataset.act](el); });
document.addEventListener('submit', (e) => { const n = e.target.dataset.form; if (n) { e.preventDefault(); forms[n](Object.fromEntries(new FormData(e.target))); } });
async function runScan(file) {
  const status = root.querySelector('#scan-status');
  const form = root.querySelector('form[data-form=paper]');
  if (form) S.target = form.target.value;
  status.hidden = false;
  status.innerHTML = `<img alt="" src="${URL.createObjectURL(file)}"><span></span>`;
  const line = status.querySelector('span');
  root.querySelectorAll('[data-scan], [data-act=scanSample]').forEach((n) => { n.disabled = true; });
  try {
    const r = await scanImage(file, ({ stage, progress }) => {
      line.textContent = stage === 'reading' ? tr(`Reading the paper… ${Math.round(progress * 100)}%`, `काग़ज़ पढ़ा जा रहा है… ${Math.round(progress * 100)}%`) : tr('Preparing the scanner. The first time takes a little longer.', 'स्कैनर तैयार हो रहा है। पहली बार थोड़ा समय लगता है।');
    });
    URL.revokeObjectURL(status.querySelector('img').src);
    S.draft = r.text; S.scanned = { confidence: r.confidence };
    render();
    root.querySelector('textarea[name=text]')?.focus();
  } catch {
    line.textContent = tr('Could not read this photo. Paste the text instead, or try again with internet once to set up the scanner.', 'यह फ़ोटो पढ़ी नहीं जा सकी। टेक्स्ट चिपकाएँ, या स्कैनर सेट करने के लिए एक बार इंटरनेट के साथ दोबारा कोशिश करें।');
    root.querySelectorAll('[data-scan], [data-act=scanSample]').forEach((n) => { n.disabled = false; });
  }
}

document.addEventListener('change', (e) => { if (e.target.matches('[data-scan]')) { const f = e.target.files?.[0]; e.target.value = ''; if (f) runScan(f); return; } const d = e.target.dataset?.doc; if (d) { current().c.docs[d] = e.target.checked; save(); render(); } });
addEventListener('hashchange', render);
if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', () => { if (!root.querySelector('input:focus,textarea:focus')) render(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

// Text shared from Lens, Gemini or any Android app arrives here and is removed from the address bar at once.
const shared = new URLSearchParams(location.search);
if (shared.has('text') || shared.has('title')) {
  S.draft = [shared.get('title'), shared.get('text')].filter(Boolean).join('\n');
  history.replaceState(null, '', `${location.pathname}#/inbox`);
}
render();
