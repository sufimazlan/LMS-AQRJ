// Puts the receipt scanner's files where the app can serve them itself, so photos
// are read on the phone and nothing is sent to another company. Runs before
// every build and dev start; static/ocr is not committed.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
/** @param {string} name */
const folder = (name) => dirname(require.resolve(`${name}/package.json`));
const out = 'static/ocr';
mkdirSync(out, { recursive: true });

copyFileSync(join(folder('tesseract.js'), 'dist/worker.min.js'), join(out, 'worker.min.js'));
// The scanner picks the fastest of these three that the phone supports.
for (const kind of ['lstm', 'simd-lstm', 'relaxedsimd-lstm']) {
	const name = `tesseract-core-${kind}.wasm.js`;
	copyFileSync(join(folder('tesseract.js-core'), name), join(out, name));
}
for (const language of ['eng', 'msa']) {
	const name = `${language}.traineddata.gz`;
	copyFileSync(
		join(folder(`@tesseract.js-data/${language}`), '4.0.0_best_int', name),
		join(out, name)
	);
}
