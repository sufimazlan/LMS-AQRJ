import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { BusinessUnitRow, DocumentRow } from '#lib/supabase/database.types.js';
import { formatClock, formatDay } from './dates.js';
import { formatRM } from './money.js';
import { lineTotal } from './pricing.js';

/**
 * Draws a quotation or invoice as an A4 PDF, in Malay. Import dynamically.
 * `logo` is a PNG; the cleaning business has none and gets a text heading.
 */
const A4: [number, number] = [595.28, 841.89];
const MARGIN = 44;
const WIDTH = A4[0] - MARGIN * 2;

const INK = rgb(0.11, 0.14, 0.13);
const SOFT = rgb(0.32, 0.37, 0.34);
const LINE = rgb(0.79, 0.84, 0.81);
const THEME = {
	aqrj: { main: rgb(0.059, 0.318, 0.196), tint: rgb(0.91, 0.945, 0.925) },
	cuci: { main: rgb(0.07, 0.27, 0.6), tint: rgb(0.91, 0.94, 0.985) }
};

// The built-in PDF letters cover Western European text. Anything else is
// replaced, so one unusual character never stops an invoice.
const EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
export const printable = (text: string): string =>
	[...text.normalize('NFC').replace(/[\t\u00A0\u202F]/g, ' ')]
		.map((c) => (/[\n\x20-\x7E\u00A1-\u00FF]/.test(c) || EXTRA.includes(c) ? c : '?'))
		.join('');

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
	return printable(text)
		.split('\n')
		.flatMap((paragraph) => {
			const lines: string[] = [];
			let line = '';
			for (let word of paragraph.split(' ')) {
				// A word longer than the column, such as a long address without spaces.
				while (font.widthOfTextAtSize(word, size) > width) {
					let cut = word.length - 1;
					while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > width) cut -= 1;
					if (line) lines.push(line);
					lines.push(word.slice(0, cut));
					line = '';
					word = word.slice(cut);
				}
				const next = line ? `${line} ${word}` : word;
				if (font.widthOfTextAtSize(next, size) > width) {
					lines.push(line);
					line = word;
				} else line = next;
			}
			return [...lines, line];
		});
}

const quantity = (q: number) => (Number.isInteger(q) ? String(q) : q.toFixed(2).replace(/0$/, ''));

