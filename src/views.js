import { QUESTIONS, SCHEMES, DOCS, AGE_BANDS, RULES_CHECKED, schemeById } from './data.js';
import { assess, activeResults, nextQuestion, pendingQuestions, docPlan, missingDocs, nextAction, moneySummary, toISO, daysBetween } from './engine.js';
import { buildLetter, buildCollectiveLetter, LETTER_NAMES } from './letters.js';
import { analyzePaper, proposeChanges } from './paper.js';
import { caseStatus, todayQueue, community, timeline } from './insights.js';
import { samplePapers, SAMPLE_STORY } from './samples.js';
import { S, tr, L, esc, inr, fmtDate, displayName, appOf } from './state.js';

export const voiceFor = () => speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(S.lang === 'hi' ? 'hi' : 'en'));
const speakBtn = (text) => ('speechSynthesis' in window && voiceFor() ? `<button class="ghost small" data-act="speak" data-text="${esc(text)}">🔊 ${tr('Read aloud', 'सुनाएँ')}</button>` : '');
const back = (href, label) => `<a class="back no-print" href="#/${href}">← ${label}</a>`;
const STATUS = { likely: () => ({ cls: 'likely', text: tr('Likely eligible', 'संभवतः पात्र') }), check: () => ({ cls: 'check', text: tr('Needs checking', 'जाँच ज़रूरी') }) };
const docName = (id) => L(DOCS[id].name);
const schemeName = (id) => L(schemeById(id).name);
const daysLeft = (iso) => -daysBetween(iso);

export function countdown(days) {
  if (days < 0) return tr(`${-days} days late`, `${-days} दिन देर`);
  if (days === 0) return tr('Today', 'आज');
  if (days === 1) return tr('Tomorrow', 'कल');
  return tr(`${days} days left`, `${days} दिन बाकी`);
}

export function deadlineLabel(d) {
  if (d.kind === 'appear') return tr('Appear at the office', 'कार्यालय में उपस्थित हों');
  if (d.kind === 'followup') return tr('Hospital review', 'अस्पताल में दोबारा जाँच');
  return { rejection: tr('Reply to the office', 'कार्यालय को उत्तर दें'), missing: tr('Send missing documents', 'बाकी दस्तावेज़ दें'), education: tr('Submit school papers', 'स्कूल के काग़ज़ जमा करें'), housing: tr('Notice period ends', 'नोटिस की अवधि समाप्त') }[d.paperType] ?? tr('Paper deadline', 'काग़ज़ की अंतिम तिथि');
}

function benefitText(r) {
  const b = r.scheme.benefit;
  if (b.type === 'monthly') return tr(`${inr(r.amount)} a month from the Centre`, `केंद्र से ${inr(r.amount)} प्रति माह`);
  if (b.type === 'once') return tr(`${inr(r.amount)} one time`, `एक बार ${inr(r.amount)}`);
  return L(b.text);
}

export function actionText(a) {
  const d = a.days;
  return {
    done: () => tr('Benefit received', 'लाभ मिल गया'),
    rejected: () => tr('Rejected: reply or ask for the reason', 'अस्वीकृत: उत्तर दें या कारण माँगें'),
    respond: () => tr('Send what the office asked for', 'कार्यालय ने जो माँगा है, वह दें'),
    paymentLate: () => tr(`Approved ${d} days ago, benefit not received`, `${d} दिन पहले स्वीकृत, लाभ नहीं मिला`),
    awaitPayment: () => tr('Approved: waiting for the first benefit', 'स्वीकृत: पहले लाभ की प्रतीक्षा'),
    escalate: () => tr(`${d} days without a decision: escalate`, `${d} दिन से निर्णय नहीं: आगे शिकायत करें`),
    remind: () => tr(`${d} days without a decision: send a reminder`, `${d} दिन से निर्णय नहीं: स्मरण पत्र दें`),
    wait: () => tr(`Filed. Check again on ${fmtDate(a.checkOn)}`, `जमा हुआ। ${fmtDate(a.checkOn)} को फिर देखें`),
    getDocs: () => tr(`Next document: ${docName(a.doc)}`, `अगला दस्तावेज़: ${docName(a.doc)}`),
    planVisit: () => tr('Documents ready: plan the office visit', 'दस्तावेज़ तैयार: कार्यालय जाने की योजना बनाएँ'),
    visit: () => (d === 0 ? tr('Office visit is today', 'कार्यालय जाना आज है') : tr('Office visit is planned', 'कार्यालय जाने की योजना बनी है')),
    visitMissed: () => tr(`Planned visit was ${d} days ago`, `तय मुलाक़ात ${d} दिन पहले थी`),
  }[a.code]();
}

/* ---------- Today ---------- */
function hero() {
  return `<section class="hero">
    <p class="eyebrow">${tr('For volunteers, ASHA workers and family helpers', 'स्वयंसेवकों, आशा कार्यकर्ताओं और परिवार के मददगारों के लिए')}</p>
    <h1 tabindex="-1">${tr('When the system goes quiet, <em>Arzi keeps the case moving.</em>', 'जब व्यवस्था चुप हो जाए, <em>अर्ज़ी मामला आगे बढ़ाती है।</em>')}</h1>
    <p class="lead">${tr('Your phone’s AI can read a paper. Arzi remembers the person, the deadline, the documents and what must happen next.', 'फ़ोन का AI काग़ज़ पढ़ सकता है। अर्ज़ी व्यक्ति, समय सीमा, दस्तावेज़ और अगला कदम याद रखती है।')}</p>
    <div class="row"><button class="btn" data-act="samples">${tr('Open the live demo', 'लाइव डेमो खोलें')}</button><a class="btn alt" href="#/new">${tr('Help someone', 'किसी की मदद करें')}</a></div>
    <ol class="flow"><li><b>${tr('Paper arrives', 'काग़ज़ आया')}</b><span>${tr('“Rejected. Reply in 30 days.”', '“अस्वीकृत। 30 दिन में उत्तर दें।”')}</span></li><li><b>${tr('Case updates', 'मामला अपडेट')}</b><span>${tr('Status, deadline and missing document', 'स्थिति, समय सीमा और बाकी दस्तावेज़')}</span></li><li><b>${tr('Reply is ready', 'उत्तर तैयार')}</b><span>${tr('Print it, sign it, follow it up', 'प्रिंट करें, हस्ताक्षर करें, पीछा करें')}</span></li></ol>
    <ul class="trust"><li>${tr('Works offline', 'बिना इंटरनेट चलता है')}</li><li>${tr('No account', 'खाता नहीं चाहिए')}</li><li>${tr('Data stays on this device', 'डेटा इसी डिवाइस पर रहता है')}</li></ul>
  </section>`;
}

