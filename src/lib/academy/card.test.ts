import jsQR from 'jsqr';
import { encode } from 'uqr';
import { describe, expect, it } from 'vitest';
import { cardCode, cardText } from './card.js';

describe('the student card', () => {
	it('is read back by the scanner', () => {
		const { size, data } = encode(cardText('ABCD2345'), { ecc: 'M', border: 2 });
		const scale = 4;
		const width = size * scale;
		const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
		for (let y = 0; y < width; y += 1)
			for (let x = 0; x < width; x += 1)
				if (data[Math.floor(y / scale)][Math.floor(x / scale)])
					pixels.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
		expect(cardCode(jsQR(pixels, width, width)?.data ?? '')).toBe('ABCD2345');
	});
	it('ignores other QR codes', () => {
		expect(cardCode('https://example.com')).toBeNull();
		expect(cardCode('ABCD2345')).toBeNull();
	});
});
