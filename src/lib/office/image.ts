/** Photo handling in the browser: shrink for storage, clean up for reading. */

type Size = { width: number; height: number };

export function fitWithin({ width, height }: Size, longest: number): Size {
	const scale = Math.min(1, longest / Math.max(width, height));
	return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function draw(source: ImageBitmap, size: Size): HTMLCanvasElement {
	const canvas = document.createElement('canvas');
	canvas.width = size.width;
	canvas.height = size.height;
	const context = canvas.getContext('2d', { willReadFrequently: true })!;
	context.imageSmoothingQuality = 'high';
	context.drawImage(source, 0, 0, size.width, size.height);
	return canvas;
}

/** Opens a photo the right way up. Throws when the file is not a picture. */
export const openPhoto = (file: Blob): Promise<ImageBitmap> =>
	createImageBitmap(file, { imageOrientation: 'from-image' });

/** About 200 to 400 kB, still easy to read when the original paper is gone. */
export async function toStoredPhoto(photo: ImageBitmap): Promise<Blob> {
	const canvas = draw(photo, fitWithin(photo, 1600));
	for (const quality of [0.75, 0.6, 0.45]) {
		const blob = await new Promise<Blob | null>((done) =>
			canvas.toBlob(done, 'image/jpeg', quality)
		);
		if (blob && (blob.size < 900_000 || quality === 0.45)) return blob;
	}
	throw new Error('The photo could not be saved');
}

/**
 * Black text on an even white background. Each pixel is compared with the
 * average brightness around it, which removes shadows and folds.
 */
export function flatten(rgba: Uint8ClampedArray, width: number, height: number): void {
	const gray = new Float64Array(width * height);
	for (let i = 0; i < gray.length; i += 1)
		gray[i] = rgba[i * 4] * 0.299 + rgba[i * 4 + 1] * 0.587 + rgba[i * 4 + 2] * 0.114;

	// Running sums make the average of any square take four look-ups.
	const sums = new Float64Array((width + 1) * (height + 1));
	for (let y = 0; y < height; y += 1) {
		let row = 0;
		for (let x = 0; x < width; x += 1) {
			row += gray[y * width + x];
			sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row;
		}
	}

	const reach = Math.max(12, Math.round(Math.max(width, height) / 40));
	for (let y = 0; y < height; y += 1) {
		const top = Math.max(0, y - reach);
		const bottom = Math.min(height, y + reach + 1);
		for (let x = 0; x < width; x += 1) {
			const left = Math.max(0, x - reach);
			const right = Math.min(width, x + reach + 1);
			const around =
				(sums[bottom * (width + 1) + right] -
					sums[top * (width + 1) + right] -
					sums[bottom * (width + 1) + left] +
					sums[top * (width + 1) + left]) /
				((bottom - top) * (right - left));
			// 0.62 of the surroundings or darker becomes black, 0.95 or lighter becomes white.
			const share = gray[y * width + x] / Math.max(around, 1);
			const value = Math.max(0, Math.min(1, (share - 0.62) / 0.33)) * 255;
			const at = (y * width + x) * 4;
			rgba[at] = rgba[at + 1] = rgba[at + 2] = value;
		}
	}
}

export function toReadablePhoto(photo: ImageBitmap): HTMLCanvasElement {
	const longest = Math.max(photo.width, photo.height);
	// Small photos are enlarged: the reader wants letters about 30 pixels tall.
	const scale = longest < 1800 ? Math.min(2, 1800 / longest) : Math.min(1, 2400 / longest);
	const canvas = draw(photo, {
		width: Math.round(photo.width * scale),
		height: Math.round(photo.height * scale)
	});
	const context = canvas.getContext('2d', { willReadFrequently: true })!;
	const image = context.getImageData(0, 0, canvas.width, canvas.height);
	flatten(image.data, canvas.width, canvas.height);
	context.putImageData(image, 0, 0);
	return canvas;
}

/** The PDF maker takes PNG and JPEG only, so the WebP logo is converted here. */
export async function pngFrom(url: string): Promise<ArrayBuffer> {
	const picture = await createImageBitmap(await (await fetch(url)).blob());
	const canvas = draw(picture, picture);
	const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
	if (!blob) throw new Error('The logo could not be converted');
	return blob.arrayBuffer();
}
