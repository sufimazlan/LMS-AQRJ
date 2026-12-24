import type { ProgressKind, ProgressRow } from '#lib/supabase/database.types.js';
import { addDays, daysBetween, weekday, type Day } from '#lib/office/dates.js';
import {
	juzOf,
	pageOf,
	pageVerses,
	surahName,
	TOTAL_PAGES,
	verseAt,
	verseIndex,
	versesIn,
	type Verse
} from './quran.js';

// What the progress rows add up to. Plain arithmetic, so that anyone can check it.

/** One surah (or Iqra' book) and the verses (or pages) read in it. */
export type Part = { n: number; first: number; last: number };

export type Lesson = {
	key: string;
	day: Day;
	kind: ProgressKind;
	parts: Part[];
	row: ProgressRow;
};

/** Rows that were saved together are one lesson. Newest first, like the rows. */
export function lessonsOf(rows: ProgressRow[]): Lesson[] {
	const lessons = new Map<string, Lesson>();
	for (const row of rows) {
		const part = { n: row.book ?? row.surah ?? 1, first: row.first, last: row.last };
		const known = lessons.get(row.client_key);
		if (known) known.parts.push(part);
		else
			lessons.set(row.client_key, {
				key: row.client_key,
				day: row.day,
				kind: row.kind,
				parts: [part],
				row
			});
	}
	for (const lesson of lessons.values())
		lesson.parts.sort((a, b) => a.n - b.n || a.first - b.first);
	return [...lessons.values()];
}

const span = (part: Part) =>
	part.first === part.last ? `${part.first}` : `${part.first}–${part.last}`;

/** "Iqra’ 3, m/s 12" or "Yasin 1–12, m/s 440". */
export function placeText(kind: ProgressKind, parts: Part[]): string {
	if (parts.length === 0) return '';
	if (kind === 'iqra') return parts.map((part) => `Iqra’ ${part.n}, m/s ${span(part)}`).join(' · ');
	const last = parts[parts.length - 1];
	const where =
		parts.length <= 2
			? parts
					.map((part) =>
						part.first === 1 && part.last === versesIn(part.n)
							? surahName(part.n)
							: `${surahName(part.n)} ${span(part)}`
					)
					.join(', ')
			: `${surahName(parts[0].n)} – ${surahName(last.n)}`;
	return `${where}, m/s ${pageOf({ surah: last.n, ayah: last.last })}`;
}

/** Splits a stretch of the Quran into one part for each surah. */
export function partsBetween(from: Verse, to: Verse): Part[] {
	if (verseIndex(to) < verseIndex(from)) return partsBetween(to, from);
	const parts: Part[] = [];
	for (let surah = from.surah; surah <= to.surah; surah += 1)
		parts.push({
			n: surah,
			first: surah === from.surah ? from.ayah : 1,
			last: surah === to.surah ? to.ayah : versesIn(surah)
		});
	return parts;
}

/** Pages read, counting part of a page by its share of the verses. */
export function pagesIn(kind: ProgressKind, parts: Part[]): number {
	if (kind === 'iqra') return parts.reduce((sum, part) => sum + part.last - part.first + 1, 0);
	let pages = 0;
	for (const part of parts) {
		const from = verseIndex({ surah: part.n, ayah: part.first });
		const to = verseIndex({ surah: part.n, ayah: part.last });
		for (let page = pageOf({ surah: part.n, ayah: part.first }); page <= TOTAL_PAGES; page += 1) {
			const holds = pageVerses(page);
			const start = verseIndex(holds.from);
			const end = verseIndex(holds.to);
			if (start > to) break;
			pages += (Math.min(end, to) - Math.max(start, from) + 1) / (end - start + 1);
		}
	}
	return pages;
}

const IQRA_LAST_PAGE = 40;

/** Where the next lesson starts: the next page when it went well, the same one when it did not. */
export function nextPart(lesson: Lesson | undefined, kind: ProgressKind): Part {
	if (!lesson)
		return kind === 'hafazan' ? { n: 114, first: 1, last: 6 } : { n: 1, first: 1, last: 1 };
	const last = lesson.parts[lesson.parts.length - 1];
	if (lesson.row.grade === 'ulang') return { ...last };
	if (kind === 'iqra') {
		if (last.last >= IQRA_LAST_PAGE) return { n: Math.min(6, last.n + 1), first: 1, last: 1 };
		return { n: last.n, first: last.last + 1, last: last.last + 1 };
	}
	const from = verseAt(verseIndex({ surah: last.n, ayah: last.last }) + 1);
	const end = pageVerses(pageOf(from)).to;
	return {
		n: from.surah,
		first: from.ayah,
		last: end.surah === from.surah ? end.ayah : versesIn(from.surah)
	};
}

