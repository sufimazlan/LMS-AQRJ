import type { EngineEvent } from '@tilawa/core';
import { describe, expect, it } from 'vitest';
import { partsHeard, slipsOf } from './heard.js';

const at = (from: [number, number], to: [number, number], state = 'locked') =>
	({
		type: 'position',
		state,
		observed: [
			{
				span: {
					start: { surah: from[0], ayah: from[1], word: 1 },
					end: { surah: to[0], ayah: to[1], word: 1 }
				}
			}
		]
	}) as unknown as EngineEvent;

describe('what was heard', () => {
	it('is nothing until the place is certain', () => {
		expect(partsHeard([at([36, 1], [36, 1], 'ambiguous')])).toEqual([]);
	});
	it('starts at the first verse, though it is recognised later', () => {
		expect(partsHeard([at([36, 1], [36, 2]), at([36, 1], [36, 5])])).toEqual([
			{ n: 36, first: 1, last: 5 }
		]);
	});
	it('goes over from one surah to the next', () => {
		expect(partsHeard([at([112, 1], [112, 4]), at([113, 1], [113, 5])])).toEqual([
			{ n: 112, first: 1, last: 4 },
			{ n: 113, first: 1, last: 5 }
		]);
	});
	it('keeps two separate places apart', () => {
		expect(partsHeard([at([67, 1], [67, 3]), at([1, 1], [1, 7])])).toEqual([
			{ n: 1, first: 1, last: 7 },
			{ n: 67, first: 1, last: 3 }
		]);
	});
	it('reports whole words only', () => {
		const location = { surah: 36, ayah: 3 };
		expect(
			slipsOf([
				{ errorClass: 'omitted_word', location },
				{ errorClass: 'ghunna', location }
			])
		).toEqual([{ surah: 36, ayah: 3, kind: 'left_out' }]);
	});
});
