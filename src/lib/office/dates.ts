/**
 * Calendar days as "YYYY-MM-DD" text, in Malaysian time. Using text avoids the
 * classic slip where a UTC date shows yesterday before 8 in the morning.
 */
export type Day = string;

const MY_DAY = new Intl.DateTimeFormat('en-CA', {
	timeZone: 'Asia/Kuala_Lumpur',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

export function today(now: Date = new Date()): Day {
	return MY_DAY.format(now);
}

export function isDay(text: string | null | undefined): text is Day {
	return /^\d{4}-\d{2}-\d{2}$/.test(text ?? '') && !Number.isNaN(Date.parse(`${text}T00:00:00Z`));
}

const utc = (day: Day) => new Date(`${day}T00:00:00Z`);

export function addDays(day: Day, count: number): Day {
	const date = utc(day);
	date.setUTCDate(date.getUTCDate() + count);
	return date.toISOString().slice(0, 10);
}

/** 0 is Sunday. */
export function weekday(day: Day): number {
	return utc(day).getUTCDay();
}

export const isWeekend = (day: Day) => weekday(day) === 0 || weekday(day) === 6;

/** First and last day of the month that holds `day`. */
export function monthOf(day: Day): { from: Day; to: Day } {
	const from = `${day.slice(0, 7)}-01`;
	return { from, to: addDays(addMonths(from, 1), -1) };
}

export function addMonths(day: Day, count: number): Day {
	const date = utc(`${day.slice(0, 7)}-01`);
	date.setUTCMonth(date.getUTCMonth() + count);
	return date.toISOString().slice(0, 10);
}

export function daysBetween(from: Day, to: Day): number {
	return Math.round((utc(to).getTime() - utc(from).getTime()) / 86_400_000);
}

const tag = (locale: string) => (locale === 'en' ? 'en-MY' : 'ms-MY');

/** "Rabu, 23 Disember 2026", or shorter forms. */
export function formatDay(
	day: Day,
	locale: string,
	style: 'full' | 'medium' | 'short' = 'medium'
): string {
	const options: Intl.DateTimeFormatOptions =
		style === 'full'
			? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
			: style === 'medium'
				? { day: 'numeric', month: 'short', year: 'numeric' }
				: { weekday: 'short', day: 'numeric', month: 'short' };
	return new Intl.DateTimeFormat(tag(locale), { ...options, timeZone: 'UTC' }).format(utc(day));
}

export function formatMonth(day: Day, locale: string): string {
	return new Intl.DateTimeFormat(tag(locale), {
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC'
	}).format(utc(day));
}

/** The clock time of a moment, for example "2:35 PTG". */
export function formatTime(moment: string, locale: string): string {
	return new Intl.DateTimeFormat(tag(locale), {
		hour: 'numeric',
		minute: '2-digit',
		timeZone: 'Asia/Kuala_Lumpur'
	}).format(new Date(moment));
}

/** "09:00:00" from the database becomes "9:00 pagi" style text for the locale. */
export function formatClock(time: string, locale: string): string {
	return new Intl.DateTimeFormat(tag(locale), {
		hour: 'numeric',
		minute: '2-digit',
		timeZone: 'UTC'
	}).format(new Date(`2000-01-01T${time.slice(0, 5)}:00Z`));
}
