# Arzi research: camera reading, privacy, features and alternatives

Checked 23 November 2026. About 9 days remain before the 2 December deadline.

## 1. Can Arzi use the camera and read papers itself?

Yes. The camera is easy in a web app. The real decision is **where the text is read**, because that decides who sees the paper.

| Option | Runs where | Hindi | Cost | Privacy | Fit for the hackathon |
| --- | --- | --- | --- | --- | --- |
| **Tesseract.js** (browser OCR) | On the phone, offline after the first download | Yes. Studies report roughly [89%](https://zilliz.com/ai-faq/is-there-a-successful-ocr-solution-for-hindi.md) to [93%](https://aclanthology.org/2024.icon-1.48.pdf) accuracy on clean print | Free, open source | Paper never leaves the device | **Best choice now** |
| **ML Kit text recognition** | On the phone, [offline, Devanagari supported](https://developers.google.com/ml-kit/vision/text-recognition/v2?authuser=8) | Yes | Free to use (check terms) | On device | Needs a native Android app. Good next step |
| **Florence-2 / GLM-OCR in browser** | On the phone with WebGPU | Weak or unproven for Hindi | Free | On device | Large downloads ([~340 MB](https://huggingface.co/posts/Xenova/581079116072653) to [~635 MB](https://huggingface.co/wolfofbackstreet/GLM-OCR-ONNX-q4f16)). Not for low-end phones |
| **Python OCR**: PaddleOCR, EasyOCR, Surya, Tesseract | A computer or server | Varies. Test on real papers | Free, open source | Private only if the NGO runs it on its own machine | Good for a field office laptop, not for phones |
| **Local vision model**: Qwen3-VL-8B | A strong computer | Best open result in a [2026 Devanagari test](https://arxiv.org/pdf/2606.29213) | Free | Private if self-hosted | Too heavy for phones |
| **Free cloud APIs**: Gemini, OpenRouter, Groq | Someone else's servers | Good | Free tiers | Gemini's unpaid terms say [do not send personal information](https://aistudio.google.com/docs/terms). [Several OpenRouter free models may train on prompts](https://www.truefoundry.com/blog/openrouter-free-models-whats-actually-free-and-what-it-costs-you). Groq [reportedly keeps prompts 30 days](https://www.digitalapplied.com/blog/free-and-promo-tier-data-terms-census) | Only for built-in sample papers, never real ones |

**Recommendation:** Add a **Scan paper** button that uses the camera and Tesseract.js on the phone. Show the recognised text for a quick correction before Arzi reads it, because photo OCR makes mistakes. Keep the "show where" highlights so every finding can still be checked.

An important note on accuracy: OCR errors in dates or numbers could cause a wrong deadline. Arzi should mark scanned deadlines "check against the paper" until a person confirms them.

## 2. Privacy

You are right that Lens and Gemini are a privacy problem for this use. Images sent to Gemini fall under its privacy notice, and [some conversations may be read by human reviewers](https://support.google.com/gemini/answer/13594961) unless activity is turned off. A person's pension or medical letter shouldn't depend on those settings.

Privacy design for Arzi:

1. **Read on the device.** Camera images are processed in the browser and never uploaded or stored. Only the corrected text is kept.
2. **Mask identity numbers automatically.** Before saving, replace Aadhaar-like 12-digit numbers, bank account numbers and phone numbers with `XXXX`. This is a strong demo moment.
3. **Lock shared phones.** Add an optional PIN that encrypts records with the browser's built-in cryptography.
4. **Keep sharing as an option, not the main path.** People who already use Lens can still share text in.

## 3. Features worth adding, in priority order

| Priority | Feature | Why it matters | Effort |
| --- | --- | --- | --- |
| 1 | **Scan paper on the device** (camera + Tesseract.js, English and Hindi) | Removes the Lens/Gemini dependency and is the wow moment | Medium |
| 2 | **Automatic masking of identity numbers** | Shows privacy in action, not just in words | Small |
| 3 | **Digital-arrest and fraud patterns, plus helpline 1930** | Indians lost about [₹19,800 to ₹22,500 crore to cyber fraud in 2025](https://theprint.in/india/cybercrime-saw-24-spike-in-2025-indians-lost-rs-22495-crore-mainly-in-investment-scams/2859930), and [digital-arrest losses rose to ₹1,935 crore in 2024](https://www.indiaspend.com/data-viz/dataviz-how-indias-cyber-crime-incidence-is-rising-972933) | Small |
| 4 | **Voice-first mode**: read every result aloud and answer by voice | Many people cannot read the paper at all | Small |
| 5 | **PIN lock with encryption** | Helpers often share phones | Medium |
| 6 | **Case handoff** between helpers by encrypted file | Volunteers change; cases should not be lost | Medium |
| 7 | More Indian languages | Coverage. [Bhashini](https://www.unicef.org/digitalimpact/bhashini-ai-making-languages-more-accessible-digital-technology) may help, but its API terms are not confirmed | Large |
| Later | Native Android app with ML Kit, WhatsApp or phone-call access, DigiLocker | Reach and accuracy | Large |

Judges reward one clear flow over many features, [according to hackathon judges](https://blog.jetbrains.com/ai/2026/06/how-to-win-a-hackathon-notes-from-the-judging-table/). Build items 1 to 3, then stop adding features and polish the demo.

## 4. Are there better ideas than Arzi?

| Idea | Strength | Weakness | Verdict |
| --- | --- | --- | --- |
| **Arzi with private camera scanning** | Unique combination: paper reading, case follow-up, scam protection and community evidence. Already built and tested | Needs a sharp 2-minute demo | **Keep and strengthen** |
| Scam shield for older people | Huge, current problem with a strong emotional demo | Many similar scam-checker projects exist. Arzi can include this | Make it an Arzi feature |
| Hospital discharge and medicine companion | Clear health impact | Errors could harm someone, so judges may question safety | Keep as an Arzi feature with strict limits |
| Offline reading aid for blind or low-literacy users | Strong accessibility story | Overlaps with existing screen readers and Lens | Weaker originality |
| Starting a new idea now | Fresh | Only about 9 days remain, so quality would drop | Not recommended |

**Bottom line:** Keep Arzi. Replace the Lens dependency with private on-device scanning, add automatic number masking and stronger scam detection, then focus on the demo video.