export async function makePdf(
	doc: DocumentRow,
	unit: BusinessUnitRow,
	logo: ArrayBuffer | null
): Promise<Uint8Array<ArrayBuffer>> {
	const pdf = await PDFDocument.create();
	const plain = await pdf.embedFont(StandardFonts.Helvetica);
	const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
	const picture = logo ? await pdf.embedPng(logo) : null;
	const { main, tint } = THEME[doc.unit_id];
	const isInvoice = doc.kind === 'invois';
	const title = isInvoice ? 'INVOIS' : 'SEBUT HARGA';

	pdf.setTitle(`${title} ${doc.number}`);
	pdf.setAuthor(printable(unit.name));

	let page: PDFPage = pdf.addPage(A4);
	let y = A4[1] - MARGIN;

	const text = (
		value: string,
		x: number,
		at: number,
		size = 10,
		font = plain,
		color = INK,
		align: 'left' | 'right' = 'left'
	) => {
		const clean = printable(value).replace(/\n/g, ' ');
		const left = align === 'right' ? x - font.widthOfTextAtSize(clean, size) : x;
		page.drawText(clean, { x: left, y: at, size, font, color });
	};
	const paragraph = (
		value: string,
		x: number,
		width: number,
		size = 10,
		font = plain,
		color = INK
	) => {
		for (const line of wrap(value, font, size, width)) {
			room(size * 1.4);
			text(line, x, y, size, font, color);
			y -= size * 1.4;
		}
	};
	/** Starts a new page when the next part would not fit. */
	function room(height: number): void {
		if (y - height > MARGIN + 14) return;
		page = pdf.addPage(A4);
		y = A4[1] - MARGIN;
	}

	// Heading
	const headX = picture ? MARGIN + 66 : MARGIN;
	if (picture) page.drawImage(picture, { x: MARGIN, y: y - 54, width: 54, height: 54 });
	const top = y;
	y -= 14;
	for (const line of wrap(unit.name, bold, 15, 300)) {
		text(line, headX, y, 15, bold, main);
		y -= 18;
	}
	for (const value of [unit.address, [unit.phone, unit.email].filter(Boolean).join('  |  ')])
		if (value) paragraph(value, headX, 290, 9, plain, SOFT);

	text(title, A4[0] - MARGIN, top - 16, 20, bold, main, 'right');
	text(doc.number, A4[0] - MARGIN, top - 34, 11, bold, INK, 'right');
	y = Math.min(y, top - 62) - 6;
	page.drawRectangle({ x: MARGIN, y, width: WIDTH, height: 2.5, color: main });
	y -= 24;

	// Customer on the left, dates on the right
	const start = y;
	text('KEPADA', MARGIN, y, 8.5, bold, main);
	y -= 15;
	paragraph(doc.customer_name, MARGIN, 270, 11, bold);
	for (const value of [
		doc.customer_org,
		doc.customer_address,
		doc.customer_phone,
		doc.customer_email
	])
		if (value) paragraph(value, MARGIN, 270, 10, plain, SOFT);

	const facts: [string, string][] = [
		['Tarikh', formatDay(doc.issued_on, 'ms', 'medium')],
		[isInvoice ? 'Bayar sebelum' : 'Sah sehingga', formatDay(doc.due_on, 'ms', 'medium')]
	];
	if (doc.service_on) {
		facts.push([
			doc.unit_id === 'cuci' ? 'Tarikh servis' : 'Tarikh guna',
			formatDay(doc.service_on, 'ms', 'medium')
		]);
		const clock = [doc.service_from, doc.service_to]
			.filter((time) => time !== null)
			.map((time) => formatClock(time, 'ms'))
			.join(' - ');
		if (clock) facts.push(['Masa', clock]);
	}
	let factY = start;
	for (const [name, value] of facts) {
		text(name, 360, factY, 10, plain, SOFT);
		text(value, A4[0] - MARGIN, factY, 10, bold, INK, 'right');
		factY -= 16;
	}
	y = Math.min(y, factY) - 4;
	if (doc.service_place) {
		text('TEMPAT', MARGIN, y, 8.5, bold, main);
		y -= 14;
		paragraph(doc.service_place, MARGIN, WIDTH, 10);
		y -= 6;
	}
	y -= 8;

	// Lines
	const columns = { d: MARGIN + 10, q: 372, u: 458, t: A4[0] - MARGIN - 10 };
	const tableHead = () => {
		page.drawRectangle({ x: MARGIN, y: y - 7, width: WIDTH, height: 24, color: main });
		const white = rgb(1, 1, 1);
		text('Perkara', columns.d, y, 10, bold, white);
		text('Kuantiti', columns.q, y, 10, bold, white, 'right');
		text('Harga (RM)', columns.u, y, 10, bold, white, 'right');
		text('Jumlah (RM)', columns.t, y, 10, bold, white, 'right');
		y -= 25;
	};
	const number = (sen: number) => formatRM(sen).replace('RM', '');
	room(80);
	tableHead();
	for (const item of doc.items) {
		const lines = wrap(item.d, plain, 10, 255);
		const height = lines.length * 14 + 10;
		if (y - height < MARGIN + 14) {
			room(A4[1]);
			tableHead();
		}
		lines.forEach((line, i) => text(line, columns.d, y - i * 14, 10));
		text(quantity(item.q), columns.q, y, 10, plain, INK, 'right');
		text(number(item.u), columns.u, y, 10, plain, INK, 'right');
		text(number(lineTotal(item)), columns.t, y, 10, plain, INK, 'right');
		y -= height - 4;
		page.drawLine({
			start: { x: MARGIN, y: y + 8 },
			end: { x: MARGIN + WIDTH, y: y + 8 },
			thickness: 0.6,
			color: LINE
		});
		y -= 8;
	}

	// Totals
	room(110);
	const total = (name: string, sen: number, font = plain) => {
		text(name, columns.u, y, 10.5, font, INK, 'right');
		text(number(sen), columns.t, y, 10.5, font, INK, 'right');
		y -= 17;
	};
	y -= 4;
	if (doc.discount_sen > 0) {
		total('Jumlah kecil', doc.subtotal_sen);
		total('Diskaun', -doc.discount_sen);
	}
	page.drawRectangle({ x: 330, y: y - 10, width: A4[0] - MARGIN - 330, height: 26, color: tint });
	text('JUMLAH', columns.u, y - 1, 12, bold, main, 'right');
	text(formatRM(doc.total_sen), columns.t, y - 1, 12, bold, main, 'right');
	y -= 28;
	if (isInvoice && doc.paid_sen > 0) {
		total('Telah dibayar', doc.paid_sen);
		total('Baki perlu dibayar', doc.total_sen - doc.paid_sen, bold);
	}

	// A paid invoice doubles as the receipt.
	if (doc.status === 'dibayar' || doc.status === 'batal') {
		const stamp = doc.status === 'dibayar' ? 'TELAH DIBAYAR' : 'DIBATALKAN';
		const color = doc.status === 'dibayar' ? main : rgb(0.7, 0.13, 0.13);
		const width = bold.widthOfTextAtSize(stamp, 18) + 28;
		const at = y + (doc.paid_sen > 0 ? 34 : 0);
		page.drawRectangle({
			x: MARGIN,
			y: at - 10,
			width,
			height: 34,
			borderColor: color,
			borderWidth: 2
		});
		text(stamp, MARGIN + 14, at, 18, bold, color);
	}
	y -= 16;

	const section = (name: string, value: string) => {
		if (!value.trim()) return;
		room(44);
		text(name, MARGIN, y, 8.5, bold, main);
		y -= 14;
		paragraph(value, MARGIN, WIDTH, 9.5);
		y -= 10;
	};
	if (isInvoice && doc.status === 'baharu' && unit.bank_account_no) {
		section(
			'CARA BAYARAN',
			`${unit.bank_name}  ${unit.bank_account_no}\n${unit.bank_account_name || unit.name}\nSila nyatakan ${doc.number} sebagai rujukan.`
		);
	}
	section('CATATAN', doc.note);
	section('TERMA', isInvoice ? unit.invoice_terms : unit.quote_terms);

	const pages = pdf.getPages();
	pages.forEach((sheet, index) => {
		page = sheet;
		const foot = 'Dokumen ini dijana oleh komputer. Tandatangan tidak diperlukan.';
		text(foot, MARGIN, 26, 8, plain, SOFT);
		if (pages.length > 1)
			text(`${index + 1} / ${pages.length}`, A4[0] - MARGIN, 26, 8, plain, SOFT, 'right');
	});

	return (await pdf.save()) as Uint8Array<ArrayBuffer>;
}

/** AQRJ/INV/2026/002 for Kolej Contoh becomes "AQRJ-INV-2026-002 Kolej Contoh.pdf". */
export const pdfName = (doc: DocumentRow): string =>
	`${doc.number.replaceAll('/', '-')} ${doc.customer_name.replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 40)}`.trim() +
	'.pdf';
