// The words and numbers shown on the home page and in the syllabus list.
// AQRJ staff can change this file without touching any page code.
//
// The syllabus is marked DRAF: a placeholder for AQRJ to confirm or replace.
// Plans and prices are in plans.ts, next to this file.
// Text here is in Bahasa Melayu because the public pages are BM only.

import type { PlanId } from './plans.js';

export * from './plans.js';

export type SyllabusLevel = {
	number: number;
	title: string;
	summary: string;
	/** The lowest plan that opens this level. */
	plan: PlanId;
	lessons: string[];
};

// DRAF: silibus contoh. Tahap 1 hingga 4 ialah separuh pertama (pelan Asas).
export const SYLLABUS: readonly SyllabusLevel[] = [
	{
		number: 1,
		title: 'Kenal huruf hijaiyah',
		summary: 'Mengenal dan menyebut 28 huruf dengan makhraj yang betul.',
		plan: 'percuma',
		lessons: ['Huruf alif hingga kha', 'Huruf dal hingga dhad', 'Huruf tha hingga ya', 'Ulang kaji']
	},
	{
		number: 2,
		title: 'Baris dan sambung huruf',
		summary: 'Baris atas, bawah dan depan, serta huruf bersambung (Iqra’ 1 dan 2).',
		plan: 'percuma',
		lessons: ['Baris fathah', 'Baris kasrah dan dhammah', 'Huruf bersambung', 'Latihan bacaan']
	},
	{
		number: 3,
		title: 'Mad dan tanwin',
		summary: 'Bacaan panjang, tanwin dan sukun (Iqra’ 3 dan 4).',
		plan: 'asas',
		lessons: ['Mad asli', 'Tanwin', 'Sukun dan qalqalah', 'Latihan bacaan']
	},
	{
		number: 4,
		title: 'Lancar Iqra’',
		summary: 'Sabdu, waqaf dan bacaan ayat penuh (Iqra’ 5 dan 6).',
		plan: 'asas',
		lessons: ['Tasydid', 'Alif lam', 'Tanda waqaf', 'Ujian tamat Iqra’']
	},
	{
		number: 5,
		title: 'Tilawah Juz Amma',
		summary: 'Membaca surah-surah pendek dengan lancar.',
		plan: 'penuh',
		lessons: ['An-Nas hingga Ad-Dhuha', 'Al-Lail hingga Al-A’la', 'At-Tariq hingga An-Naba’']
	},
	{
		number: 6,
		title: 'Tajwid lengkap',
		summary: 'Hukum nun mati, mim mati, mad dan sifat huruf.',
		plan: 'penuh',
		lessons: ['Nun mati dan tanwin', 'Mim mati', 'Jenis-jenis mad', 'Makhraj dan sifat huruf']
	},
	{
		number: 7,
		title: 'Tilawah Al-Quran',
		summary: 'Membaca 30 juzuk dengan bimbingan dan semakan berkala.',
		plan: 'penuh',
		lessons: ['Juzuk 1 hingga 10', 'Juzuk 11 hingga 20', 'Juzuk 21 hingga 30']
	},
	{
		number: 8,
		title: 'Hafazan surah pilihan',
		summary: 'Menghafaz surah lazim dengan kaedah ulangan.',
		plan: 'penuh',
		lessons: ['Kaedah menghafaz', 'Surah lazim', 'Yasin, Al-Mulk dan As-Sajdah']
	}
];

// The ustazah shown on the home page. The photo is static/images/ustazah.webp.
export const TEACHER = {
	name: 'Ustazah Noorhayati bt Muhd Yasin',
	role: 'Akademi Quran Raudhatul Jannah',
	photo: '/images/ustazah.webp' as string | null,
	intro:
		'Lebih 40 tahun pengalaman mengajar Al-Quran, dengan kepakaran dalam Tajwid, Tarannum dan bidang yang berkaitan.',
	points: [
		'Lebih 40 tahun pengalaman mengajar',
		'Pakar Tajwid dan Tarannum',
		'Bertauliah profesional daripada Al Baghdadi Learning Centre',
		'Mengajar semua peringkat umur, daripada kanak-kanak hingga dewasa'
	]
};
