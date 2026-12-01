# Devpost submission draft

**Name:** Arzi

**Tagline:** Scan any paper privately. Arzi makes sure something happens next.

**Tags:** javascript, pwa, service-worker, accessibility, social-good, healthcare

## Inspiration

A rejected pension, a hospital discharge sheet, a school deadline and an eviction notice have one thing in common: a piece of paper decides what happens to someone, and missing one step can cost them dearly.

AI can now explain a paper in seconds. But explanation is where the hard part begins. Someone still has to remember the deadline, find the missing document, write the reply, go to the office, and follow up when nobody answers.

Evidence supports that focus. In a randomized study of 1,257 eligible women in 75 Delhi slums, only 15% of the comparison group completed a widow pension application. Information alone raised completion only among literate women. Help with the application raised completion by 41%, and help plus going along to the office raised it by 70%.

## What it does

Arzi is a case manager for the trusted person beside someone in need: a volunteer, ASHA worker or family member.

- **Today:** one queue of overdue actions and upcoming deadlines.
- **Tell Arzi:** describe the person naturally, and Arzi asks only for what is missing.
- **Scan any paper privately:** the photo is read on the phone, in English and Hindi, and never uploaded.
- **Hide identity numbers:** Aadhaar, bank and phone numbers are masked before saving.
- **Understand it:** Arzi finds the type, deadline, reason, requested documents and reference.
- **Show where:** every finding jumps to the exact words in the original.
- **Update the case:** after confirmation, the status, deadline and reply are ready.
- **Scam check:** warning signs are flagged before anyone pays or shares a code.
- **Medicine chart:** written doses become a morning, noon and night chart.
- **Follow through:** packets, reminders, RTI drafts, grievance text and calendar dates.
- **Community view:** repeated blockers and slow offices become a joint request, using totals only.

## How we built it

Arzi is a dependency-free progressive web app in JavaScript, HTML and CSS.

Everything runs on the device. Tesseract.js reads photos in English and Hindi inside the browser, then inspectable rules decide what the paper means:

- A paper reader for English and Hindi keeps the source position of every finding.
- A three-valued eligibility engine treats uncertainty as "needs checking".
- The interview is generated from the rules, so adding a scheme changes the questions automatically.
- A planner orders missing documents by prerequisites, effort and impact.
- A service worker keeps the app available offline and handles shared text locally.

## Challenges

We wanted to use a free AI API, but [Gemini's unpaid terms](https://aistudio.google.com/docs/terms) say not to submit sensitive or personal information, and phone tools like Lens may send photos to Google too. So we moved reading onto the device with Tesseract.js. Scanned text wraps lines mid-sentence, so we taught the reader to rejoin them, and we mask identity numbers before anything is saved.

We also had to avoid dangerous guesses. Unreadable medicine lines are flagged instead of interpreted, and every automatic case change needs confirmation.

## Accomplishments

- A complete journey from paper to confirmed case update to reply.
- Evidence for every finding, down to the exact words.
- One system spanning benefits, health, school, housing and scam protection.
- Private scanning: a sample letter is read in under a second, in English and Hindi, without leaving the phone.
- It runs without an account, server or API key.

## What we learned

Understanding a problem and resolving it are different. The most useful technology may be the part that remembers, follows up and helps people act together.

## What's next

- Test with ASHA workers and community organisations.
- Add official state rules and forms, starting with one state.
- Add more languages, reviewed by native speakers.
- Add device-level encryption for shared phones.

## Sources

- [J-PAL summary of the Delhi study](https://www.povertyactionlab.org/evaluation/providing-information-and-application-assistance-improve-social-pension-enrollment-india?lang=en)
- [Government of India note on NSAP](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc2025117686801.pdf)
- [PM-SYM, Ministry of Labour](https://labour.gov.in/pm-sym)
- [e-Shram FAQs](https://beta.eshram.gov.in/faqs)
- [PMMVY, Vikaspedia](https://en.vikaspedia.in/viewcontent/social-welfare/women-and-child-development/women-development-1/pradhan-mantri-matru-vandana-yojana)
- [Ayushman coverage for seniors, Vikaspedia](https://en.vikaspedia.in/social-welfare/senior-citizens-welfare/ab-pmjay-senior-citizen-scheme)

## Disclosure

Replace this line with an accurate note on who built what and which AI tools were used. Add every team member's name.

---

# Demo video script (about 2 minutes)

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | A paper on a table, then **Today** | "AI can explain this letter. But who remembers the deadline, finds the document and follows up? That's Arzi." |
| 0:12 | **Add paper**, **Scan paper**, photograph the letter | "Kamla's pension was rejected. Arzi reads the letter on the phone. The photo never leaves it, and her Aadhaar number is hidden before saving." |
| 0:28 | Findings, then **Show where** | "Arzi finds the reason and the deadline, and every claim points to the exact words." |
| 0:42 | **Confirm and update** | "This is the part a chatbot doesn't do. Kamla's case changes, her deadline is tracked, and Arzi knows what she already has." |
| 0:55 | Open the reply letter | "Her reply is ready to read, sign and hand in." |
| 1:08 | Discharge sheet, medicine chart | "The same flow works for a hospital sheet, turning written doses into a simple chart." |
| 1:20 | Scam message | "And before someone pays a fake fee or shares a code, Arzi warns them." |
| 1:32 | **Community** | "Across cases, patterns appear. Three people need the same certificate, and one office is taking 50 days." |
| 1:45 | Joint request, Hindi switch | "One helper can now raise the problem for a whole community, in their own language." |
| 1:55 | Today | "Arzi doesn't stop at understanding. It keeps the case moving." |
