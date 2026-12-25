import { isWeekend, type Day } from './dates.js';

/**
 * AQRJ's price lists. All amounts are in sen.
 *
 * Class rental (Dec 2026): the longer the booking, the cheaper each hour.
 * Weekends and public holidays add RM10 an hour, up to RM40.
 * Tables, chairs, projector and sound system are included.
 */
const RENTAL = {
	hours: { 1: 4000, 2: 7000, 3: 10000, 4: 12000 } as Record<number, number>,
	fullDayHours: 8,
	fullDay: 20000,
	extraHour: 3000,
	weekendPerHour: 1000,
	weekendCap: 4000
};

export function rentalPrice(hours: number, weekend: boolean): number {
	const extraHour = RENTAL.extraHour + (weekend ? RENTAL.weekendPerHour : 0);
	const surcharge = weekend ? Math.min(hours * RENTAL.weekendPerHour, RENTAL.weekendCap) : 0;

	if (hours <= 4) return RENTAL.hours[hours] + surcharge;

	const fullDay = RENTAL.fullDay + (weekend ? RENTAL.weekendCap : 0);
	if (hours > RENTAL.fullDayHours) return fullDay + (hours - RENTAL.fullDayHours) * extraHour;

	// Between half a day and a full day: whichever is cheaper for the customer.
	const halfDayPlus = RENTAL.hours[4] + surcharge + (hours - 4) * extraHour;
	return Math.min(halfDayPlus, fullDay);
}

export const isWeekendRate = (day: Day) => isWeekend(day);

/** Servis Cuci Rumah: RM25 an hour. Water jet starts from RM60, depending on the area. */
export const CLEANING = { perHour: 2500, waterJetFrom: 6000 };

export const CLEANING_TASKS = ['tandas', 'kipas', 'lantai', 'perabot', 'kain', 'longkang'] as const;
export type CleaningTask = (typeof CLEANING_TASKS)[number];

/** One line on a quotation or invoice, as stored in the database. */
export type DocItem = { d: string; q: number; u: number };

export const lineTotal = (item: DocItem) => Math.round(item.q * item.u);
export const itemsTotal = (items: DocItem[]) =>
	items.reduce((sum, item) => sum + lineTotal(item), 0);
