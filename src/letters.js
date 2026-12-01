// Drafts for the applicant to read, correct and sign. Blanks are left for anything Arzi does not store.
const BLANK = '____________';

export const LETTER_NAMES = {
  request: { en: 'Application cover letter', hi: 'आवेदन का पत्र' },
  reminder: { en: 'Written reminder', hi: 'लिखित स्मरण पत्र' },
  rti: { en: 'RTI request for status', hi: 'स्थिति जानने के लिए RTI आवेदन' },
  grievance: { en: 'Grievance text', hi: 'शिकायत का पाठ' },
  reason: { en: 'Request for rejection reason', hi: 'अस्वीकृति का कारण माँगने का पत्र' },
  reply: { en: 'Reply to the office’s paper', hi: 'कार्यालय के पत्र का उत्तर' },
};

export function buildLetter(kind, { person, scheme, app = {}, docNames = [], lang = 'en', today, formatDate = (d) => d }) {
  const hi = lang === 'hi';
  const name = person.name || BLANK;
  const place = person.place || BLANK;
  const title = scheme.name[lang];
  const ack = app.receipt || BLANK;
  const filed = app.submittedOn ? formatDate(app.submittedOn) : BLANK;
  const head = hi
    ? `सेवा में,\nसंबंधित अधिकारी, ${BLANK}\n\nदिनांक: ${today}\n`
    : `To,\nThe Concerned Officer, ${BLANK}\n\nDate: ${today}\n`;
  const sign = hi
    ? `\n\nभवदीय/भवदीया,\n\nहस्ताक्षर या अंगूठा: ${BLANK}\nनाम: ${name}\nपता: ${place}\nफ़ोन: ${BLANK}`
    : `\n\nYours faithfully,\n\nSignature or thumb impression: ${BLANK}\nName: ${name}\nAddress: ${place}\nPhone: ${BLANK}`;
  const filedLine = hi
    ? `मैंने ${filed} को आवेदन जमा किया था। रसीद संख्या: ${ack}।`
    : `I submitted my application on ${filed}. Receipt number: ${ack}.`;

  const list = docNames.map((d) => `- ${d}`).join('\n');
  const noticeRef = app.paperRef || ack;
  const noticeDate = app.paperDate ? formatDate(app.paperDate) : BLANK;
  const body = {
    reply: hi
      ? `विषय: ${title} के संबंध में आपके पत्र का उत्तर\n\nमहोदय/महोदया,\n\nआपके दिनांक ${noticeDate} के पत्र, संदर्भ ${noticeRef}, के उत्तर में ये दस्तावेज़ संलग्न हैं:\n${list}\n\nकृपया मेरे आवेदन पर दोबारा विचार करें और तारीख़ व मुहर वाली रसीद दें।`
      : `Subject: Reply to your letter about ${title}\n\nSir or Madam,\n\nIn reply to your letter dated ${noticeDate}, reference ${noticeRef}, I enclose:\n${list}\n\nPlease reconsider my application and give me a dated, stamped receipt.`,
    request: hi
      ? `विषय: ${title} के लिए आवेदन\n\nमहोदय/महोदया,\n\nमैं ${name}, निवासी ${place}, ${title} के लिए आवेदन करना चाहता/चाहती हूँ। निर्धारित फ़ॉर्म और ये दस्तावेज़ संलग्न हैं:\n${docNames.map((d) => `- ${d}`).join('\n')}\n\nकृपया आवेदन स्वीकार कर तारीख़ और मुहर वाली रसीद दें।`
      : `Subject: Application for ${title}\n\nSir or Madam,\n\nI, ${name}, resident of ${place}, wish to apply for ${title}. The prescribed form and these documents are attached:\n${docNames.map((d) => `- ${d}`).join('\n')}\n\nPlease accept this application and give me a dated, stamped receipt.`,
    reminder: hi
      ? `विषय: ${title} के आवेदन की स्थिति\n\nमहोदय/महोदया,\n\n${filedLine} मुझे अब तक कोई निर्णय नहीं मिला है।\n\nकृपया लिखित में बताएँ कि आवेदन किस चरण पर है, क्या कोई दस्तावेज़ बाकी है, और निर्णय कब तक होगा।`
      : `Subject: Status of my application for ${title}\n\nSir or Madam,\n\n${filedLine} I have not yet received a decision.\n\nPlease tell me in writing what stage the application has reached, whether anything is missing, and when a decision is expected.`,
    rti: hi
      ? `सेवा में,\nजन सूचना अधिकारी, ${BLANK}\n\nदिनांक: ${today}\n\nविषय: सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के अंतर्गत आवेदन\n\n${filedLine} योजना: ${title}।\n\nकृपया यह सूचना दें:\n1. मेरे आवेदन की वर्तमान स्थिति।\n2. आवेदन पर अब तक हुई कार्रवाई, तारीख़ सहित।\n3. जिन अधिकारियों के पास आवेदन रहा, उनके नाम और पद।\n4. इस योजना में निर्णय की निर्धारित समय सीमा, यदि कोई हो।\n5. यदि आवेदन अस्वीकृत हुआ है, तो कारण और आदेश की प्रति।\n\nआवेदन शुल्क: ${BLANK} (BPL आवेदक प्रमाण लगाने पर शुल्क से मुक्त हैं।)`
      : `To,\nThe Public Information Officer, ${BLANK}\n\nDate: ${today}\n\nSubject: Application under Section 6(1) of the Right to Information Act, 2005\n\n${filedLine} Scheme: ${title}.\n\nPlease provide:\n1. The current status of my application.\n2. The action taken on it so far, with dates.\n3. The names and designations of the officers who have held it.\n4. The time limit, if any, set for deciding applications under this scheme.\n5. If it was rejected, the reasons and a copy of the order.\n\nApplication fee: ${BLANK} (Applicants below the poverty line are exempt on showing proof.)`,
    grievance: hi
      ? `${title} के मेरे आवेदन पर निर्णय नहीं हुआ है। ${filedLine} मैंने कार्यालय से संपर्क किया, पर स्थिति नहीं मिली। कृपया आवेदन की जाँच कराकर निर्णय और उसकी लिखित जानकारी दिलाएँ। कार्यालय: ${BLANK}।`
      : `No decision has been made on my application for ${title}. ${filedLine} I contacted the office but did not receive the status. Please have the application examined and ensure I am told the decision in writing. Office: ${BLANK}.`,
    reason: hi
      ? `विषय: ${title} के आवेदन की अस्वीकृति का कारण\n\nमहोदय/महोदया,\n\n${filedLine} मुझे बताया गया है कि आवेदन स्वीकार नहीं हुआ।\n\nकृपया लिखित कारण, आदेश की प्रति, और दोबारा आवेदन या अपील का तरीका बताएँ।`
      : `Subject: Reason for rejection of my application for ${title}\n\nSir or Madam,\n\n${filedLine} I have been told it was not accepted.\n\nPlease give me the reason in writing, a copy of the order, and the way to reapply or appeal.`,
  }[kind];

  if (kind === 'grievance') return `${body}\n\n${hi ? 'नाम' : 'Name'}: ${name}\n${hi ? 'पता' : 'Address'}: ${place}`;
  return kind === 'rti' ? body + sign : head + '\n' + body + sign;
}

