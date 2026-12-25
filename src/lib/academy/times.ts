import { formatClock, today, weekday } from '#lib/office/dates.js';
import { m } from '#lib/paraglide/messages.js';
import { getLocale } from '#lib/paraglide/runtime.js';
import type { ClassRow } from '#lib/supabase/database.types.js';

// When classes meet, in words.

/** "Isnin", or "Isn" when `short`. 0 is Sunday. */
export function dayName(day: number, short = false): string {
	// 1 January 2023 was a Sunday.
	return new Intl.DateTimeFormat(getLocale() === 'en' ? 'en-MY' : 'ms-MY', {
		weekday: short ? 'short' : 'long',
		timeZone: 'UTC'
	}).format(new Date(Date.UTC(2023, 0, 1 + day)));
}

/** Monday first, the way people here write a week. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0];

export const daysText = (days: number[]) =>
	days.length === 7
		? m.class_every_day()
		: WEEK.filter((day) => days.includes(day))
				.map((day) => dayName(day, days.length > 2))
				.join(', ');

export const clockText = (item: Pick<ClassRow, 'starts' | 'ends'>) =>
	`${formatClock(item.starts, getLocale())} – ${formatClock(item.ends, getLocale())}`;

/** How many days until this class meets again. 0 is today. */
export function daysUntil(days: number[], from: number = weekday(today())): number {
	return Math.min(...days.map((day) => (day - from + 7) % 7));
}

/** The class that meets soonest, and its day in words. */
export function nextClass<T extends Pick<ClassRow, 'days' | 'starts'>>(
	classes: T[]
): { item: T; day: string } | null {
	const item = [...classes].sort(
		(a, b) => daysUntil(a.days) - daysUntil(b.days) || a.starts.localeCompare(b.starts)
	)[0];
	if (!item) return null;
	const wait = daysUntil(item.days);
	const day =
		wait === 0
			? m.day_today()
			: wait === 1
				? m.day_tomorrow()
				: dayName((weekday(today()) + wait) % 7);
	return { item, day };
}