export function viewToday() {
  if (!S.db.cases.length) return hero();
  const queue = todayQueue(S.db.cases);
  const f = community(S.db.cases).funnel;
  const row = (q) => {
    if (q.kind === 'deadline') {
      const href = q.d.paperId ? `c/${q.c.id}/p/${q.d.paperId}` : `c/${q.c.id}`;
      return `<li><a class="task ${q.days < 0 ? 'late' : q.days <= 7 ? 'soon' : ''}" href="#/${href}"><time>${countdown(q.days)}</time><span><strong>${esc(deadlineLabel(q.d))}</strong><small>${esc(displayName(q.c))} · ${fmtDate(q.d.iso)}</small></span></a></li>`;
    }
    return `<li><a class="task late" href="#/c/${q.c.id}/a/${q.item.sid}"><time>${tr('Act', 'करें')}</time><span><strong>${esc(actionText(q.item.action))}</strong><small>${esc(displayName(q.c))} · ${esc(schemeName(q.item.sid))}</small></span></a></li>`;
  };
  return `<div class="spread"><div><p class="eyebrow">${fmtDate(toISO())}</p><h1 tabindex="-1">${tr('Today', 'आज')}</h1></div><a class="btn small" href="#/new">+ ${tr('Person', 'व्यक्ति')}</a></div>
  <dl class="stats"><div><dd>${queue.length}</dd><dt>${tr('need attention', 'ध्यान ज़रूरी')}</dt></div><div><dd>${f.filed}</dd><dt>${tr('filed', 'जमा')}</dt></div><div><dd>${f.received}</dd><dt>${tr('received', 'मिले')}</dt></div></dl>
  ${queue.length ? `<ul class="tasks">${queue.map(row).join('')}</ul>` : `<p class="empty">${tr('Nothing is due. Add a paper when one arrives.', 'अभी कुछ बाकी नहीं है। काग़ज़ आने पर जोड़ें।')}</p>`}`;
}

export function viewPeople() {
  const items = S.db.cases.map((c) => {
    const s = caseStatus(c);
    const top = s.urgent[0] ?? s.items.find((i) => i.action.code !== 'done') ?? s.items[0];
    const open = pendingQuestions(c.answers).length > 0;
    const line = open ? tr('Conversation not finished', 'बातचीत अधूरी है') : top ? `${schemeName(top.sid)}: ${actionText(top.action)}` : tr('No matching benefit yet', 'अभी कोई मेल खाती योजना नहीं');
    return `<li><a class="card link ${s.urgent.length ? 'urgent' : ''}" href="#/c/${c.id}${open ? '/q' : ''}"><strong>${esc(displayName(c))}</strong><span>${esc(line)}</span></a></li>`;
  });
  return `<div class="spread"><h1 tabindex="-1">${tr('People', 'लोग')}</h1><a class="btn small" href="#/new">+ ${tr('Person', 'व्यक्ति')}</a></div>${items.length ? `<ul class="cards gap">${items.join('')}</ul>` : `<p class="empty">${tr('No one added yet.', 'अभी कोई नहीं जोड़ा गया।')}</p>`}`;
}

/* ---------- Community ---------- */
export function viewCommunity() {
  if (!S.db.cases.length) return `<h1 tabindex="-1">${tr('Community', 'समुदाय')}</h1><p class="empty">${tr('Patterns appear here as you help more people.', 'ज़्यादा लोगों की मदद करने पर यहाँ पैटर्न दिखेंगे।')}</p>`;
  const x = community(S.db.cases);
  const f = x.funnel;
  const steps = [[f.found, tr('Benefits found', 'लाभ मिले')], [f.ready + f.filed, tr('Ready or filed', 'तैयार या जमा')], [f.filed, tr('Filed', 'जमा')], [f.decided, tr('Decided', 'निर्णय हुआ')], [f.received, tr('Received', 'प्राप्त')]];
  const top = x.blockers[0];
  return `<h1 tabindex="-1">${tr('Community', 'समुदाय')}</h1><p class="muted">${tr('One case is a problem. Many cases are evidence. No names leave this device.', 'एक मामला समस्या है। कई मामले सबूत हैं। कोई नाम इस डिवाइस से बाहर नहीं जाता।')}</p>
  <ol class="funnel">${steps.map(([n, l]) => `<li><b>${n}</b><span>${l}</span></li>`).join('')}</ol>
  ${top ? `<section class="callout"><p class="eyebrow">${tr('Biggest blocker', 'सबसे बड़ी रुकावट')}</p><h2>${tr(`${top.count} ${top.count > 1 ? 'people need' : 'person needs'}: ${docName(top.doc)}`, `${top.count} लोगों को चाहिए: ${docName(top.doc)}`)}</h2><p>${esc(L(DOCS[top.doc].how))}</p><p class="muted">${top.people.map((c) => esc(displayName(c))).join(', ')}</p><p><strong>${tr('Plan one group visit instead of separate trips.', 'अलग-अलग जाने के बजाय एक सामूहिक यात्रा की योजना बनाएँ।')}</strong></p></section>` : ''}
  ${x.blockers.length > 1 ? `<section><h2>${tr('Other documents people lack', 'अन्य बाकी दस्तावेज़')}</h2>${x.blockers.slice(1).map((b) => `<div class="kv"><span>${esc(docName(b.doc))}</span><b>${b.count}</b></div>`).join('')}</section>` : ''}
  ${x.offices.length ? `<section><h2>${tr('Where applications are waiting', 'आवेदन कहाँ रुके हैं')}</h2>${x.offices.map((o) => `<div class="kv"><span>${esc(o.office || tr('Office not recorded', 'कार्यालय दर्ज नहीं'))}<small>${tr(`${o.count} waiting, ${o.late} past 30 days`, `${o.count} प्रतीक्षा में, ${o.late} के 30 दिन से ज़्यादा`)}</small></span><b>${tr(`${o.avg} days`, `${o.avg} दिन`)}</b></div>`).join('')}</section>` : ''}
  <a class="btn wide" href="#/community/letter">${tr('Draft a joint request to the district', 'ज़िले को सामूहिक अनुरोध लिखें')}</a>`;
}

export function viewCollective() {
  const x = community(S.db.cases);
  const o = x.offices[0]; const b = x.blockers[0];
  const text = buildCollectiveLetter({ office: o?.office, waiting: o?.count, avgDays: o?.avg, blocker: b && docName(b.doc), blockerCount: b?.count, lang: S.lang, today: fmtDate(toISO()) });
  return `${back('community', tr('Community', 'समुदाय'))}<h1 tabindex="-1" class="no-print">${tr('Joint request', 'सामूहिक अनुरोध')}</h1><p class="muted no-print">${tr('Uses totals only. Check the figures before sending.', 'इसमें केवल कुल संख्या है। भेजने से पहले जाँच लें।')}</p>${letterTools()}<div class="paper" id="letter" contenteditable="true" spellcheck="false">${esc(text)}</div>`;
}

/* ---------- Conversation ---------- */
export function viewNew() {
  return `${back('', tr('Today', 'आज'))}<h1 tabindex="-1">${tr('What is happening?', 'क्या स्थिति है?')}</h1><p class="muted">${tr('Describe the person in your own words. Arzi picks out what matters and asks only for what is missing.', 'अपने शब्दों में बताएँ। अर्ज़ी ज़रूरी बातें समझेगी और केवल बाकी जानकारी पूछेगी।')}</p>
  <form data-form="new" class="stack">
    <label>${tr('Their story', 'उनकी स्थिति')}<textarea name="story" rows="5" maxlength="1500" placeholder="${esc(L(SAMPLE_STORY))}">${esc(S.draftStory || '')}</textarea></label>
    <div class="row tight"><button type="button" class="ghost small" data-act="fillStory">${tr('Use an example', 'उदाहरण लें')}</button><span class="muted">🎙 ${tr('Or tap the mic on your keyboard', 'या कीबोर्ड का माइक दबाएँ')}</span></div>
    <label>${tr('Name (optional)', 'नाम (वैकल्पिक)')}<input name="name" autocomplete="off" maxlength="80"></label>
    <label>${tr('Village or area (optional)', 'गाँव या इलाका (वैकल्पिक)')}<input name="place" autocomplete="off" maxlength="120"></label>
    <label class="check"><input type="checkbox" name="consent" required><span>${tr('This person agrees, and knows the details stay on this device.', 'यह व्यक्ति सहमत हैं और जानते हैं कि जानकारी इसी डिवाइस पर रहेगी।')}</span></label>
    <p class="muted">${tr('Do not enter Aadhaar or bank numbers.', 'आधार या बैंक नंबर न लिखें।')}</p><button class="btn">${tr('Continue', 'आगे बढ़ें')}</button></form>`;
}

