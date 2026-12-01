# Arzi

**Your phone's AI can read a paper. Arzi makes sure something happens next.**

Arzi is a free, offline-first case manager for community helpers, such as volunteers, ASHA workers and family members. It turns welfare letters, hospital sheets, school notices and suspicious messages into next steps, deadlines and replies, and keeps each person's case moving.

## Run it

No account, API key or build step is needed. The scanner files are already in `vendor/`.

```bash
python3 -m http.server 4173
```

Open <http://localhost:4173> and choose **Open the live demo**.

Run the tests with Node 20 or newer:

```bash
npm test
```

To update the scanner, change the versions in `package.json`, then:

```bash
npm install
```

```bash
npm run vendor
```

## What it does

- **Private scanning:** photograph a paper and Arzi reads English and Hindi on the phone with Tesseract.js. The photo is never uploaded or saved.
- **Automatic masking:** Aadhaar-like numbers, bank accounts and mobile numbers are hidden before anything is saved, keeping only the last four digits.
- **Today queue:** overdue actions and upcoming deadlines across everyone a helper supports.
- **Tell Arzi:** describe a person in plain English or Hindi. Arzi picks out the facts and asks only for what is missing.
- **Paper reader:** classifies a paper and finds deadlines, reasons, requested documents, references and amounts.
- **Show where:** every finding jumps to the exact words in the original.
- **Case update:** after confirmation, a paper changes the application status, adds deadlines and prepares a reply.
- **Scam check:** flags requests for codes, release fees, threats, "digital arrest" claims, personal payment IDs and suspicious links, and points to the 1930 cyber fraud helpline.
- **Medicine chart:** copies written doses such as `1-0-1` into a morning, noon and night chart. Unreadable lines are flagged, never guessed.
- **Benefits and documents:** explainable eligibility for 8 central schemes, plus the shortest document path.
- **Follow-up:** application packets, reminders, RTI and grievance drafts, and phone calendar export.
- **Community view:** shared document blockers, slow offices and a joint request using totals only.

## Reading papers privately

Arzi reads photos on the device with [Tesseract.js](https://github.com/naptha/tesseract.js) and its English and Hindi models, which ship with the app (about 16 MB, downloaded once and then cached for offline use). On the sample photo, the browser build read the letter in under a second at 94% confidence.

Arzi deliberately avoids Google Lens, the Gemini app and free AI APIs for real papers. Those may send the photo to another company, and [Gemini's free API terms](https://aistudio.google.com/docs/terms) say not to submit personal information. People can still paste or share text from other apps if they choose. Once installed on Android, Arzi is a share target, and shared text is handled on the device.

## How it is built

| Part | File | Role |
| --- | --- | --- |
| Rules as data | `src/data.js` | Schemes, questions, documents and sources |
| Decision engine | `src/engine.js` | Eligibility, interview, planning and follow-up |
| Scanner | `src/scan.js`, `vendor/tesseract/` | On-device photo reading |
| Masking | `src/redact.js` | Hides identity numbers before saving |
| Paper reader | `src/paper.js` | Evidence-linked reading and case changes |
| Story intake | `src/intake.js` | Plain-language description to answers |
| Insights | `src/insights.js` | Today queue, community patterns, timeline, calendar |
| Interface | `src/app.js`, `src/views.js`, `src/state.js` | Dependency-free app |
| Offline | `sw.js` | Cached app and private share handling |

## Limits

- The paper reader uses fixed English and Hindi rules. It can miss unusual wording, so the highlighted original must always be checked.
- Scheme rules cover 8 central schemes and were checked on 19 November 2026. State forms, amounts and document lists differ.
- Scanning works best on flat, well-lit, printed papers. Handwriting and crumpled photos read poorly, so the text is always shown for correction.
- Scanning and Android sharing have not yet been tested on a physical phone.
- Hindi needs review by a fluent speaker, and the app has not been tested with field workers.
- Records are stored unencrypted in the browser, so shared devices need care.
- Arzi does not give legal or medical advice.
