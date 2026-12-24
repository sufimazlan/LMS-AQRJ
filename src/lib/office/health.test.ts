import { describe, expect, it } from 'vitest';
import type { FinanceFacts } from '#lib/supabase/database.types.js';
import { financeChecks, overall, type Check } from './health.js';

const facts = (extra: Partial<FinanceFacts> = {}): FinanceFacts => ({
	day: '2027-01-20',
	billed_sen: 100_000,
	collected_sen: 90_000,
	old_fees_sen: 0,
	late_invoices_sen: 0,
	late_invoices: 0,
	months: [
		{ month: '2026-11-01', masuk_sen: 300_000, keluar_sen: 200_000 },
		{ month: '2026-12-01', masuk_sen: 300_000, keluar_sen: 200_000 }
	],
	this_month: { masuk_sen: 0, keluar_sen: 0 },
	balance: { day: '2027-01-15', amount_sen: 700_000 },
	classes: [{ id: 'a', name: 'Iqra', capacity: 10, students: 8 }],
	new_students: 5,
	ads_sen: 10_000,
	average_fee_sen: 5_000,
	...extra
});
const light = (id: Check['id'], extra: Partial<FinanceFacts> = {}) =>
	financeChecks(facts(extra)).find((check) => check.id === id)?.light;

describe('financeChecks', () => {
	it('is green when all is well', () => {
		expect(financeChecks(facts()).every((check) => check.light === 'baik')).toBe(true);
	});
	it('gives families until the 10th before it turns red', () => {
		expect(light('yuran', { collected_sen: 10_000, day: '2027-01-08' })).toBe('jaga');
		expect(light('yuran', { collected_sen: 10_000 })).toBe('tindakan');
	});
	it('does not hide old debts behind a good month', () => {
		expect(light('yuran', { old_fees_sen: 5_000 })).toBe('jaga');
	});
	it('measures how long the bank balance lasts', () => {
		expect(light('baki', { balance: { day: '2027-01-15', amount_sen: 400_000 } })).toBe('jaga');
		expect(light('baki', { balance: { day: '2027-01-15', amount_sen: 100_000 } })).toBe('tindakan');
	});
	it('says so when the balance is missing or old', () => {
		expect(light('baki', { balance: null })).toBe('tiada');
		expect(light('baki', { balance: { day: '2026-11-01', amount_sen: 900_000 } })).toBe('tiada');
	});
	it('warns about losses, thin classes and dear adverts', () => {
		const loss = [{ month: '2026-12-01', masuk_sen: 1, keluar_sen: 2 }];
		expect(light('untung', { months: loss })).toBe('tindakan');
		expect(light('kelas', { classes: [{ id: 'a', name: 'A', capacity: 10, students: 4 }] })).toBe(
			'jaga'
		);
		expect(light('iklan', { ads_sen: 30_000 })).toBe('tindakan');
		expect(light('iklan', { ads_sen: 9_000, new_students: 0 })).toBe('tindakan');
	});
	it('puts what needs action first', () => {
		const checks = financeChecks(facts({ late_invoices: 2, late_invoices_sen: 1 }));
		expect(checks[0].id).toBe('invois');
		expect(overall(checks)).toBe('tindakan');
	});
	it('has nothing to say on the first day', () => {
		const empty = facts({
			billed_sen: 0,
			collected_sen: 0,
			months: [],
			balance: null,
			classes: [],
			ads_sen: 0
		});
		expect(financeChecks(empty).filter((c) => c.light === 'tiada')).toHaveLength(5);
	});
});
