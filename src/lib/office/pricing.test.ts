import { describe, expect, it } from 'vitest';
import { itemsTotal, rentalPrice } from './pricing.js';

describe('rentalPrice', () => {
	it.each([
		[1, 40, 50],
		[2, 70, 90],
		[3, 100, 130],
		[4, 120, 160],
		[8, 200, 240]
	])('%i hours matches the price list', (hours, weekday, weekend) => {
		expect(rentalPrice(hours, false)).toBe(weekday * 100);
		expect(rentalPrice(hours, true)).toBe(weekend * 100);
	});

	it('adds extra hours after half a day', () => {
		expect(rentalPrice(5, false)).toBe(15000);
		expect(rentalPrice(5, true)).toBe(20000);
	});
	it('never charges more than a full day for 8 hours or less', () => {
		expect(rentalPrice(7, false)).toBe(20000);
		expect(rentalPrice(7, true)).toBe(24000);
	});
	it('adds overtime after a full day', () => {
		expect(rentalPrice(10, false)).toBe(26000);
		expect(rentalPrice(10, true)).toBe(32000);
	});
});

it('adds up lines with half hours', () => {
	const items = [
		{ d: 'Cuci rumah', q: 2.5, u: 2500 },
		{ d: 'Water jet', q: 1, u: 6000 }
	];
	expect(itemsTotal(items)).toBe(12250);
});
