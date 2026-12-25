import { toReadablePhoto } from './image.js';

/**
 * Reads the text on a photo, on the phone itself. The scanner (Tesseract) is
 * loaded the first time it is used and then kept for offline use.
 * Import this file dynamically: it is far too big for a first page load.
 */
export async function readPhoto(
	photo: ImageBitmap,
	onProgress: (share: number) => void
): Promise<string> {
	const { createWorker, PSM } = await import('tesseract.js');
	const files = new URL('/ocr/', window.location.origin).href;

	const worker = await createWorker(['eng', 'msa'], 1, {
		workerPath: `${files}worker.min.js`,
		corePath: files,
		langPath: files,
		// Kept by our own service worker instead.
		cacheMethod: 'none',
		logger: ({ status, progress }) => {
			// Loading is the first third of the bar, reading is the rest.
			if (status === 'recognizing text') onProgress(0.33 + progress * 0.67);
			else if (status.startsWith('loading')) onProgress(progress * 0.3);
		}
	});

	try {
		await worker.setParameters({
			// Receipts are one block of lines. This keeps an item and its price on one line.
			tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
			preserve_interword_spaces: '1',
			user_defined_dpi: '300'
		});
		const { data } = await worker.recognize(toReadablePhoto(photo), { rotateAuto: true });
		return data.text;
	} finally {
		await worker.terminate();
	}
}
