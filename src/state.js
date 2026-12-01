import { sampleCases, SAMPLE_NAMES } from './samples.js';

const KEY = 'arzi.v1';

function load() {
  try {
    const db = JSON.parse(localStorage.getItem(KEY)) || { cases: [] };
    db.cases.forEach((c) => { c.papers ??= []; c.deadlines ??= []; c.heard ??= []; c.history ??= []; c.docs ??= {}; c.apps ??= {}; });
    return db;
  } catch { return { cases: [] }; }
}

export const S = { lang: localStorage.getItem('arzi.lang') || 'en', db: load(), loose: null, draft: '', target: '' };
export const save = () => localStorage.setItem(KEY, JSON.stringify(S.db));
export const tr = (en, hi) => (S.lang === 'hi' ? hi : en);
export const L = (o) => o[S.lang] ?? o.en;
export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
export const fmtDate = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString(S.lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const uid = () => Math.random().toString(36).slice(2, 10);
export const getCase = (id) => S.db.cases.find((c) => c.id === id);
export const displayName = (c) => c.name || tr('Unnamed person', 'बिना नाम का व्यक्ति');
export const appOf = (c, sid) => (c.apps[sid] ??= { stage: 'prep' });
export const go = (path) => { location.hash = `#/${path}`; };

export function localizeSamples() {
  for (const c of S.db.cases) if (SAMPLE_NAMES[c.sample]) [c.name, c.place] = SAMPLE_NAMES[c.sample][S.lang];
  save();
}
export function addSamples() {
  S.db.cases = [...sampleCases(), ...S.db.cases.filter((c) => !c.sample)];
  localizeSamples();
}
