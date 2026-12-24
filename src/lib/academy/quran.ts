// Where things are in the Quran: names, lengths and pages. No Quran text.
//
// Verse counts and page starts are from the Tanzil Project (https://tanzil.net, CC BY 3.0) for the
// 604-page Madinah mushaf, Hafs. Ustazah's printed mushaf may differ, so pages are a guide.

export const SURAHS: readonly string[] =
	'Al-Fatihah,Al-Baqarah,Ali ‘Imran,An-Nisa’,Al-Ma’idah,Al-An‘am,Al-A‘raf,Al-Anfal,At-Taubah,Yunus,Hud,Yusuf,Ar-Ra‘d,Ibrahim,Al-Hijr,An-Nahl,Al-Isra’,Al-Kahfi,Maryam,Taha,Al-Anbiya’,Al-Hajj,Al-Mu’minun,An-Nur,Al-Furqan,Asy-Syu‘ara’,An-Naml,Al-Qasas,Al-‘Ankabut,Ar-Rum,Luqman,As-Sajdah,Al-Ahzab,Saba’,Fatir,Yasin,As-Saffat,Sad,Az-Zumar,Ghafir,Fussilat,Asy-Syura,Az-Zukhruf,Ad-Dukhan,Al-Jathiyah,Al-Ahqaf,Muhammad,Al-Fath,Al-Hujurat,Qaf,Az-Zariyat,At-Tur,An-Najm,Al-Qamar,Ar-Rahman,Al-Waqi‘ah,Al-Hadid,Al-Mujadalah,Al-Hasyr,Al-Mumtahanah,As-Saff,Al-Jumu‘ah,Al-Munafiqun,At-Taghabun,At-Talaq,At-Tahrim,Al-Mulk,Al-Qalam,Al-Haqqah,Al-Ma‘arij,Nuh,Al-Jinn,Al-Muzzammil,Al-Muddaththir,Al-Qiyamah,Al-Insan,Al-Mursalat,An-Naba’,An-Nazi‘at,‘Abasa,At-Takwir,Al-Infitar,Al-Mutaffifin,Al-Insyiqaq,Al-Buruj,At-Tariq,Al-A‘la,Al-Ghasyiyah,Al-Fajr,Al-Balad,Asy-Syams,Al-Lail,Ad-Duha,Asy-Syarh,At-Tin,Al-‘Alaq,Al-Qadr,Al-Bayyinah,Az-Zalzalah,Al-‘Adiyat,Al-Qari‘ah,At-Takathur,Al-‘Asr,Al-Humazah,Al-Fil,Quraisy,Al-Ma‘un,Al-Kauthar,Al-Kafirun,An-Nasr,Al-Masad,Al-Ikhlas,Al-Falaq,An-Nas'.split(
		','
	);

const VERSES = [
	7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112,
	78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37,
	35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52,
	44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8,
	8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6
];

