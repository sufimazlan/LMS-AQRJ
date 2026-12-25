import { addDays, isDay, today, type Day } from './dates.js';

/**
 * Turns the raw text of a scanned receipt into suggestions. They are only
 * suggestions: the person always checks them before anything is saved.
 */
export type ReceiptGuess = {
	totalSen: number | null;
	/** Other amounts on the receipt, most likely first, offered as one-tap choices. */
	amounts: number[];
	day: Day | null;
	party: string;
	refNo: string;
	category: ExpenseGuess;
};

export type ExpenseGuess = 'bil' | 'barang' | 'minyak' | 'makanan' | 'iklan' | 'perisian' | null;

// Letters that a scanner commonly reads in place of digits.
const LOOKALIKE: Record<string, string> = {
	O: '0',
	o: '0',
	D: '0',
	l: '1',
	I: '1',
	S: '5',
	B: '8'
};
const AMOUNT =
	/(?<![\d.,/:-])(?:RM|MYR|R[MN])?\s?([\dOoDlISB]{1,3}(?:[, ][\dOoDlISB]{3})+|[\dOoDlISB]{1,6})\s?[.,]\s?([\dOoDlISB]{2})(?![\d/:-]|[.,]\d)/g;

function amountsIn(line: string): number[] {
	const found: number[] = [];
	for (const [, whole, cents] of line.matchAll(AMOUNT)) {
		const digits = (text: string) => text.replace(/[OoDlISB]/g, (c) => LOOKALIKE[c]);
		// At least one real digit, so that words are not read as numbers.
		if (!/\d/.test(whole + cents)) continue;
		const sen = Number(digits(whole).replace(/[, ]/g, '')) * 100 + Number(digits(cents));
		if (sen > 0 && sen <= 100_000_00) found.push(sen);
	}
	return found;
}

const NOT_TOTAL =
	/sub\s?-?total|jumlah kecil|cash|tunai|change|baki|kembali|rounding|pelarasan|bundar|tax|cukai|sst|gst|disc|diskaun|saving|jimat|qty|kuantiti|item|deposit|tender|point|mata/i;

function totalScore(line: string): number {
	if (/sub\s?-?tot|jumlah kecil/i.test(line)) return 0;
	if (
		/(grand|nett?|final)\s*(total|amount|amt)|jumlah\s*(besar|bersih|perlu|akhir|bayaran|keseluruhan)|amount\s*(due|payable)|total\s*(due|payable|amount|amt|sales|rm|\(rm\)|incl)|perlu\s*dibayar/i.test(
			line
		)
	)
		return NOT_TOTAL.test(line.replace(/incl.*$/i, '')) && !/round|bundar/i.test(line) ? 2 : 5;
	if (/\bt[o0]ta[l1i]\b|\bjum[l1i]ah\b|\bamaun\b/i.test(line)) return NOT_TOTAL.test(line) ? 1 : 4;
	return 0;
}

function findTotal(lines: string[]): { total: number | null; amounts: number[] } {
	const all: number[] = [];
	let best: { score: number; sen: number } | null = null;

	lines.forEach((line, index) => {
		const here = amountsIn(line);
		all.push(...here);

		const score = totalScore(line);
		if (score === 0) return;
		// Some receipts print the amount on the line below the word "Total".
		const next = lines[index + 1] ?? '';
		const amounts =
			here.length > 0 ? here : totalScore(next) === 0 ? amountsIn(next).slice(0, 1) : [];
		if (amounts.length === 0) return;
		const sen = amounts[amounts.length - 1];
		// On equal terms the later line wins: totals after rounding come last.
		if (!best || score >= best.score) best = { score, sen };
	});

	const counts = new Map<number, number>();
	for (const sen of all) counts.set(sen, (counts.get(sen) ?? 0) + 1);
	const ranked = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)! || b - a);

	const picked = (best as { sen: number } | null)?.sen ?? null;
	// Without the word "Total", an amount printed twice is the best clue.
	const fallback =
		ranked.length > 0 && counts.get(ranked[0])! > 1 ? ranked[0] : Math.max(0, ...all) || null;
	const total = picked ?? fallback;
	return { total, amounts: ranked.filter((sen) => sen !== total).slice(0, 4) };
}

const MONTHS = [
	'jan',
	'feb',
	'ma[rc]',
	'apr',
	'me[iy]|may',
	'jun',
	'jul',
	'aug|ogo',
	'sep',
	'o[ck]t',
	'nov',
	'de[cs]|d[i1l]s'
];

