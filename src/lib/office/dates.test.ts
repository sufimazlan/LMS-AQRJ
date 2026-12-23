import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, isDay, isWeekend, monthOf, today } from './dates.js';

describe('Malaysian days', () => {
	it('is already tomorrow in Malaysia at 5 pm UTC', () =>
		expect(today(new Date('2026-12-22T17:00:00Z'))).toBe('2026-12-23'));
	it('is still the same day just before midnight', () =>
		expect(today(new Date('2026-12-23T15:59:59Z'))).toBe('2026-12-23'));
	it('crosses the year', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'));
	it('knows leap years', () =>
		expect(monthOf('2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' }));
	it('steps months from the first day', () =>
		expect(addMonths('2027-01-31', 1)).toBe('2027-02-01'));
	it('counts days', () => expect(daysBetween('2026-12-23', '2027-01-06')).toBe(14));
	it('knows the weekend', () => {
		expect(isWeekend('2026-12-20')).toBe(true);
		expect(isWeekend('2026-12-23')).toBe(false);
	});
	it('refuses text that is not a day', () => {
		expect(isDay('2026-13-01')).toBe(false);
		expect(isDay('semalam')).toBe(false);
		expect(isDay(null)).toBe(false);
	});
});
