import { describe, expect, it } from 'vitest';
import { youtubeFromLink } from './youtube.js';

describe('youtubeFromLink', () => {
	it('reads every kind of link that people paste', () => {
		for (const link of [
			'https://www.youtube.com/watch?v=abcdefghij1',
			'https://www.youtube.com/watch?app=desktop&v=abcdefghij1&t=5',
			'https://youtu.be/abcdefghij1?si=xyz',
			'https://m.youtube.com/shorts/abcdefghij1',
			'youtube.com/live/abcdefghij1',
			' abcdefghij1 '
		])
			expect(youtubeFromLink(link)).toBe('abcdefghij1');
	});
	it('refuses anything else', () => {
		for (const link of [
			'',
			'https://tiktok.com/@a/video/1',
			'https://evil.test/watch?v=abcdefghij1'
		])
			expect(youtubeFromLink(link)).toBeNull();
	});
});