export function buildCollectiveLetter({ office, waiting, avgDays, blocker, blockerCount, lang = 'en', today }) {
  const hi = lang === 'hi';
  const lines = hi
    ? [waiting ? `- ${office || BLANK} में ${waiting} आवेदन औसतन ${avgDays} दिन से निर्णय की प्रतीक्षा में हैं।` : '', blocker ? `- ${blockerCount} लोग ${blocker} न होने के कारण आवेदन नहीं कर पा रहे हैं।` : '']
    : [waiting ? `- ${waiting} applications at ${office || BLANK} have waited an average of ${avgDays} days for a decision.` : '', blocker ? `- ${blockerCount} people cannot apply because they lack: ${blocker}.` : ''];
  const facts = lines.filter(Boolean).join('\n');
  return hi
    ? `सेवा में,\nज़िला समाज कल्याण अधिकारी, ${BLANK}\n\nदिनांक: ${today}\n\nविषय: हमारे क्षेत्र में योजना आवेदनों की समस्याएँ\n\nमहोदय/महोदया,\n\nहम समुदाय के सहयोगी लोगों के आवेदन में मदद करते हैं। हमारे रिकॉर्ड के अनुसार:\n${facts}\n\nअनुरोध है कि लंबित आवेदनों की समीक्षा हो और हमारे क्षेत्र में दस्तावेज़ शिविर लगाया जाए। व्यक्तिगत विवरण सहमति मिलने पर ही साझा किए जाएँगे।\n\nभवदीय,\n${BLANK}`
    : `To,\nThe District Social Welfare Officer, ${BLANK}\n\nDate: ${today}\n\nSubject: Problems with welfare applications in our area\n\nSir or Madam,\n\nWe are community helpers who assist people with applications. Our records show:\n${facts}\n\nWe request a review of pending applications and a document camp in our area. Individual details will be shared only with each person’s consent.\n\nYours faithfully,\n${BLANK}`;
}
