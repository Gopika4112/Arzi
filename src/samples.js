// Fictional demo content. No real people, offices or reference numbers.
import { addDays, toISO } from './engine.js';

const dmy = (iso) => iso.split('-').reverse().join('/');

export function samplePapers(today = toISO()) {
  const on = (n) => dmy(addDays(today, n));
  return [
    { id: 'rejection', title: { en: 'Pension rejection letter', hi: 'पेंशन अस्वीकृति पत्र' },
      text: `SAMPLE - Office of the Block Development Officer, Rampur\nDate: ${on(-3)}\nRef No: NSAP/RMP/2291\nSubject: Widow Pension application\n\nDear Applicant,\nYour application for Widow Pension is rejected because the death certificate of your husband is not attached.\nYou may submit the death certificate and proof of age within 30 days of this letter.` },
    { id: 'hindi', title: { en: 'Hindi notice: documents missing', hi: 'हिंदी सूचना: दस्तावेज़ बाकी' },
      text: `नमूना - कार्यालय खंड विकास अधिकारी, सीतापुर\nदिनांक: ${on(-2)}\nसंदर्भ संख्या: NSAP/STP/1187\nविषय: वृद्धावस्था पेंशन आवेदन\n\nआपके आवेदन में आधार कार्ड और बैंक पासबुक संलग्न नहीं हैं। कृपया 15 दिन के भीतर जमा करें।` },
    { id: 'discharge', title: { en: 'Hospital discharge sheet', hi: 'अस्पताल का डिस्चार्ज पर्चा' },
      text: `SAMPLE - District Hospital, Sitapur\nDischarge summary\nDate of discharge: ${on(-1)}\nDiagnosis: Diabetes with high blood pressure\n\nMedicines:\nTab Metformin 500 mg 1-0-1 after food x 30 days\nTab Amlodipine 5 mg 1-0-0 after food x 30 days\nSyp Lactulose 15 ml 0-0-1 x 7 days\n\nReview in OPD on ${on(14)}.\nReturn immediately if there is chest pain, fainting or confusion.` },
    { id: 'scam', title: { en: 'Suspicious pension message', hi: 'संदिग्ध पेंशन संदेश' },
      text: `SAMPLE MESSAGE: Your pension will be blocked within 24 hours. Pay Rs 499 processing fee to pensionhelp@ybl to continue. Share the OTP with our officer. Update now: bit.ly/pension-kyc-demo` },
    { id: 'scholarship', title: { en: 'Scholarship notice', hi: 'छात्रवृत्ति सूचना' },
      text: `SAMPLE - Government Girls School, Rampur\nDate: ${on(-1)}\nScholarship notice for Class 9 students\n\nStudents must submit the income certificate, marksheet and bank passbook.\nLast date: ${on(10)}.` },
    { id: 'eviction', title: { en: 'Notice to vacate', hi: 'मकान ख़ाली करने का नोटिस' },
      text: `SAMPLE NOTICE\nDate: ${on(-2)}\nYou are asked to vacate the room because of rent arrears of Rs 9,000.\nPlease vacate on or before ${on(12)}.` },
  ];
}

export const SAMPLE_STORY = {
  en: 'She is about 65 years old. Her husband, the family’s only earner, died at 52. They have a BPL card and Aadhaar, but no bank account.',
  hi: 'वे लगभग 65 साल की विधवा हैं। उनके पास बीपीएल कार्ड और आधार है, लेकिन बैंक खाता नहीं है।',
};

export function sampleCases(today = toISO(), uid = () => Math.random().toString(36).slice(2, 10)) {
  const ago = (n) => addDays(today, -n);
  const base = (sample, createdDaysAgo) => ({ id: uid(), sample, createdOn: ago(createdDaysAgo), history: [], heard: [], papers: [], deadlines: [] });
  const rampur = { en: 'Block Office, Rampur', hi: 'ब्लॉक कार्यालय, रामपुर' };
  const sitapur = { en: 'Block Office, Sitapur', hi: 'ब्लॉक कार्यालय, सीतापुर' };
  return [
    { ...base('kamla', 24), answers: { age: { lo: 60, hi: 69 }, gender: 'woman', widowed: 'yes', bpl: 'card', disability: 'none', breadwinner: 'yes1859' },
      docs: { aadhaar: true, bank: true, ageProof: true, bplProof: true, photo: true },
      apps: { ignwps: { stage: 'submitted', submittedOn: ago(20), receipt: 'NSAP/RMP/2291', office: rampur.en, companion: 'Asha' } } },
    { ...base('hari', 60), answers: { age: { lo: 72, hi: 72 }, gender: 'other', bpl: 'card', disability: 'none', breadwinner: 'no' },
      docs: { aadhaar: true, bank: true, ageProof: true, bplProof: true, photo: true },
      apps: { ignoaps: { stage: 'submitted', submittedOn: ago(47), receipt: 'SAMPLE-1042', office: sitapur.en }, vayvandana: { stage: 'paid', submittedOn: ago(20) } } },
    { ...base('gopal', 50), answers: { age: { lo: 68, hi: 68 }, gender: 'other', bpl: 'card', disability: 'none', breadwinner: 'no' },
      docs: { aadhaar: true, bank: true, ageProof: true, bplProof: true, photo: true }, apps: { ignoaps: { stage: 'submitted', submittedOn: ago(52), receipt: 'SAMPLE-1077', office: sitapur.en } } },
    { ...base('meena', 9), answers: { age: { lo: 52, hi: 52 }, gender: 'woman', widowed: 'yes', bpl: 'card', disability: 'none', breadwinner: 'yes1859', pregnant: 'no', unorganised: 'yes', formal: 'no' },
      docs: { aadhaar: true, bplProof: true, photo: true }, apps: {} },
    { ...base('sita', 7), answers: { age: { lo: 61, hi: 61 }, gender: 'woman', widowed: 'yes', bpl: 'card', disability: 'none', breadwinner: 'no' },
      docs: { aadhaar: true, bank: true, ageProof: true, bplProof: true, photo: true }, apps: {} },
    { ...base('sunita', 4), answers: { age: { lo: 24, hi: 24 }, gender: 'woman', bpl: 'no', pregnant: 'yes', childOrder: 'first', pmmvyCategory: 'yes', unorganised: 'no' },
      docs: { aadhaar: true, mcpCard: true }, apps: {} },
  ];
}

export const SAMPLE_NAMES = {
  kamla: { en: ['Kamla Devi (sample)', 'Rampur village'], hi: ['कमला देवी (नमूना)', 'रामपुर गाँव'] },
  hari: { en: ['Hari Lal (sample)', 'Ward 12, Sitapur'], hi: ['हरि लाल (नमूना)', 'वार्ड 12, सीतापुर'] },
  gopal: { en: ['Gopal Das (sample)', 'Ward 4, Sitapur'], hi: ['गोपाल दास (नमूना)', 'वार्ड 4, सीतापुर'] },
  meena: { en: ['Meena Bai (sample)', 'Rampur village'], hi: ['मीना बाई (नमूना)', 'रामपुर गाँव'] },
  sita: { en: ['Sita Kumari (sample)', 'Rampur village'], hi: ['सीता कुमारी (नमूना)', 'रामपुर गाँव'] },
  sunita: { en: ['Sunita Yadav (sample)', 'Lakhanpur'], hi: ['सुनीता यादव (नमूना)', 'लखनपुर'] },
};