const answerLabel = (q, v) => {
  if (v === 'dk') return tr('Don’t know', 'पता नहीं');
  if (q.type === 'age') return v.lo === v.hi ? String(v.lo) : `${v.lo}–${v.hi}`;
  return L(q.options.find((o) => o.v === v).l);
};

export function viewQuestion(c) {
  const q = nextQuestion(c.answers);
  if (!q) return '';
  const chips = c.heard.length ? `<div class="bubble arzi"><small>${tr('I understood', 'मैंने समझा')}</small><div class="chips">${c.heard.map((h) => `<span>✓ ${esc(h.words)}</span>`).join('')}</div></div>` : '';
  const past = c.history.map((id) => { const x = QUESTIONS.find((k) => k.id === id); return `<div class="bubble arzi">${esc(L(x.text))}</div><div class="bubble me">${esc(answerLabel(x, c.answers[id]))}</div>`; }).join('');
  const text = L(q.text);
  const left = pendingQuestions(c.answers).length;
  const choices = q.type === 'age'
    ? `<form data-form="age" class="inline"><input name="age" aria-label="${tr('Exact age', 'सटीक उम्र')}" placeholder="${tr('Exact age', 'सटीक उम्र')}" type="number" inputmode="numeric" min="0" max="120" required><button class="btn">${tr('Send', 'भेजें')}</button></form><div class="quick">${AGE_BANDS.map((b) => `<button data-act="band" data-lo="${b.lo}" data-hi="${b.hi}">${L(b.l)}</button>`).join('')}</div>`
    : `<div class="quick">${q.options.map((o) => `<button data-act="answer" data-v="${o.v}">${L(o.l)}</button>`).join('')}</div>`;
  return `<div class="spread no-print">${c.history.length ? `<button class="ghost small" data-act="prev">← ${tr('Back', 'पीछे')}</button>` : back('', tr('Today', 'आज'))}<span class="muted">${esc(displayName(c))} · ${tr(`up to ${left} left`, `अधिकतम ${left} बाकी`)}</span></div>
  <div class="chat">${chips}${past}<div class="bubble arzi now"><h1 tabindex="-1">${esc(text)}</h1>${q.help ? `<small>${esc(L(q.help))}</small>` : ''}${speakBtn(text)}</div></div>
  <div class="reply">${choices}<div class="quick"><button class="dk" data-act="answer" data-v="dk">${tr('Don’t know', 'पता नहीं')}</button></div></div>`;
}

/* ---------- Case file ---------- */
function reasonList(r, c) {
  const icon = { pass: '✓', unknown: '?', fail: '✕', pending: '·' };
  return `<ul class="reasons">${r.reasons.map(({ cond, result }) => {
    const q = QUESTIONS.find((x) => x.id === cond.q);
    const opt = q.options?.find((o) => o.v === c.answers[cond.q]);
    const hint = result === 'unknown' ? (opt?.fix ?? q.find) : null;
    return `<li class="${result}"><b aria-hidden="true">${icon[result]}</b><span>${esc(L(cond.why))}${hint ? `<small>${esc(L(hint))}</small>` : ''}</span></li>`;
  }).join('')}</ul>`;
}

const TABS = [['now', () => tr('Now', 'अभी')], ['benefits', () => tr('Benefits', 'लाभ')], ['papers', () => tr('Papers', 'काग़ज़')], ['docs', () => tr('Documents', 'दस्तावेज़')], ['story', () => tr('Timeline', 'समयरेखा')]];

export function viewCase(c, tab = 'now') {
  const results = assess(c.answers);
  const status = caseStatus(c);
  const body = { now: tabNow, benefits: tabBenefits, papers: tabPapers, docs: tabDocs, story: tabStory }[tab] ?? tabNow;
  return `${back('people', tr('People', 'लोग'))}<div class="spread"><div><p class="eyebrow">${esc(c.place || tr('Case file', 'केस फ़ाइल'))}</p><h1 tabindex="-1">${esc(displayName(c))}</h1></div><a class="btn small" href="#/inbox/${c.id}">+ ${tr('Paper', 'काग़ज़')}</a></div>
  <nav class="tabs" aria-label="${tr('Case sections', 'केस के भाग')}">${TABS.map(([id, l]) => `<a href="#/c/${c.id}/t/${id}" class="${id === tab ? 'on' : ''}" ${id === tab ? 'aria-current="page"' : ''}>${l()}</a>`).join('')}</nav>${body(c, results, status)}`;
}

function tabNow(c, results, status) {
  const top = status.urgent[0] ?? status.items.find((i) => i.action.code !== 'done');
  const deadlines = (c.deadlines ?? []).filter((d) => !d.done).sort((a, b) => a.iso.localeCompare(b.iso));
  const money = moneySummary(results);
  const bits = [money.yearly && tr(`${inr(money.yearly)} a year`, `${inr(money.yearly)} सालाना`), money.once && tr(`${inr(money.once)} one time`, `एक बार ${inr(money.once)}`)].filter(Boolean).join(' + ');
  const say = top ? `${schemeName(top.sid)}. ${actionText(top.action)}.` : '';
  return `${top ? `<a class="hero-card ${top.action.urgent ? 'urgent' : ''}" href="#/c/${c.id}/a/${top.sid}"><small>${tr('Most important now', 'अभी सबसे ज़रूरी')}</small><strong>${esc(actionText(top.action))}</strong><span>${esc(schemeName(top.sid))} →</span></a>` : `<p class="empty">${tr('No open step right now.', 'अभी कोई कदम बाकी नहीं।')}</p>`}
  ${deadlines.length ? `<section><h2>${tr('Deadlines', 'समय सीमाएँ')}</h2><ul class="tasks">${deadlines.map((d) => { const n = daysLeft(d.iso); return `<li class="task ${n < 0 ? 'late' : n <= 7 ? 'soon' : ''}"><time>${countdown(n)}</time><span><strong>${esc(deadlineLabel(d))}</strong><small>${fmtDate(d.iso)}</small></span><button class="ghost small" data-act="deadlineDone" data-id="${d.id}">${tr('Done', 'हो गया')}</button></li>`; }).join('')}</ul><button class="ghost small" data-act="ics">📅 ${tr('Add to phone calendar', 'फ़ोन कैलेंडर में जोड़ें')}</button></section>` : ''}
  ${c.meds?.length ? `<a class="line strong" href="#/c/${c.id}/meds">💊 ${tr(`Medicine chart (${c.meds.length})`, `दवा चार्ट (${c.meds.length})`)}</a>` : ''}
  ${bits ? `<section class="summary"><p>${tr('Worth pursuing', 'प्रयास करने योग्य')}</p><strong>${bits}</strong><small>${tr('Central amount for likely benefits. Many states add more.', 'संभावित लाभों की केंद्रीय राशि। कई राज्य और जोड़ते हैं।')}</small></section>` : ''}
  <div class="row">${speakBtn(say)}<button class="ghost small" data-act="share">↗ ${tr('Share update', 'जानकारी भेजें')}</button></div>`;
}

