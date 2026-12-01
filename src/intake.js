// Turns a helper's plain description into interview answers. Each result keeps the words it came from.
const NEG = /\b(?:no|not|doesn'?t|does not|don'?t|do not|hasn'?t|without|never|lacks?|needs?)\b|नहीं|बिना|चाहिए/i;
const DOCS = {
  aadhaar: /aadhaar|aadhar|आधार/i, bank: /bank account|bank passbook|passbook|बैंक खाता|बैंक|पासबुक/i, bplProof: /\bBPL card\b|\bBPL\b|बीपीएल कार्ड|बीपीएल/i,
  deathCert: /death certificate|मृत्यु प्रमाण/i, ageProof: /age proof|proof of age|birth certificate|voter id|जन्म प्रमाण|वोटर/i, photo: /\bphotos?\b|फ़ोटो|फोटो/i,
  disabilityCert: /disability certificate|\bUDID\b|दिव्यांग प्रमाण/i, mcpCard: /\bMCP\b/i,
};
const sentencesOf = (t) => t.split(/(?<=[.।!?])\s+|\n+/).filter(Boolean);
const clausesOf = (s) => s.split(/[,;]|\bbut\b|लेकिन|परंतु|मगर|किंतु/i).map((x) => x.trim()).filter(Boolean);

export function parseStory(text) {
  const answers = {};
  const docs = {};
  const heard = [];
  const note = (item) => {
    const words = item.words.trim().replace(/[.,;।!?]+$/, '');
    if (item.q !== 'gender' && !heard.some((h) => h.words === words)) heard.push({ ...item, words });
  };
  const set = (q, value, words) => { if (answers[q] === undefined) { answers[q] = value; note({ q, words }); } };
  const sents = sentencesOf(text);

  for (const s of sents) {
    const relative = /\b(?:son|daughter|child|grandson|granddaughter)\b|बेटा|बेटी|बच्चा/i;
    const lost = /(?:husband|पति)[^.।]*?(?:died|dead|passed away|death|निधन|मृत्यु|गुज़र|गुजर|नहीं रहे)/i;
    for (const m of s.matchAll(/((?:about|around|nearly|roughly|लगभग|करीब)\s+)?(\d{2,3})\s*(?:-?\s*years?(?:[- ]old)?|yrs?|साल|वर्ष)(\s+(?:ago|पहले))?/gi)) {
      const lead = s.slice(0, m.index);
      if (m[3] || relative.test(lead) || lost.test(lead + m[0]) || /\b(?:at|died)\s*$/i.test(lead)) continue;
      const n = +m[2];
      if (n <= 120) set('age', m[1] ? { lo: Math.max(0, n - 5), hi: n + 5 } : { lo: n, hi: n }, m[0]);
    }
    const widow = s.match(/\bwidow(?:ed)?\b|विधवा/i) ?? s.match(lost);
    if (widow && !/\bnot a widow\b/i.test(s)) { set('widowed', 'yes', widow[0]); set('gender', 'woman', widow[0]); }
    if (lost.test(s) && /\b(?:main|only|sole)\s+earner\b|\bbreadwinner\b|\bearning member\b|कमाने वाले/i.test(s)) {
      const at = s.match(/\b(?:at|aged?)\s*(\d{2})\b|(\d{2})\s*(?:साल|वर्ष)\s*की\s*उम्र/i);
      const age = at ? +(at[1] ?? at[2]) : null;
      if (age !== null) set('breadwinner', age >= 18 && age <= 59 ? 'yes1859' : 'yesother', s.match(lost)[0]);
    }
    const preg = s.match(/\bpregnant\b|\bexpecting\b|\bgave birth\b|\bnewborn\b|गर्भवती|प्रसव/i);
    if (preg && !NEG.test(s)) { set('pregnant', 'yes', preg[0]); set('gender', 'woman', preg[0]); }
    const first = s.match(/\bfirst (?:child|baby|pregnancy)\b|पहला बच्चा|पहली संतान/i);
    if (first) set('childOrder', 'first', first[0]);
    const pct = s.match(/(\d{2,3})\s*%[^.]{0,25}disab|disab[^.]{0,25}?(\d{2,3})\s*%|(\d{2,3})\s*%\s*दिव्यांग/i);
    if (pct) set('disability', +(pct[1] ?? pct[2] ?? pct[3]) >= 80 ? 'cert80' : 'lower', pct[0]);
    const severe = s.match(/\bblind\b|\bwheelchair\b|\bparaly[sz]\w*|\bbedridden\b|दृष्टिहीन|लकवा/i);
    if (severe && !NEG.test(s)) set('disability', 'severe', severe[0]);
    if (/\bno disabilit/i.test(s) || /दिव्यांगता नहीं/.test(s)) set('disability', 'none', 'no disability');
    const work = s.match(/\blabou?rers?\b|\bconstruction\b|\bmason\b|\bdomestic (?:worker|help)\b|\bvendor\b|\bhawker\b|\bdaily wage\w*|\bfarm (?:work|hand|labou?r)\w*|\brickshaw\b|मज़दूर|मजदूर|दिहाड़ी|रेहड़ी|घरेलू काम/i);
    if (work && !NEG.test(s)) set('unorganised', 'yes', work[0]);
    const income = s.match(/(?:earns?|income|कमाते|कमाती|कमाई|आय)[^.।]{0,20}?(?:₹|rs\.?\s*)?(\d[\d,]{2,})[^.।]{0,14}?(?:month|महीन|मासिक)/i);
    if (income) set('income15k', +income[1].replace(/,/g, '') <= 15000 ? 'yes' : 'no', income[0]);
    const formal = s.match(/\bno (?:pf|epf|epfo|esic)\b/i);
    if (formal) set('formal', 'no', formal[0]);

    for (const c of clausesOf(s)) {
      const negative = NEG.test(c);
      const bpl = c.match(/\bBPL\b|below poverty|बीपीएल|गरीबी रेखा/i);
      if (bpl) set('bpl', negative ? 'nocard' : 'card', c.length < 40 ? c : bpl[0]);
      const ration = c.match(/ration card|राशन कार्ड|\bvery poor\b|बहुत गरीब/i);
      if (ration && !negative) set('bpl', 'nocard', ration[0]);
      for (const [id, re] of Object.entries(DOCS)) {
        const m = c.match(re);
        if (m && docs[id] === undefined) { docs[id] = !negative; note({ doc: id, has: !negative, words: c.length < 34 ? c : m[0] }); }
      }
    }
    const she = /\b(?:she|her|woman|mother|lady)\b|महिला/i.exec(s);
    const he = /\b(?:he|his|man)\b|पुरुष/i.exec(s);
    if (she && !he) set('gender', 'woman', she[0]);
    if (he && !she) set('gender', 'other', he[0]);
  }
  return { answers, docs, heard };
}