/** How many verses each page holds, from page 1. The last page takes the rest. */
const PAGE_VERSES = [
	7, 5, 11, 8, 5, 8, 11, 9, 4, 8, 7, 7, 5, 5, 8, 4, 7, 7, 7, 8, 7, 4, 8, 10, 6, 7, 5, 5, 4, 6, 6, 8,
	5, 4, 5, 6, 3, 4, 8, 3, 4, 4, 3, 5, 5, 5, 7, 1, 4, 9, 6, 7, 7, 8, 8, 7, 9, 9, 7, 6, 8, 9, 8, 7, 6,
	11, 8, 8, 5, 4, 8, 8, 7, 6, 8, 6, 6, 5, 3, 5, 4, 3, 7, 4, 7, 7, 8, 6, 9, 5, 7, 5, 3, 7, 4, 8, 8,
	6, 7, 6, 7, 7, 8, 8, 5, 3, 3, 4, 4, 4, 6, 8, 5, 5, 4, 5, 7, 7, 6, 7, 6, 7, 5, 8, 5, 5, 7, 8, 10,
	9, 8, 9, 8, 7, 9, 5, 8, 9, 4, 7, 9, 8, 6, 6, 7, 5, 4, 5, 6, 8, 11, 11, 8, 7, 6, 8, 6, 10, 6, 8, 6,
	8, 9, 16, 10, 7, 6, 6, 6, 4, 4, 7, 8, 9, 8, 11, 8, 8, 9, 8, 7, 5, 7, 9, 8, 6, 6, 7, 7, 6, 5, 5, 4,
	7, 7, 7, 7, 4, 7, 7, 7, 6, 7, 5, 6, 5, 7, 6, 8, 6, 5, 8, 9, 11, 8, 9, 8, 10, 9, 9, 8, 7, 7, 9, 9,
	8, 8, 9, 9, 10, 7, 9, 11, 9, 10, 10, 8, 8, 7, 6, 9, 11, 6, 9, 8, 9, 8, 8, 5, 8, 5, 10, 6, 8, 6, 5,
	8, 6, 9, 9, 10, 15, 16, 20, 19, 20, 15, 8, 12, 8, 8, 12, 10, 8, 7, 8, 6, 9, 8, 8, 10, 7, 10, 10,
	11, 11, 9, 8, 9, 11, 10, 8, 11, 11, 5, 7, 7, 11, 8, 8, 13, 9, 14, 13, 11, 14, 13, 13, 13, 12, 19,
	15, 25, 14, 13, 12, 11, 11, 15, 12, 10, 10, 14, 11, 9, 13, 15, 9, 9, 11, 11, 5, 10, 8, 7, 8, 8, 9,
	9, 8, 6, 17, 10, 15, 17, 15, 15, 15, 14, 10, 10, 7, 4, 5, 7, 10, 5, 3, 5, 9, 9, 12, 11, 12, 12,
	10, 19, 20, 21, 23, 28, 25, 23, 24, 23, 21, 13, 9, 13, 9, 11, 8, 13, 12, 10, 8, 8, 7, 7, 8, 7, 9,
	11, 7, 7, 10, 8, 9, 7, 8, 7, 7, 11, 11, 10, 9, 8, 9, 9, 10, 11, 8, 9, 6, 11, 9, 10, 6, 9, 7, 8, 5,
	8, 7, 4, 8, 11, 7, 7, 8, 9, 8, 9, 9, 8, 7, 12, 8, 6, 13, 15, 13, 14, 16, 13, 24, 27, 25, 26, 24,
	27, 29, 16, 10, 16, 19, 22, 10, 5, 11, 10, 9, 7, 9, 11, 7, 8, 9, 9, 8, 7, 9, 9, 8, 11, 8, 11, 9,
	9, 9, 8, 8, 10, 5, 7, 9, 13, 7, 12, 12, 11, 14, 13, 13, 16, 18, 21, 20, 13, 9, 10, 10, 9, 6, 8, 7,
	11, 8, 10, 9, 9, 6, 8, 5, 5, 7, 7, 15, 20, 16, 24, 21, 23, 17, 18, 26, 18, 24, 21, 22, 24, 23, 28,
	25, 34, 26, 23, 8, 7, 6, 5, 6, 5, 10, 4, 6, 7, 8, 5, 6, 7, 9, 8, 7, 7, 9, 9, 5, 7, 7, 5, 12, 14,
	20, 26, 18, 27, 27, 30, 14, 18, 13, 15, 19, 19, 29, 28, 26, 20, 25, 31, 30, 26, 30, 40, 31, 23,
	29, 27, 23, 27, 31, 26, 26, 26, 25, 26, 17, 16, 25, 17, 14, 14
];

export type Verse = { surah: number; ayah: number };

export const versesIn = (surah: number): number => VERSES[surah - 1] ?? 0;
export const surahName = (surah: number): string => SURAHS[surah - 1] ?? '';

const SURAH_START = VERSES.map((_, at) => VERSES.slice(0, at).reduce((sum, n) => sum + n, 0));
const PAGE_START = [0];
for (const n of PAGE_VERSES) PAGE_START.push(PAGE_START[PAGE_START.length - 1] + n);

export const TOTAL_VERSES = 6236;
export const TOTAL_PAGES = 604;

/** 0 for the first verse of the Quran, 6235 for the last. */
export const verseIndex = ({ surah, ayah }: Verse): number => SURAH_START[surah - 1] + ayah - 1;

export function verseAt(index: number): Verse {
	const at = Math.min(Math.max(index, 0), TOTAL_VERSES - 1);
	let surah = 114;
	while (SURAH_START[surah - 1] > at) surah -= 1;
	return { surah, ayah: at - SURAH_START[surah - 1] + 1 };
}

export function pageOf(verse: Verse): number {
	const at = verseIndex(verse);
	let page = TOTAL_PAGES;
	while (PAGE_START[page - 1] > at) page -= 1;
	return page;
}

/** The first and last verse of a page. */
export const pageVerses = (page: number): { from: Verse; to: Verse } => ({
	from: verseAt(PAGE_START[page - 1]),
	to: verseAt((PAGE_START[page] ?? TOTAL_VERSES) - 1)
});

/** The juz a page belongs to. Two of them start one page earlier than the pattern. */
export const juzOf = (page: number): number =>
	page === 121 ? 7 : page === 201 ? 11 : Math.min(30, Math.max(1, Math.ceil((page - 1) / 20)));
