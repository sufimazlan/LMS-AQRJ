import type {
	AttendanceStatus,
	ClassRow,
	EnquiryStatus,
	PostStatus,
	ProgramKind
} from '#lib/supabase/database.types.js';
import { formatClock, today, weekday } from '#lib/office/dates.js';
import { m } from '#lib/paraglide/messages.js';
import { getLocale } from '#lib/paraglide/runtime.js';

export const ATTENDANCE: AttendanceStatus[] = ['hadir', 'lewat', 'cuti', 'tidak'];

const ATTENDANCE_LABEL: Record<AttendanceStatus, () => string> = {
	hadir: m.att_present,
	lewat: m.att_late,
	cuti: m.att_leave,
	tidak: m.att_absent
};
export const attendanceLabel = (status: AttendanceStatus) => ATTENDANCE_LABEL[status]();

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

export const ENQUIRY_STEPS: EnquiryStatus[] = ['baharu', 'dihubungi', 'cubaan', 'daftar', 'tutup'];

const ENQUIRY_LABEL: Record<EnquiryStatus, () => string> = {
	baharu: m.enq_new,
	dihubungi: m.enq_contacted,
	cubaan: m.enq_trial,
	daftar: m.enq_joined,
	tutup: m.enq_closed
};
export const enquiryLabel = (status: EnquiryStatus) => ENQUIRY_LABEL[status]();

export const SOURCES = [
	'whatsapp',
	'tiktok',
	'facebook',
	'instagram',
	'youtube',
	'google',
	'poster',
	'kawan',
	'web',
	'lain'
] as const;

const SOURCE_LABEL: Record<string, string> = {
	whatsapp: 'WhatsApp',
	tiktok: 'TikTok',
	facebook: 'Facebook',
	instagram: 'Instagram',
	youtube: 'YouTube',
	google: 'Google'
};
export const sourceLabel = (source: string): string =>
	SOURCE_LABEL[source] ??
	(source === 'poster'
		? m.src_poster()
		: source === 'kawan'
			? m.src_friend()
			: source === 'web'
				? m.src_web()
				: m.src_other());

const KIND_LABEL: Record<ProgramKind, () => string> = {
	kuliah: m.prog_kind_talk,
	cuti_sekolah: m.prog_kind_holiday,
	kem: m.prog_kind_camp,
	lain: m.prog_kind_other
};
export const programKind = (kind: ProgramKind) => KIND_LABEL[kind]();

const POST_LABEL: Record<PostStatus, () => string> = {
	idea: m.post_idea,
	semak: m.post_check,
	lulus: m.post_approved,
	siar: m.post_live
};
export const postLabel = (status: PostStatus) => POST_LABEL[status]();

export const TOPICS = ['tajwid', 'sirah', 'feqah', 'kuliah', 'promosi'] as const;
export const topicLabel = (topic: string): string =>
	topic === 'kuliah'
		? m.topic_talk()
		: topic === 'promosi'
			? m.topic_promo()
			: topic.charAt(0).toUpperCase() + topic.slice(1);

export const PLATFORMS = ['tiktok', 'facebook', 'instagram', 'youtube', 'whatsapp'] as const;

export const ageOf = (birthYear: number | null): number | null =>
	birthYear === null ? null : Number(today().slice(0, 4)) - birthYear;

export const initials = (name: string): string =>
	name
		.replace(/^(puan|encik|pn|en|haji|hajah|ustazah|ustaz|pak|mak)\.?\s+/i, '')
		.trim()
		.charAt(0)
		.toUpperCase();
