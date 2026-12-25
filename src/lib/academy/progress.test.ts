import { describe, expect, it } from 'vitest';
import type { ProgressRow } from '#lib/supabase/database.types.js';
import {
	concernOf,
	lessonsOf,
	nextPart,
	pagesIn,
	partsBetween,
	placeText,
	summarise
} from './progress.js';
import { juzOf, pageOf, pageVerses, surahName, verseAt, verseIndex, versesIn } from './quran.js';

const row = (over: Partial<ProgressRow>): ProgressRow => ({
	id: crypto.randomUUID(),
	client_key: crypto.randomUUID(),
	student_id: 's',
	day: '2026-12-24',
	kind: 'quran',
	book: null,
	surah: over.kind === 'iqra' ? null : 2,
	first: 1,
	last: 5,
	grade: 'lancar',
	slips: 0,
	seconds: null,
	heard: false,
	place: 'kelas',
	note: '',
	label: '',
	created_at: '',
	voided_at: null,
	...over
});

describe('places in the Quran', () => {
	it('knows well-known pages', () => {
		expect(pageOf({ surah: 1, ayah: 1 })).toBe(1);
		expect(pageOf({ surah: 2, ayah: 255 })).toBe(42);
		expect(pageOf({ surah: 18, ayah: 1 })).toBe(293);
		expect(pageOf({ surah: 36, ayah: 1 })).toBe(440);
		expect(pageOf({ surah: 67, ayah: 1 })).toBe(562);
		expect(pageOf({ surah: 114, ayah: 6 })).toBe(604);
	});
	it('counts every verse once', () => {
		expect(verseIndex({ surah: 114, ayah: 6 })).toBe(6235);
		expect(verseAt(6235)).toEqual({ surah: 114, ayah: 6 });
		expect(verseAt(7)).toEqual({ surah: 2, ayah: 1 });
		expect(pageVerses(604)).toEqual({ from: { surah: 112, ayah: 1 }, to: { surah: 114, ayah: 6 } });
		expect(surahName(36)).toBe('Yasin');
		expect(versesIn(36)).toBe(83);
	});
	it('knows where each juz starts', () => {
		expect([1, 21, 22, 121, 142, 201, 222, 582, 604].map(juzOf)).toEqual([
			1, 1, 2, 7, 8, 11, 12, 30, 30
		]);
	});
});

describe('lessons', () => {
	it('puts rows saved together in one lesson', () => {
		const rows = [
			row({ client_key: 'k', surah: 113, last: 5 }),
			row({ client_key: 'k', surah: 112, last: 4 })
		];
		expect(lessonsOf(rows)).toHaveLength(1);
		expect(placeText('quran', lessonsOf(rows)[0].parts)).toBe('Al-Ikhlas, Al-Falaq, m/s 604');
	});
	it('writes the place in words', () => {
		expect(placeText('iqra', [{ n: 3, first: 12, last: 13 }])).toBe('Iqra’ 3, m/s 12–13');
		expect(placeText('quran', [{ n: 36, first: 1, last: 12 }])).toBe('Yasin 1–12, m/s 440');
	});
	it('splits a stretch over surahs, in either order', () => {
		const parts = [
			{ n: 112, first: 3, last: 4 },
			{ n: 113, first: 1, last: 2 }
		];
		expect(partsBetween({ surah: 112, ayah: 3 }, { surah: 113, ayah: 2 })).toEqual(parts);
		expect(partsBetween({ surah: 113, ayah: 2 }, { surah: 112, ayah: 3 })).toEqual(parts);
	});
	it('counts part of a page by its verses', () => {
		expect(pagesIn('quran', [{ n: 1, first: 1, last: 7 }])).toBe(1);
		expect(pagesIn('quran', [{ n: 2, first: 1, last: 5 }])).toBe(1);
		expect(pagesIn('iqra', [{ n: 2, first: 4, last: 6 }])).toBe(3);
	});
	it('goes on after a good lesson and stays after a hard one', () => {
		const at = (over: Partial<ProgressRow>) => lessonsOf([row(over)])[0];
		expect(nextPart(at({ surah: 1, last: 7 }), 'quran')).toEqual({ n: 2, first: 1, last: 5 });
		expect(nextPart(at({ surah: 1, last: 7, grade: 'ulang' }), 'quran').n).toBe(1);
		expect(nextPart(at({ kind: 'iqra', surah: null, book: 3, first: 9, last: 9 }), 'iqra')).toEqual(
			{ n: 3, first: 10, last: 10 }
		);
		expect(nextPart(undefined, 'iqra')).toEqual({ n: 1, first: 1, last: 1 });
	});
});

describe('the summary', () => {
	it('is empty at the start', () => {
		const empty = summarise([], '2026-12-24');
		expect(empty.reading).toBeNull();
		expect(empty.monthsLeft).toBeNull();
		expect(empty.weeks).toHaveLength(8);
	});
	it('follows the newest place in class, not practice at home', () => {
		const sum = summarise(
			[
				row({ surah: 36, first: 1, last: 12, place: 'rumah', grade: null, seconds: 300 }),
				row({ day: '2026-12-23', surah: 2, first: 6, last: 16 })
			],
			'2026-12-24'
		);
		expect(sum.reading).toMatchObject({ kind: 'quran', page: 3, juz: 1 });
		expect(sum.home).toEqual({ days: 1, minutes: 5 });
	});
	it('counts a memorised verse once and drops it when it must be repeated', () => {
		const kept = row({ kind: 'hafazan', surah: 112, last: 4, day: '2026-12-10' });
		const again = row({ kind: 'hafazan', surah: 112, last: 4, day: '2026-12-12' });
		expect(summarise([again, kept], '2026-12-24').memorised).toMatchObject({
			verses: 4,
			surahs: [112]
		});
		const lost = { ...again, grade: 'ulang' as const };
		expect(summarise([lost, kept], '2026-12-24').memorised.verses).toBe(0);
	});
	it('puts lessons in the right week', () => {
		// 24 December 2026 is a Thursday, so the week began on the 21st.
		const weeks = summarise(
			[
				row({ day: '2026-12-21' }),
				row({ day: '2026-12-20' }),
				row({ day: '2026-12-14' }),
				row({ day: '2026-12-13' })
			],
			'2026-12-24'
		).weeks.map((week) => week.pages);
		expect(weeks).toEqual([0, 0, 0, 0, 0, 1, 2, 1]);
	});
	it('says who needs a look', () => {
		const well = { last_day: '2026-12-20', repeats: 0, came: 8, meetings: 8 };
		expect(concernOf(well, '2026-12-24')).toBeNull();
		expect(concernOf({ ...well, came: 3 }, '2026-12-24')).toBe('attendance');
		expect(concernOf({ ...well, repeats: 3 }, '2026-12-24')).toBe('stuck');
		expect(concernOf({ ...well, last_day: null }, '2026-12-24')).toBe('quiet');
	});
});