function tabBenefits(c, results) {
  const active = activeResults(results);
  const alts = results.filter((r) => r.alternativeTo);
  const not = results.filter((r) => r.status === 'no');
  const card = (r) => {
    const st = STATUS[r.status]();
    const act = nextAction(appOf(c, r.scheme.id), missingDocs(r.scheme, c.docs));
    return `<article class="card ${st.cls}"><div class="spread"><h3>${esc(L(r.scheme.name))}</h3><span class="tag ${st.cls}">${st.text}</span></div><p class="benefit">${esc(benefitText(r))}</p>${reasonList(r, c)}<a class="btn alt wide" href="#/c/${c.id}/a/${r.scheme.id}">${esc(actionText(act))} →</a></article>`;
  };
  return `<div class="stack">${active.map(card).join('') || `<p class="empty">${tr('No listed benefit matches yet. State schemes may still apply.', 'अभी कोई सूचीबद्ध योजना मेल नहीं खाती। राज्य की योजनाएँ लागू हो सकती हैं।')}</p>`}</div>
  ${alts.length ? `<section><h2>${tr('Other options', 'अन्य विकल्प')}</h2><p class="muted">${tr('Usually only one of these pensions can be drawn at a time. Ask which is better in your state.', 'आमतौर पर इनमें से एक ही पेंशन मिलती है। पूछें कि आपके राज्य में कौन-सी बेहतर है।')}</p>${alts.map((r) => `<a class="line" href="#/c/${c.id}/a/${r.scheme.id}">${esc(L(r.scheme.name))} · ${esc(benefitText(r))}</a>`).join('')}</section>` : ''}
  <details><summary>${tr(`Why ${not.length} others do not fit`, `${not.length} अन्य योजनाएँ क्यों नहीं`)}</summary>${not.map((r) => `<div class="not"><strong>${esc(L(r.scheme.name))}</strong>${reasonList({ reasons: r.reasons.filter((x) => x.result === 'fail') }, c)}</div>`).join('')}</details>
  <div class="row foot"><button class="ghost small" data-act="redo">${tr('Change answers', 'जवाब बदलें')}</button><button class="ghost small danger" data-act="delete">${tr('Delete this person', 'यह रिकॉर्ड हटाएँ')}</button></div>`;
}

function tabPapers(c) {
  return `${c.papers.length ? `<ul class="cards gap">${[...c.papers].reverse().map((p) => { const a = analyzePaper(p.text, { today: p.addedOn }); return `<li><a class="card link ${a.scam.level === 'high' ? 'urgent' : ''}" href="#/c/${c.id}/p/${p.id}"><strong>${esc(meaning(a).kind)}</strong><span>${fmtDate(p.addedOn)}${p.applied ? ` · ${tr('added to case', 'केस में जोड़ा')}` : ''}</span></a></li>`; }).join('')}</ul>` : `<p class="empty">${tr('Every letter, notice or hospital sheet can live here.', 'हर पत्र, नोटिस या अस्पताल का पर्चा यहाँ रह सकता है।')}</p>`}<a class="btn wide" href="#/inbox/${c.id}">+ ${tr('Add a paper', 'काग़ज़ जोड़ें')}</a>`;
}

function tabDocs(c, results) {
  const schemes = activeResults(results).map((r) => r.scheme);
  const needed = [...new Set([...schemes.flatMap((s) => [...s.docs, ...s.docs.flatMap((d) => DOCS[d].requires)]), ...Object.values(c.apps).flatMap((a) => a.needs ?? [])])];
  const plan = docPlan(schemes, c.docs);
  return `<section><h2>${tr('Document wallet', 'दस्तावेज़ सूची')}</h2><p class="muted">${tr('Tick what is in hand. Arzi records only that it exists, never its number.', 'जो मौजूद है उसे चुनें। अर्ज़ी केवल उसका होना दर्ज करती है, नंबर नहीं।')}</p><div class="docs">${needed.map((d) => `<label class="check"><input type="checkbox" data-doc="${d}" ${c.docs[d] ? 'checked' : ''}><span>${esc(docName(d))}</span></label>`).join('')}</div></section>
  <section><h2>${tr('Shortest path', 'सबसे छोटा रास्ता')}</h2>${plan.ready.length ? `<p class="ready">✓ ${tr('Ready to apply', 'आवेदन के लिए तैयार')}: ${plan.ready.map((id) => esc(schemeName(id))).join(', ')}</p>` : ''}
  ${plan.steps.length ? `<ol class="plan">${plan.steps.map((s) => `<li><strong>${esc(docName(s.doc))}</strong><span>${esc(L(DOCS[s.doc].how))}</span><small>${s.unlocks.length ? `${tr('Completes', 'इससे पूरा होगा')}: ${s.unlocks.map((id) => esc(schemeName(id))).join(', ')}` : `${tr('Needed for', 'इसके लिए ज़रूरी')}: ${s.helps.map((id) => esc(schemeName(id))).join(', ')}`}</small></li>`).join('')}</ol>` : ''}</section>`;
}

function tabStory(c) {
  const label = (e) => ({
    opened: () => tr('Case opened', 'केस खोला गया'), paper: () => `${tr('Paper added', 'काग़ज़ जोड़ा')}: ${meaning(analyzePaper(e.paper.text, { today: e.paper.addedOn })).kind}`,
    visit: () => `${tr('Office visit', 'कार्यालय यात्रा')}: ${schemeName(e.sid)}`, filed: () => `${tr('Filed', 'जमा')}: ${schemeName(e.sid)}`,
    rejected: () => `${tr('Rejected', 'अस्वीकृत')}: ${schemeName(e.sid)}`, approved: () => `${tr('Decision received', 'निर्णय मिला')}: ${schemeName(e.sid)}`, deadline: () => deadlineLabel(e.d),
  }[e.kind]());
  const today = toISO();
  return `<ol class="timeline">${timeline(c).map((e) => `<li class="${e.on > today ? 'future' : ''}"><time>${fmtDate(e.on)}</time><span>${esc(label(e))}</span></li>`).join('')}</ol>`;
}

/* ---------- Application ---------- */
const STAGES = ['prep', 'visit', 'submitted', 'approved', 'paid'];
function stepper(app) {
  const labels = [tr('Documents', 'दस्तावेज़'), tr('Visit', 'मुलाक़ात'), tr('Filed', 'जमा'), tr('Decision', 'निर्णय'), tr('Received', 'प्राप्त')];
  const at = app.stage === 'rejected' ? 3 : app.stage === 'prep' && app.visitOn ? 1 : STAGES.indexOf(app.stage);
  return `<ol class="stepper">${labels.map((l, i) => `<li class="${i < at || app.stage === 'paid' ? 'done' : i === at ? 'now' : ''}">${l}</li>`).join('')}</ol>`;
}

