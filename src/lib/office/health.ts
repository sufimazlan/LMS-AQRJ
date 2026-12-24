import type { FinanceFacts } from '#lib/supabase/database.types.js';

/**
 * The finance check: plain numbers in, one light and one next step for each question out.
 * The limits are starting points agreed in December 2026. Change them here.
 */
export const LIMITS = {
	/** Share of this month's fees that should be in by the 10th. */
	collected: 0.85,
	collectBy: 10,
	/** Months that the money in the bank would last. */
	monthsSafe: 3,
	monthsLow: 1.5,
	/** A class under half full costs more than it brings. */
	classFull: 0.5,
	/** A balance older than this says little. */
	balanceDays: 35
};

export type Light = 'baik' | 'jaga' | 'tindakan' | 'tiada';
export type Check = {
	id: 'yuran' | 'baki' | 'untung' | 'invois' | 'kelas' | 'iklan';
	light: Light;
	/** Percent, months or sen, depending on the check. */
	value: number;
	/** A second number for the sentence. */
	extra: number;
	names?: string[];
};

const average = (list: number[]) =>
	list.length === 0 ? 0 : list.reduce((sum, n) => sum + n, 0) / list.length;

export function financeChecks(facts: FinanceFacts): Check[] {
	const date = Number(facts.day.slice(8, 10));
	const spend = average(facts.months.map((month) => month.keluar_sen));
	const profit = average(facts.months.map((month) => month.masuk_sen - month.keluar_sen));

	// Fees
	const share = facts.billed_sen === 0 ? 0 : facts.collected_sen / facts.billed_sen;
	const owed = facts.billed_sen - facts.collected_sen + facts.old_fees_sen;
	const fees: Check = {
		id: 'yuran',
		value: Math.round(share * 100),
		extra: owed,
		light:
			facts.billed_sen === 0 && facts.old_fees_sen === 0
				? 'tiada'
				: facts.old_fees_sen === 0 && share >= LIMITS.collected
					? 'baik'
					: date <= LIMITS.collectBy && facts.old_fees_sen === 0
						? 'jaga'
						: share >= LIMITS.collected
							? 'jaga'
							: 'tindakan'
	};

	// How long the bank balance lasts
	const age = facts.balance
		? (Date.parse(facts.day) - Date.parse(facts.balance.day)) / 86_400_000
		: Infinity;
	const months = facts.balance && spend > 0 ? facts.balance.amount_sen / spend : 0;
	const cash: Check = {
		id: 'baki',
		value: Math.round(months * 10) / 10,
		extra: facts.balance?.amount_sen ?? 0,
		light:
			!facts.balance || spend === 0 || age > LIMITS.balanceDays
				? 'tiada'
				: months >= LIMITS.monthsSafe
					? 'baik'
					: months >= LIMITS.monthsLow
						? 'jaga'
						: 'tindakan'
	};

	const last = facts.months.at(-1);
	const margin: Check = {
		id: 'untung',
		value: Math.round(profit),
		extra: last ? last.masuk_sen - last.keluar_sen : 0,
		light: !last
			? 'tiada'
			: profit < 0
				? 'tindakan'
				: last.masuk_sen < last.keluar_sen
					? 'jaga'
					: 'baik'
	};

	const invoices: Check = {
		id: 'invois',
		value: facts.late_invoices,
		extra: facts.late_invoices_sen,
		light: facts.late_invoices === 0 ? 'baik' : 'tindakan'
	};

	const thin = facts.classes.filter((c) => c.students < c.capacity * LIMITS.classFull);
	const classes: Check = {
		id: 'kelas',
		value: thin.length,
		extra: facts.classes.length,
		names: thin.map((c) => c.name),
		light: facts.classes.length === 0 ? 'tiada' : thin.length === 0 ? 'baik' : 'jaga'
	};

	// Cost of finding one new student, against one month of fees
	const each = facts.new_students === 0 ? facts.ads_sen : facts.ads_sen / facts.new_students;
	const ads: Check = {
		id: 'iklan',
		value: Math.round(each),
		extra: facts.new_students,
		light:
			facts.ads_sen === 0 || facts.average_fee_sen === 0
				? 'tiada'
				: each > facts.average_fee_sen
					? 'tindakan'
					: 'baik'
	};

	const order: Light[] = ['tindakan', 'jaga', 'tiada', 'baik'];
	return [fees, cash, margin, invoices, classes, ads].sort(
		(a, b) => order.indexOf(a.light) - order.indexOf(b.light)
	);
}

/** The worst light that means something, for the headline. */
export function overall(checks: Check[]): Light {
	for (const light of ['tindakan', 'jaga', 'baik'] as const) {
		if (checks.some((check) => check.light === light)) return light;
	}
	return 'tiada';
}
