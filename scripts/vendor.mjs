// Copies the browser files Arzi needs for on-device scanning out of node_modules.
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const out = 'vendor/tesseract';
const nm = 'node_modules';
const files = [
  ['tesseract.js/dist/tesseract.min.js', 'tesseract.min.js'],
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['tesseract.js/LICENSE.md', 'LICENSE-tesseract.js.md'],
  ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'core/tesseract-core-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core/tesseract-core-simd-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'core/tesseract-core-relaxedsimd-lstm.wasm.js'],
  ['tesseract.js-core/LICENSE', 'core/LICENSE'],
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'lang/eng.traineddata.gz'],
  ['@tesseract.js-data/hin/4.0.0_best_int/hin.traineddata.gz', 'lang/hin.traineddata.gz'],
];
rmSync(out, { recursive: true, force: true });
for (const [from, to] of files) {
  mkdirSync(`${out}/${to}`.replace(/\/[^/]+$/, ''), { recursive: true });
  cpSync(`${nm}/${from}`, `${out}/${to}`);
}
console.log(`Copied ${files.length} files to ${out}`);