function findDay(text: string, now: Day): Day | null {
	const found: { at: number; day: string }[] = [];
	const push = (at: number, y: string, mo: number, d: string) => {
		const year = y.length === 2 ? `20${y}` : y;
		found.push({ at, day: `${year}-${String(mo).padStart(2, '0')}-${d.padStart(2, '0')}` });
	};

	for (const x of text.matchAll(
		/(?<!\d)(\d{1,2})\s?[/.-]\s?(\d{1,2})\s?[/.-]\s?(20\d{2}|\d{2})(?!\d)/g
	))
		push(x.index, x[3], Number(x[2]), x[1]);
	for (const x of text.matchAll(/(?<!\d)(20\d{2})[/.-](\d{1,2})[/.-](\d{1,2})(?!\d)/g))
		push(x.index, x[1], Number(x[2]), x[3]);
	MONTHS.forEach((name, i) => {
		const pattern = new RegExp(
			`(?<!\\d)(\\d{1,2})[\\s-]*(?:${name})[a-z]*[\\s.,'-]*(20\\d{2}|\\d{2})(?!\\d)`,
			'gi'
		);
		for (const x of text.matchAll(pattern)) push(x.index, x[2], i + 1, x[1]);
	});

	const oldest = addDays(now, -730);
	return (
		found
			.sort((a, b) => a.at - b.at)
			.map((f) => f.day)
			// `isDay` also refuses days such as 31 February.
			.find((day) => isDay(day) && addDays(day, 0) === day && day <= now && day >= oldest) ?? null
	);
}

const HEADING =
	/^(tax\s*)?(invoice|invois|receipt|resit|resit rasmi|official receipt|cash (bill|sale)|bil|bill|welcome|selamat datang|salinan|copy|original|asal|customer copy|terima kasih|thank you)\b/i;
const COMPANY =
	/sdn\.?\s*bhd|enterprise|trading|kedai|restoran|pasar|mart|shop|store|hardware|berhad|\bbhd\b|resources|klinik|farmasi|stesen/i;
const NOT_NAME =
	/\b(tel|fax|jalan|jln|lot|no\.?\s*\d|taman|kampung|date|tarikh|time|masa|cashier|juruwang|www\.|http|@|co\.?\s*(no|reg)|reg\.?\s*no|sst\s*(id|no)|gst\s*(id|no))\b/i;

function tidyName(line: string): string {
	return (
		line
			.replace(/\([^)]*\d[^)]*\)?/g, ' ') // company registration number in brackets
			.replace(/[^\p{L}\p{N}&.,'’()/ -]/gu, ' ')
			.replace(/\s+/g, ' ')
			.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}.)]+$/gu, '')
			// Paper edges are read as stray letters: "i KEDAI ALI Ia" is "KEDAI ALI".
			.replace(/^(?:(?:\p{L}|\d|\p{Lu}?\p{Ll})\s)+/u, '')
			.replace(/(?:\s(?:\p{L}|\d|\p{Lu}?\p{Ll}))+$/u, '')
			.slice(0, 80)
	);
}

function findParty(lines: string[]): string {
	const top = lines
		.slice(0, 9)
		.map(tidyName)
		.filter((line) => (line.match(/\p{L}/gu)?.length ?? 0) >= 4 && !HEADING.test(line))
		.filter((line) => COMPANY.test(line) || !NOT_NAME.test(line));

	// The shop name is normally the first line. A line that says "Sdn Bhd" or
	// "Kedai" wins only when the first line looks like a misread logo.
	const first = top[0] ?? '';
	const clean = /^[\p{L}&.' -]+$/u.test(first) && /\p{L}{4}/u.test(first);
	return clean || COMPANY.test(first) ? first : (top.find((line) => COMPANY.test(line)) ?? first);
}

function findRef(lines: string[]): string {
	const pattern =
		/(?:invoice|invois|inv|receipt|resit|rcpt|bill|bil|doc|trans(?:action)?|order|slip)\s*(?:no|num|number|nombor|id|#)?\s*[.:#]*\s*([A-Z0-9][A-Z0-9/-]{3,24})/i;
	for (const line of lines) {
		const match = pattern.exec(line);
		if (match && /\d/.test(match[1]) && !/^\d{1,2}[/-]\d{1,2}[/-]/.test(match[1])) return match[1];
	}
	return '';
}

const CATEGORY_CLUES: [Exclude<ExpenseGuess, null>, RegExp][] = [
	[
		'bil',
		/tenaga nasional|\btnb\b|lembaga air|air perak|indah water|unifi|telekom|maxis|celcom|\bdigi\b|u mobile|astro|majlis perbandaran/i
	],
	['minyak', /petronas|petron|shell|bhp|caltex|\bron ?9[57]\b|diesel|stesen minyak/i],
	['iklan', /facebook|meta platforms|google ads|tiktok|printing|percetakan|banner|bunting/i],
	['perisian', /cloudflare|supabase|namecheap|canva|zernio|hosting|domain/i],
	[
		'makanan',
		/restoran|restaurant|cafe|kafe|katering|catering|bakery|roti|kopitiam|makan|nasi|\bkfc\b|mcdonald|zus coffee/i
	],
	[
		'barang',
		/mr\.?\s?d\.?i\.?y|eco.?shop|hardware|perabot|alat tulis|stationery|popular|lotus|mydin|aeon|econsave|billion|watsons|guardian|pasaraya|supermarket|mart|shopee|lazada|detergen|sabun|clorox|mop/i
	]
];

export function readReceipt(text: string, now: Day = today()): ReceiptGuess {
	const lines = text
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean);
	const { total, amounts } = findTotal(lines);

	return {
		totalSen: total,
		amounts,
		day: findDay(lines.join('\n'), now),
		party: findParty(lines),
		refNo: findRef(lines),
		category: CATEGORY_CLUES.find(([, clue]) => clue.test(text))?.[0] ?? null
	};
}