export function viewApp(c, s) {
  const app = appOf(c, s.id);
  const r = assess(c.answers).find((x) => x.scheme.id === s.id);
  const action = nextAction(app, missingDocs(s, c.docs));
  const filed = ['submitted', 'approved', 'paid', 'rejected'].includes(app.stage);
  const letters = action.letters.map((k) => `<a class="line" href="#/c/${c.id}/a/${s.id}/l/${k}">✎ ${esc(L(LETTER_NAMES[k]))}</a>`).join('');
  const docList = [...new Set([...s.docs, ...s.docs.flatMap((d) => DOCS[d].requires)])];
  const needs = app.needs?.length ? `<section class="callout"><h2>${tr('The office asked for', 'कार्यालय ने माँगा')}</h2>${app.reason ? `<blockquote>${esc(app.reason)}</blockquote>` : ''}<div class="docs">${app.needs.map((d) => `<label class="check"><input type="checkbox" data-doc="${d}" ${c.docs[d] ? 'checked' : ''}><span>${esc(docName(d))}${c.docs[d] ? `<small>${tr('Already in hand', 'पहले से मौजूद')}</small>` : `<small>${esc(L(DOCS[d].how))}</small>`}</span></label>`).join('')}</div><button class="btn wide" data-act="replied">${tr('Reply handed in', 'उत्तर जमा कर दिया')}</button></section>` : '';
  const prep = `<section><h2>${tr('Documents to carry', 'साथ ले जाने वाले दस्तावेज़')}</h2><div class="docs">${docList.map((d) => `<label class="check"><input type="checkbox" data-doc="${d}" ${c.docs[d] ? 'checked' : ''}><span>${esc(docName(d))}${c.docs[d] ? '' : `<small>${esc(L(DOCS[d].how))}</small>`}</span></label>`).join('')}</div><p class="muted">${tr('Lists differ by state. Confirm with the office, and carry photocopies.', 'सूची राज्य के अनुसार बदलती है। कार्यालय से पुष्टि करें और फ़ोटोकॉपी रखें।')}</p></section>
  <section><h2>${tr('Where to go', 'कहाँ जाएँ')}</h2><p>${esc(L(s.office))}</p><h3>${tr('What to say', 'क्या कहें')}</h3><blockquote>${esc(L(s.script))}</blockquote>${speakBtn(L(s.script))}</section>
  <section class="callout"><h2>${tr('Go together', 'साथ जाएँ')}</h2><p>${tr('In a Delhi study, form help plus going along to the office did the most to get applications completed.', 'दिल्ली के एक अध्ययन में फ़ॉर्म की मदद और कार्यालय तक साथ जाने से सबसे ज़्यादा आवेदन पूरे हुए।')}</p><form data-form="visit" class="stack"><label>${tr('Visit date', 'जाने की तारीख़')}<input type="date" name="visitOn" value="${esc(app.visitOn || '')}" required></label><label>${tr('Who will go along?', 'साथ कौन जाएगा?')}<input name="companion" value="${esc(app.companion || '')}" maxlength="80"></label><button class="btn alt">${tr('Save plan', 'योजना सहेजें')}</button></form></section>
  <a class="btn alt wide" href="#/c/${c.id}/a/${s.id}/packet">🖨 ${tr('Print application packet', 'आवेदन पैकेट प्रिंट करें')}</a>
  <section><h2>${tr('Application handed in?', 'आवेदन जमा हो गया?')}</h2><form data-form="filed" class="stack"><label>${tr('Date filed', 'जमा करने की तारीख़')}<input type="date" name="submittedOn" value="${app.visitOn && app.visitOn < toISO() ? app.visitOn : toISO()}" max="${toISO()}" required></label><label>${tr('Office', 'कार्यालय')}<input name="office" value="${esc(app.office || '')}" maxlength="80"></label><label>${tr('Receipt number, if given', 'रसीद संख्या, अगर मिली हो')}<input name="receipt" maxlength="60"></label><button class="btn">${tr('Mark as filed', 'जमा दर्ज करें')}</button></form></section>`;
  const after = `<section><dl class="facts"><dt>${tr('Filed', 'जमा')}</dt><dd>${fmtDate(app.submittedOn) || '—'}</dd><dt>${tr('Office', 'कार्यालय')}</dt><dd>${esc(app.office || '—')}</dd><dt>${tr('Receipt', 'रसीद')}</dt><dd>${esc(app.receipt || '—')}</dd></dl>
  ${app.stage === 'submitted' ? `<h2>${tr('Any news from the office?', 'कार्यालय से कोई जानकारी?')}</h2><a class="btn wide" href="#/inbox/${c.id}">+ ${tr('Add the paper they sent', 'उनका भेजा काग़ज़ जोड़ें')}</a><div class="row"><button class="btn alt" data-act="stage" data-v="approved">${tr('Approved', 'स्वीकृत')}</button><button class="btn alt" data-act="stage" data-v="rejected">${tr('Rejected', 'अस्वीकृत')}</button></div>` : ''}
  ${app.stage === 'approved' ? `<button class="btn" data-act="stage" data-v="paid">${tr('Benefit received', 'लाभ मिल गया')}</button>` : ''}<button class="ghost small" data-act="stage" data-v="prep">${tr('Correct this status', 'स्थिति ठीक करें')}</button></section>`;
  return `${back(`c/${c.id}/t/benefits`, esc(displayName(c)))}<p class="eyebrow">${STATUS[r.status]?.().text ?? ''}</p><h1 tabindex="-1">${esc(L(s.name))}</h1><p class="benefit">${esc(benefitText(r))}</p>${stepper(app)}
  <section class="next ${action.urgent ? 'urgent' : ''}"><small>${tr('Next step', 'अगला कदम')}</small><strong>${esc(actionText(action))}</strong>${['escalate', 'remind'].includes(action.code) ? `<p>${tr('These are Arzi’s suggested checkpoints, not legal deadlines.', 'ये अर्ज़ी के सुझाए पड़ाव हैं, क़ानूनी समय सीमा नहीं।')}</p>` : ''}${letters}</section>${needs}${filed ? after : prep}
  <p class="muted src">${esc(L(s.note))} <a href="${s.source}" target="_blank" rel="noopener">${tr('Source', 'स्रोत')}</a>. ${tr('Checked', 'जाँचा गया')} ${fmtDate(RULES_CHECKED)}.</p>`;
}

export function letterText(kind, c, s) {
  const app = appOf(c, s.id);
  const ids = kind === 'reply' ? app.needs ?? [] : s.docs;
  const docNames = ids.length ? ids.map(docName) : ['____________'];
  return buildLetter(kind, { person: { name: c.name, place: c.place }, scheme: s, app, docNames, lang: S.lang, today: fmtDate(toISO()), formatDate: fmtDate });
}
const letterTools = () => `<div class="row no-print"><button class="btn" data-act="print">🖨 ${tr('Print', 'प्रिंट')}</button><button class="btn alt" data-act="copy">${tr('Copy', 'कॉपी')}</button></div>`;

export function viewLetter(c, s, kind) {
  const help = {
    rti: tr('Send it to the office’s Public Information Officer. The Act generally requires a reply within 30 days. Fees and forms differ by state.', 'इसे कार्यालय के जन सूचना अधिकारी को दें। अधिनियम के अनुसार सामान्यतः 30 दिन में जवाब देना होता है। शुल्क और प्रारूप राज्य के अनुसार अलग हैं।'),
    grievance: s.scale === 'central' ? tr('Paste this into CPGRAMS (pgportal.gov.in). The target for grievances is 21 days.', 'इसे CPGRAMS (pgportal.gov.in) में डालें। शिकायतों का लक्ष्य 21 दिन है।') : tr('This scheme runs through the state, so use your state’s grievance portal or helpline.', 'यह योजना राज्य के माध्यम से चलती है, इसलिए राज्य के शिकायत पोर्टल या हेल्पलाइन का उपयोग करें।'),
  }[kind];
  return `${back(`c/${c.id}/a/${s.id}`, esc(L(s.name)))}<h1 tabindex="-1" class="no-print">${esc(L(LETTER_NAMES[kind]))}</h1><p class="muted no-print">${help ? `${esc(help)} ` : ''}${tr('Read it with the applicant and correct anything wrong. This is a draft, not legal advice.', 'आवेदक के साथ पढ़ें और ग़लती ठीक करें। यह मसौदा है, क़ानूनी सलाह नहीं।')}</p>${letterTools()}<div class="paper" id="letter" contenteditable="true" spellcheck="false">${esc(letterText(kind, c, s))}</div>`;
}

