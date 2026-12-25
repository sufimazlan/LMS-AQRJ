import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextClass } from './times.js';

describe('nextClass', () => {
	// Friday 25 December 2026, 7 am in Malaysia. In UTC it is still Thursday.
	beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-12-24T23:00:00Z') }));
	afterEach(() => void vi.useRealTimers());

	const at = (days: number[], starts = '17:00') => ({ days, starts });

	it('has nothing to say without classes', () => {
		expect(nextClass([])).toBeNull();
	});

	it('picks the class that meets soonest, by the Malaysian day', () => {
		const friday = at([5]);
		expect(nextClass([at([4]), friday, at([6])])?.item).toBe(friday);
	});

	it('picks the earlier of two on the same day', () => {
		const early = at([1], '09:00');
		expect(nextClass([at([1], '20:00'), early])?.item).toBe(early);
	});

	it('names today, tomorrow and later days', () => {
		const words = [5, 6, 0].map((day) => nextClass([at([day])])?.day);
		expect(new Set(words).size).toBe(3);
		expect(words[2]).toBe('Ahad');
	});
});
