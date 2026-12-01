// Reads a photo of a paper on this device with Tesseract.js. The photo is never uploaded or stored.
const base = new URL('../vendor/tesseract/', import.meta.url).href;
let workerPromise = null;
let listener = null;

function loadLibrary() {
  if (window.Tesseract) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `${base}tesseract.min.js`;
    s.onload = resolve;
    s.onerror = () => reject(new Error('scanner-unavailable'));
    document.head.append(s);
  });
}

function getWorker() {
  workerPromise ??= loadLibrary()
    .then(() => window.Tesseract.createWorker(['eng', 'hin'], 1, {
      workerPath: `${base}worker.min.js`, corePath: `${base}core`, langPath: `${base}lang`, gzip: true,
      logger: (m) => listener?.(m),
    }))
    .catch((e) => { workerPromise = null; throw e; });
  return workerPromise;
}

/** Scales the photo down and removes colour, which makes reading faster and usually more accurate. */
async function prepare(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.filter = 'grayscale(1) contrast(1.2)';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

/** onProgress receives { stage: 'loading' | 'reading', progress: 0..1 }. */
export async function scanImage(file, onProgress = () => {}) {
  listener = (m) => onProgress({ stage: m.status === 'recognizing text' ? 'reading' : 'loading', progress: m.progress ?? 0 });
  onProgress({ stage: 'loading', progress: 0 });
  try {
    const [worker, canvas] = await Promise.all([getWorker(), prepare(file)]);
    const { data } = await worker.recognize(canvas);
    return { text: data.text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), confidence: Math.round(data.confidence) };
  } finally {
    listener = null;
  }
}