export function viewPacket(c, s) {
  const app = appOf(c, s.id);
  return `${back(`c/${c.id}/a/${s.id}`, esc(L(s.name)))}<div class="row no-print"><button class="btn" data-act="print">🖨 ${tr('Print packet', 'पैकेट प्रिंट करें')}</button></div>
  <article class="paper packet"><p class="eyebrow">${tr('Application packet', 'आवेदन पैकेट')}</p><h1 tabindex="-1">${esc(L(s.name))}</h1><dl class="facts"><dt>${tr('Applicant', 'आवेदक')}</dt><dd>${esc(c.name || '____________')}</dd><dt>${tr('Place', 'स्थान')}</dt><dd>${esc(c.place || '____________')}</dd><dt>${tr('Visit', 'मुलाक़ात')}</dt><dd>${fmtDate(app.visitOn) || '____________'}</dd><dt>${tr('Going along', 'साथ में')}</dt><dd>${esc(app.companion || '____________')}</dd></dl>
  <h2>${tr('Carry these, with photocopies', 'ये साथ रखें, फ़ोटोकॉपी सहित')}</h2><ul class="tick">${s.docs.map((d) => `<li>${c.docs[d] ? '☑' : '☐'} ${esc(docName(d))}</li>`).join('')}</ul><h2>${tr('Where to go', 'कहाँ जाएँ')}</h2><p>${esc(L(s.office))}</p><h2>${tr('What to say', 'क्या कहें')}</h2><blockquote>${esc(L(s.script))}</blockquote>
  <h2>${tr('Before leaving the office', 'कार्यालय से निकलने से पहले')}</h2><ul class="tick"><li>☐ ${tr('Get a dated, stamped receipt', 'तारीख़ और मुहर वाली रसीद लें')}</li><li>☐ ${tr('Write down the officer’s name and desk', 'अधिकारी का नाम और टेबल लिखें')}</li><li>☐ ${tr('Ask when to check again', 'पूछें कि दोबारा कब आना है')}</li></ul><div class="receipt">${tr('Receipt number', 'रसीद संख्या')}: ____________ &nbsp; ${tr('Date', 'तारीख़')}: ____________</div><div class="pagebreak"></div><div class="letter">${esc(letterText('request', c, s))}</div></article>`;
}

/* ---------- Papers ---------- */
export function viewInbox(id) {
  const target = id ?? S.target;
  const opts = S.db.cases.map((c) => `<option value="${c.id}" ${c.id === target ? 'selected' : ''}>${esc(displayName(c))}</option>`).join('');
  return `<h1 tabindex="-1">${tr('Add a paper', 'काग़ज़ जोड़ें')}</h1><p class="muted">${tr('Letter, notice, message or hospital sheet. Arzi reads the text on this device.', 'पत्र, नोटिस, संदेश या अस्पताल का पर्चा। अर्ज़ी इसे इसी डिवाइस पर पढ़ती है।')}</p>
  <section class="scan" aria-labelledby="scan-h"><h2 id="scan-h" class="sr-only">${tr('Scan', 'स्कैन')}</h2>
    <div class="row"><label class="btn">📷 ${tr('Scan paper', 'काग़ज़ स्कैन करें')}<input type="file" accept="image/*" capture="environment" data-scan hidden></label><label class="btn alt">🖼 ${tr('Choose photo', 'फ़ोटो चुनें')}<input type="file" accept="image/*" data-scan hidden></label></div>
    <p class="muted">🔒 ${tr('Read on this phone. The photo is never uploaded or saved.', 'इसी फ़ोन पर पढ़ा जाता है। फ़ोटो न अपलोड होती है, न सहेजी जाती है।')}</p>
    <div id="scan-status" class="scan-status" role="status" aria-live="polite" hidden></div>
    ${S.scanned ? `<p class="${S.scanned.confidence < 60 ? 'alert' : 'tip'}">${S.scanned.confidence < 60 ? tr('The photo was hard to read. Fix the text below, or retake it flat, close and in good light.', 'फ़ोटो साफ़ नहीं पढ़ी गई। नीचे टेक्स्ट ठीक करें, या समतल, पास से और अच्छी रोशनी में दोबारा लें।') : tr('Scanned. Check the text against the paper, especially dates, names and numbers.', 'स्कैन हो गया। काग़ज़ से मिलाकर देखें, ख़ासकर तारीख़, नाम और नंबर।')}</p>` : ''}
  </section>
  <form data-form="paper" class="stack"><label>${tr('Text of the paper', 'काग़ज़ का टेक्स्ट')}<textarea name="text" rows="8" maxlength="12000" required>${esc(S.draft)}</textarea></label><label>${tr('Whose case is this?', 'यह किसका मामला है?')}<select name="target"><option value="">${tr('Just check it, do not save', 'केवल जाँचें, सहेजें नहीं')}</option>${opts}</select></label><button class="btn">${tr('Read this paper', 'यह काग़ज़ पढ़ें')}</button></form>
  <details class="tipbox"><summary>${tr('Using Google Lens or Gemini instead?', 'Google Lens या Gemini इस्तेमाल करते हैं?')}</summary><p>${tr('You can paste or share text from them, but they may send the photo to Google. For private papers, scanning here is safer.', 'आप उनसे टेक्स्ट चिपका या शेयर कर सकते हैं, पर वे फ़ोटो Google को भेज सकते हैं। निजी काग़ज़ों के लिए यहीं स्कैन करना सुरक्षित है।')}</p></details>
  <section><h2>${tr('Try a sample', 'नमूना आज़माएँ')}</h2><div class="quick left"><button data-act="scanSample">📷 ${tr('Scan a sample photo', 'नमूना फ़ोटो स्कैन करें')}</button>${samplePapers().map((p) => `<button data-act="samplePaper" data-id="${p.id}">${esc(L(p.title))}</button>`).join('')}</div></section>`;
}

