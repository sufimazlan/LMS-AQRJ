import { describe, expect, it } from 'vitest';
import { formatRM, parseRinggit } from './money.js';

describe('parseRinggit', () => {
	it.each([
		['120', 12000],
		['RM 1,234.50', 123450],
		['12.5', 1250],
		['0.05', 5],
		['35.', 3500]
	])('reads %s', (text, sen) => expect(parseRinggit(text)).toBe(sen));

	it.each(['', '0', '-5', 'abc', '12.345', '1.2.3', '99999999'])('refuses %j', (text) =>
		expect(parseRinggit(text)).toBeNull()
	);
});

describe('formatRM', () => {
	it.each([
		[123456, 'RM1,234.56'],
		[-500, '-RM5.00'],
		[0, 'RM0.00'],
		[100000000, 'RM1,000,000.00']
	])('writes %i', (sen, text) => expect(formatRM(sen)).toBe(text));
});