export type Summary = {
	/** The newest place in class, Iqra' or Quran, whichever is newer. */
	reading: {
		kind: 'iqra' | 'quran';
		book: number;
		page: number;
		juz: number;
		percent: number;
	} | null;
	/** Passed by a teacher from memory. */
	memorised: { verses: number; pages: number; surahs: number[] };
	/** Pages passed in class, for each of the last eight weeks, oldest first. */
	weeks: { from: Day; pages: number }[];
	/** Pages passed a week, over the last four weeks. */
	pace: number;
	/** Months left to finish the Quran at this pace. Null when there is too little to go on. */
	monthsLeft: number | null;
	/** Practice at home in the last seven days. */
	home: { days: number; minutes: number };
	/** How many of the newest lessons in a row were repeated. */
	repeats: number;
};

export function summarise(rows: ProgressRow[], now: Day): Summary {
	const lessons = lessonsOf(rows);
	const taught = lessons.filter((lesson) => lesson.row.place === 'kelas');
	const passed = taught.filter((lesson) => lesson.row.grade === 'lancar');

	const newest = taught.find((lesson) => lesson.kind !== 'hafazan');
	let reading: Summary['reading'] = null;
	if (newest) {
		const last = newest.parts[newest.parts.length - 1];
		if (newest.kind === 'iqra')
			reading = {
				kind: 'iqra',
				book: last.n,
				page: last.last,
				juz: 0,
				percent: Math.round((last.n / 6) * 100)
			};
		else {
			const page = pageOf({ surah: last.n, ayah: last.last });
			reading = {
				kind: 'quran',
				book: 0,
				page,
				juz: juzOf(page),
				percent: Math.max(1, Math.round((page / TOTAL_PAGES) * 100))
			};
		}
	}

	// A verse counts once, by what the teacher said about it last.
	const known = new Map<number, boolean>();
	for (const lesson of taught.filter((item) => item.kind === 'hafazan').reverse())
		for (const part of lesson.parts)
			for (let ayah = part.first; ayah <= part.last; ayah += 1)
				known.set(verseIndex({ surah: part.n, ayah }), lesson.row.grade === 'lancar');
	const kept = [...known].filter(([, good]) => good).map(([index]) => index);
	const counts = new Map<number, number>();
	let pages = 0;
	for (const index of kept) {
		const verse = verseAt(index);
		counts.set(verse.surah, (counts.get(verse.surah) ?? 0) + 1);
		const holds = pageVerses(pageOf(verse));
		pages += 1 / (verseIndex(holds.to) - verseIndex(holds.from) + 1);
	}
	const surahs = [...counts]
		.filter(([surah, count]) => count === versesIn(surah))
		.map(([surah]) => surah)
		.sort((a, b) => a - b);

	// Weeks start on Monday, the way people here count them.
	const monday = addDays(now, -((weekday(now) + 6) % 7));
	const weeks = Array.from({ length: 8 }, (_, at) => ({
		from: addDays(monday, (at - 7) * 7),
		pages: 0
	}));
	let month = 0;
	for (const lesson of passed) {
		const amount = pagesIn(lesson.kind, lesson.parts);
		const week = weeks[7 - Math.ceil(Math.max(0, daysBetween(lesson.day, monday)) / 7)];
		if (week) week.pages += amount;
		if (lesson.kind !== 'hafazan' && daysBetween(lesson.day, now) < 28) month += amount;
	}
	for (const week of weeks) week.pages = Math.round(week.pages * 10) / 10;
	const pace = Math.round((month / 4) * 10) / 10;

	const home = lessons.filter(
		(lesson) => lesson.row.place === 'rumah' && daysBetween(lesson.day, now) < 7
	);
	const firstPassed = taught.findIndex((lesson) => lesson.row.grade === 'lancar');

	return {
		reading,
		memorised: { verses: kept.length, pages: Math.round(pages * 10) / 10, surahs },
		weeks,
		pace,
		monthsLeft:
			reading?.kind === 'quran' && pace > 0
				? Math.ceil((TOTAL_PAGES - reading.page) / pace / 4.345)
				: null,
		home: {
			days: new Set(home.map((lesson) => lesson.day)).size,
			minutes: Math.round(home.reduce((sum, lesson) => sum + (lesson.row.seconds ?? 0), 0) / 60)
		},
		repeats: firstPassed === -1 ? taught.length : firstPassed
	};
}

/** Why a student needs a look, most urgent first. Null when all is well. */
export function concernOf(
	row: { last_day: Day | null; repeats: number; came: number; meetings: number },
	now: Day
): 'attendance' | 'stuck' | 'quiet' | null {
	if (row.meetings >= 4 && row.came / row.meetings < 0.6) return 'attendance';
	if (row.repeats >= 3) return 'stuck';
	if (!row.last_day || daysBetween(row.last_day, now) > 14) return 'quiet';
	return null;
}