export function meaning(a) {
  const m = {
    rejection: [tr('Rejection', 'अस्वीकृति'), tr('The office did not accept this application.', 'कार्यालय ने यह आवेदन स्वीकार नहीं किया।'), tr('Check the reason, gather what is asked for, and reply before the deadline.', 'कारण देखें, माँगे गए काग़ज़ जुटाएँ और समय सीमा से पहले उत्तर दें।')],
    missing: [tr('Documents requested', 'दस्तावेज़ माँगे गए'), tr('The office needs more documents before it can continue.', 'आगे बढ़ने के लिए कार्यालय को और दस्तावेज़ चाहिए।'), tr('Collect them and hand them in. Ask for a dated receipt.', 'इन्हें जुटाकर जमा करें और तारीख़ वाली रसीद लें।')],
    approval: [tr('Approval', 'स्वीकृति'), tr('This paper says the request was approved.', 'इस काग़ज़ के अनुसार अनुरोध स्वीकृत हुआ।'), tr('Keep it safe and check that the benefit arrives.', 'इसे सँभालकर रखें और देखें कि लाभ मिलता है या नहीं।')],
    payment: [tr('Payment', 'भुगतान'), tr('This paper says money was paid or released.', 'इस काग़ज़ के अनुसार राशि दी गई है।'), tr('Check the bank account or passbook.', 'बैंक खाता या पासबुक देखें।')],
    hearing: [tr('Call to appear', 'उपस्थिति की सूचना'), tr('You are being asked to appear somewhere.', 'आपको कहीं उपस्थित होने को कहा गया है।'), tr('Note the date, carry this paper, and take someone along.', 'तारीख़ नोट करें, यह काग़ज़ साथ रखें और किसी को साथ ले जाएँ।')],
    medical: [tr('Hospital paper', 'अस्पताल का काग़ज़'), tr('This paper has care instructions from a hospital.', 'इसमें अस्पताल के देखभाल निर्देश हैं।'), tr('Follow what is written, and ask the doctor or pharmacist if anything is unclear.', 'जैसा लिखा है वैसा करें। कुछ स्पष्ट न हो तो डॉक्टर या फ़ार्मासिस्ट से पूछें।')],
    education: [tr('School notice', 'स्कूल की सूचना'), tr('This is a notice about school or a scholarship.', 'यह स्कूल या छात्रवृत्ति की सूचना है।'), tr('Collect the listed papers and submit them before the last date.', 'सूची के काग़ज़ जुटाकर अंतिम तिथि से पहले जमा करें।')],
    housing: [tr('Housing notice', 'मकान का नोटिस'), tr('You are being asked to leave where you live.', 'आपसे रहने की जगह छोड़ने को कहा गया है।'), tr('Before the date, ask the District Legal Services Authority about free legal help.', 'तारीख़ से पहले ज़िला विधिक सेवा प्राधिकरण से मुफ़्त क़ानूनी मदद के बारे में पूछें।')],
    debt: [tr('Money demand', 'रक़म की माँग'), tr('This paper says money is owed.', 'इसके अनुसार रक़म बकाया है।'), tr('Check the amount with someone you trust before paying.', 'भुगतान से पहले किसी भरोसेमंद व्यक्ति से राशि जाँचें।')],
    unknown: [tr('Unclear paper', 'अस्पष्ट काग़ज़'), tr('Arzi could not tell what kind of paper this is.', 'अर्ज़ी समझ नहीं पाई कि यह किस तरह का काग़ज़ है।'), tr('Ask someone you trust to read it with you.', 'किसी भरोसेमंद व्यक्ति के साथ इसे पढ़ें।')],
  }[a.type];
  return { kind: m[0], says: m[1], next: m[2] };
}

function marked(text, spans) {
  let at = 0; let out = '';
  for (const s of [...spans].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (s.start < at) continue;
    out += `${esc(text.slice(at, s.start))}<mark class="${s.cls}" data-s="${s.start}" data-e="${s.end}">${esc(text.slice(s.start, s.end))}</mark>`;
    at = s.end;
  }
  return out + esc(text.slice(at));
}

export function medChart(meds) {
  const cell = (n) => (n ? `<b>${n}</b>` : '<i>—</i>');
  return `<div class="meds" role="table"><div role="row" class="mh"><span role="columnheader">${tr('Medicine', 'दवा')}</span><span role="columnheader">☀️<small>${tr('Morning', 'सुबह')}</small></span><span role="columnheader">🌤<small>${tr('Noon', 'दोपहर')}</small></span><span role="columnheader">🌙<small>${tr('Night', 'रात')}</small></span></div>${meds.map((m) => `<div role="row"><span role="cell"><strong>${esc(m.name)}</strong><small>${[m.food === 'after' ? tr('After food', 'खाने के बाद') : m.food === 'before' ? tr('Before food', 'खाने से पहले') : '', m.days ? tr(`${m.days} days`, `${m.days} दिन`) : ''].filter(Boolean).join(' · ')}</small></span><span role="cell">${cell(m.morning)}</span><span role="cell">${cell(m.noon)}</span><span role="cell">${cell(m.night)}</span></div>`).join('')}</div><p class="muted">${tr('Copied from the paper, not medical advice. Check it with the doctor or pharmacist.', 'यह काग़ज़ से लिया गया है, चिकित्सा सलाह नहीं। डॉक्टर या फ़ार्मासिस्ट से जाँच लें।')}</p>`;
}

export function viewMeds(c) {
  return `${back(`c/${c.id}`, esc(displayName(c)))}<h1 tabindex="-1">${tr('Medicine chart', 'दवा चार्ट')}</h1><p class="muted">${esc(displayName(c))}</p><div class="row no-print"><button class="btn" data-act="print">🖨 ${tr('Print', 'प्रिंट')}</button></div>${medChart(c.meds ?? [])}`;
}

