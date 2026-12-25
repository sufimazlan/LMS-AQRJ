import type { EngineEvent } from '@tilawa/core';
import { partsBetween, type Part } from '#lib/academy/progress.js';
import { verseAt, verseIndex, versesIn } from '#lib/academy/quran.js';

// Turns what the listener reports, word by word, into "Yasin 1 to 5".

type Run = { from: number; to: number };

/** The verses recited, one part for each surah, in the order of the Quran. */
export function partsHeard(events: readonly EngineEvent[]): Part[] {
	const runs: Run[] = [];
	for (const event of events) {
		if (event.type !== 'position' || event.state !== 'locked' || !event.observed[0]) continue;
		// A span reaches back to where this stretch began, so the first verse is not lost
		// while the listener was still working out the place.
		const { start, end } = event.observed[0].span;
		runs.push({ from: verseIndex(start), to: verseIndex(end) });
	}
	runs.sort((a, b) => a.from - b.from || a.to - b.to);
	const joined: Run[] = [];
	for (const run of runs) {
		const last = joined[joined.length - 1];
		if (last && run.from <= last.to + 1) last.to = Math.max(last.to, run.to);
		else joined.push({ ...run });
	}
	// Forty is what one lesson can hold. Nobody recites that many separate places.
	return joined.slice(0, 40).flatMap((run) => partsBetween(verseAt(run.from), verseAt(run.to)));
}

export type Slip = { surah: number; ayah: number; kind: 'wrong' | 'left_out' | 'added' };

type Mistake = { errorClass: string; location: { surah: number; ayah: number } };

const KINDS: Record<string, Slip['kind']> = {
	wrong_word: 'wrong',
	omitted_word: 'left_out',
	skipped_passage: 'left_out',
	added_word: 'added'
};

/** Only whole words. The listener cannot judge tajwid well enough to report on it. */
export const slipsOf = (mistakes: readonly Mistake[]): Slip[] =>
	mistakes.flatMap(({ errorClass, location }) =>
		KINDS[errorClass] && location.ayah >= 1 && location.ayah <= versesIn(location.surah)
			? [{ surah: location.surah, ayah: location.ayah, kind: KINDS[errorClass] }]
			: []
	);