export function viewPaper(c, p) {
  const a = analyzePaper(p.text, { today: p.addedOn });
  const m = meaning(a);
  const high = a.scam.level === 'high';
  const spans = [];
  const rows = [];
  const add = (label, value, span, cls = 'info') => { if (span) spans.push({ ...span, cls }); rows.push(`<div class="find"><span><small>${label}</small><strong>${esc(value)}</strong></span>${span ? `<button class="ghost small" data-act="where" data-start="${span.start}">${tr('Show where', 'कहाँ लिखा है')}</button>` : ''}</div>`); };
  const scamText = { secret: tr('Asks for a secret code or PIN', 'गुप्त कोड या पिन माँगता है'), fee: tr('Asks for a fee to release money', 'राशि के लिए शुल्क माँगता है'), threat: tr('Uses threats or rushes you', 'धमकी देता है या जल्दी करवाता है'), payment: tr('Gives a personal payment ID', 'निजी भुगतान आईडी देता है'), link: tr('Contains a suspicious link', 'संदिग्ध लिंक है'), arrest: tr('Threatens arrest. Real police never arrest by phone or video call', 'गिरफ़्तारी की धमकी। असली पुलिस फ़ोन या वीडियो कॉल पर गिरफ़्तार नहीं करती'), prize: tr('Promises a prize', 'इनाम का वादा करता है') };
  a.scam.signals.forEach((s) => add(tr('Warning sign', 'चेतावनी संकेत'), scamText[s.kind], s.span, 'danger'));
  if (!high) {
    if (a.deadline) add({ appear: tr('Appear on', 'उपस्थिति की तारीख़'), followup: tr('Review date', 'दोबारा जाँच की तारीख़') }[a.deadline.kind] ?? tr('Deadline', 'समय सीमा'), `${fmtDate(a.deadline.iso)} · ${countdown(daysLeft(a.deadline.iso))}${a.deadline.basis === 'stated' ? '' : a.deadline.basis === 'letter' ? tr(' (counted from the letter date)', ' (पत्र की तारीख़ से गिना गया)') : tr(' (counted from today, confirm it)', ' (आज से गिना गया, पुष्टि करें)')}`, a.deadline.span, 'date');
    if (a.reason) add(tr('Reason given', 'बताया गया कारण'), a.reason.text.replace(/\s+/g, ' '), a.reason, 'danger');
    a.needs.forEach((n) => add(tr('Needed', 'ज़रूरी'), docName(n.id), n.span, 'doc'));
    a.warnings.forEach((w) => add(tr('Get help if', 'मदद लें अगर'), w.text, w, 'danger'));
    if (a.scheme) add(tr('About', 'विषय'), schemeName(a.scheme.id), a.scheme.span);
    if (a.ref) add(tr('Reference', 'संदर्भ'), a.ref.value, a.ref.span);
    a.amounts.slice(0, 2).forEach((x) => add(tr('Amount', 'राशि'), inr(x.value), x.span));
    if (a.issuer) add(tr('From', 'भेजने वाला'), a.issuer.text, a.issuer);
  }
  a.meds.forEach((x) => spans.push({ ...x.span, cls: 'doc' }));
  const changes = c ? proposeChanges(a, c) : [];
  const changeText = (x) => ({ stage: () => tr(`Mark ${schemeName(x.sid)} as ${{ rejected: 'rejected', approved: 'approved', paid: 'received' }[x.stage]}`, `${schemeName(x.sid)} को ${{ rejected: 'अस्वीकृत', approved: 'स्वीकृत', paid: 'प्राप्त' }[x.stage]} दर्ज करें`),
    needs: () => tr(`Record what the office wants: ${x.docs.map(docName).join(', ')}${x.have.length ? `. Already in hand: ${x.have.map(docName).join(', ')}` : ''}`, `कार्यालय की माँग दर्ज करें: ${x.docs.map(docName).join(', ')}${x.have.length ? `। पहले से मौजूद: ${x.have.map(docName).join(', ')}` : ''}`),
    deadline: () => tr(`Add deadline: ${fmtDate(x.iso)}`, `समय सीमा जोड़ें: ${fmtDate(x.iso)}`), meds: () => tr(`Create a chart for ${x.count} medicines`, `${x.count} दवाओं का चार्ट बनाएँ`) }[x.kind]());
  const say = high ? tr('Warning. This looks like a scam. Do not pay and do not share any code.', 'सावधान। यह धोखाधड़ी लगती है। पैसे न दें और कोई कोड न बताएँ।') : `${m.says} ${a.reason ? a.reason.text.replace(/\s+/g, ' ') : ''} ${a.deadline ? `${tr('Deadline', 'समय सीमा')} ${fmtDate(a.deadline.iso)}.` : ''} ${m.next}`;
  const stageApp = changes.find((x) => x.kind === 'needs' || x.kind === 'stage');
  return `${c ? back(`c/${c.id}/t/papers`, esc(displayName(c))) : back('inbox', tr('Add a paper', 'काग़ज़ जोड़ें'))}<p class="eyebrow">${esc(high ? tr('Possible scam', 'संभावित धोखाधड़ी') : m.kind)}</p>
  <section class="verdict ${high ? 'bad' : a.scam.level === 'caution' ? 'warn' : ''}"><h1 tabindex="-1">${esc(high ? tr('Do not pay. Do not share any code.', 'पैसे न दें। कोई कोड न बताएँ।') : m.says)}</h1><p>${esc(high ? tr('This has several signs of a scam. Check directly with the office, using a number you already trust.', 'इसमें धोखाधड़ी के कई संकेत हैं। अपने भरोसेमंद नंबर से सीधे कार्यालय में जाँच करें।') : m.next)}</p>${a.scam.level === 'caution' ? `<p><strong>${tr('One or more warning signs were found. Check before you act.', 'कुछ चेतावनी संकेत मिले। कुछ करने से पहले जाँच लें।')}</strong></p>` : ''}${a.scam.level !== 'none' ? `<p><strong>${tr('Lost money or shared details? Call 1930 or report at cybercrime.gov.in.', 'पैसे गए या जानकारी दी? 1930 पर कॉल करें या cybercrime.gov.in पर शिकायत करें।')}</strong></p>` : ''}${speakBtn(say)}</section>
  ${p.scanned || p.masked ? `<p class="tip">${[p.scanned ? tr('Read from a photo. Check every date and number against the paper.', 'फ़ोटो से पढ़ा गया। हर तारीख़ और नंबर काग़ज़ से मिलाएँ।') : '', p.masked ? tr(`🔒 ${p.masked} identity number${p.masked > 1 ? 's were' : ' was'} hidden before saving.`, `🔒 सहेजने से पहले ${p.masked} पहचान नंबर छिपाए गए।`) : ''].filter(Boolean).join(' ')}</p>` : ''}
  ${rows.length ? `<section><h2>${tr('What Arzi found', 'अर्ज़ी को क्या मिला')}</h2>${rows.join('')}</section>` : ''}
  ${a.meds.length ? `<section><h2>${tr('Medicine chart', 'दवा चार्ट')}</h2>${medChart(a.meds)}${a.unreadMeds ? `<p class="alert">${tr(`${a.unreadMeds} medicine line(s) could not be read. Check them on the paper.`, `${a.unreadMeds} दवा की पंक्ति पढ़ी नहीं जा सकी। उन्हें काग़ज़ पर देखें।`)}</p>` : ''}</section>` : a.unreadMeds ? `<p class="alert">${tr('Medicine lines could not be read. Check them on the paper.', 'दवा की पंक्तियाँ पढ़ी नहीं जा सकीं। उन्हें काग़ज़ पर देखें।')}</p>` : ''}
  ${c && !high ? (p.applied ? `<section class="next"><small>${tr('Case updated', 'केस अपडेट हुआ')}</small><strong>${tr('This paper is now part of the case.', 'यह काग़ज़ अब केस का हिस्सा है।')}</strong>${stageApp ? `<a class="line" href="#/c/${c.id}/a/${stageApp.sid}">${tr('Open next step and reply', 'अगला कदम और उत्तर खोलें')} →</a>` : `<a class="line" href="#/c/${c.id}">${tr('Open case', 'केस खोलें')} →</a>`}</section>` : changes.length ? `<section class="callout"><h2>${tr('Update the case?', 'केस अपडेट करें?')}</h2><ul class="tick changes">${changes.map((x) => `<li>→ ${esc(changeText(x))}</li>`).join('')}</ul><button class="btn wide" data-act="applyPaper">${tr('Confirm and update', 'पुष्टि कर अपडेट करें')}</button></section>` : '') : ''}
  <section><h2>${tr('The original paper', 'मूल काग़ज़')}</h2><div class="original" id="original">${marked(p.text, spans)}</div></section>`;
}

/* ---------- About ---------- */
export function viewAbout() {
  return `${back('', tr('Today', 'आज'))}<h1 tabindex="-1">${tr('About Arzi', 'अर्ज़ी के बारे में')}</h1><p class="lead">${tr('Arzi means a petition. It helps a trusted person carry a problem through to an outcome.', 'अर्ज़ी का मतलब है आवेदन। यह भरोसेमंद व्यक्ति को समस्या का नतीजा निकलने तक साथ देती है।')}</p>
  <section><h2>${tr('What it can and cannot say', 'यह क्या कह सकती है और क्या नहीं')}</h2><p>${tr(`Results are guidance from published central rules, last checked on ${fmtDate(RULES_CHECKED)}. Paper reading uses fixed rules and can miss things, so always check the highlighted original. Only the office, doctor or a lawyer can decide.`, `नतीजे प्रकाशित केंद्रीय नियमों पर आधारित मार्गदर्शन हैं, जो ${fmtDate(RULES_CHECKED)} को जाँचे गए। काग़ज़ पढ़ने में तय नियम लगते हैं और कुछ छूट सकता है, इसलिए मूल काग़ज़ ज़रूर देखें। फ़ैसला कार्यालय, डॉक्टर या वकील ही कर सकते हैं।`)}</p></section>
  <section><h2>${tr('Privacy', 'निजता')}</h2><p>${tr('Everything stays in this browser. There is no account, server or analytics. Anyone using this device could open it, so delete records you no longer need.', 'सब कुछ इसी ब्राउज़र में रहता है। कोई खाता, सर्वर या एनालिटिक्स नहीं है। इस डिवाइस का उपयोग करने वाला इसे खोल सकता है, इसलिए ज़रूरत न हो तो रिकॉर्ड हटा दें।')}</p><div class="row"><button class="ghost small" data-act="export">${tr('Download backup', 'बैकअप डाउनलोड करें')}</button><button class="ghost small danger" data-act="wipe">${tr('Delete everything', 'सब कुछ हटाएँ')}</button></div></section>
  <section><h2>${tr('Sources', 'स्रोत')}</h2>${SCHEMES.map((s) => `<a class="line" href="${s.source}" target="_blank" rel="noopener">${esc(L(s.name))}</a>`).join('')}</section>`;
}
