import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { encode } from 'uqr';
import { printable } from '#lib/office/pdf.js';
import { cardText } from './card.js';

/**
 * Student cards on A4, ten to a page, at the size of a bank card so that they fit an ordinary
 * holder. Import dynamically. `logo` is a PNG.
 */
const MM = 72 / 25.4;
const CARD = { w: 85.6 * MM, h: 54 * MM };
const GAP = 4 * MM;
const PAGE: [number, number] = [595.28, 841.89];
const LEFT = (PAGE[0] - CARD.w * 2 - GAP) / 2;
const TOP = (PAGE[1] - CARD.h * 5 - GAP * 4) / 2;
const BRAND = rgb(0.165, 0.051, 0.271);
const SOFT = rgb(0.33, 0.3, 0.38);

export async function makeCards(
	students: { name: string; card_code: string; className: string }[],
	logo: ArrayBuffer | null
): Promise<Uint8Array<ArrayBuffer>> {
	const pdf = await PDFDocument.create();
	const plain = await pdf.embedFont(StandardFonts.Helvetica);
	const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
	const picture = logo ? await pdf.embedPng(logo) : null;
	pdf.setTitle('Kad pelajar AQRJ');

	/** The words on at most `most` lines, the last one cut short when it does not fit. */
	const lines = (value: string, size: number, width: number, most: number) => {
		const out = [''];
		for (const word of printable(value).split(/\s+/)) {
			const next = out[out.length - 1] ? `${out[out.length - 1]} ${word}` : word;
			if (bold.widthOfTextAtSize(next, size) <= width || !out[out.length - 1])
				out[out.length - 1] = next;
			else out.push(word);
		}
		const kept = out.slice(0, most);
		if (out.length > most) kept[most - 1] += ' ...';
		return kept.map((line) => {
			while (bold.widthOfTextAtSize(line, size) > width) line = line.slice(0, -1);
			return line;
		});
	};

	let page = pdf.addPage(PAGE);
	students.forEach((student, index) => {
		const place = index % 10;
		if (index > 0 && place === 0) page = pdf.addPage(PAGE);
		const x = LEFT + (place % 2) * (CARD.w + GAP);
		const y = PAGE[1] - TOP - CARD.h - Math.floor(place / 2) * (CARD.h + GAP);

		page.drawRectangle({
			x,
			y,
			width: CARD.w,
			height: CARD.h,
			borderColor: rgb(0.74, 0.71, 0.8),
			borderWidth: 0.6
		});
		page.drawRectangle({ x, y: y + CARD.h - 34, width: CARD.w, height: 34, color: BRAND });
		if (picture) {
			page.drawCircle({ x: x + 23, y: y + CARD.h - 17, size: 14.5, color: rgb(1, 1, 1) });
			page.drawImage(picture, { x: x + 11, y: y + CARD.h - 29, width: 24, height: 24 });
		}
		page.drawText('Akademi Quran Raudhatul Jannah', {
			x: x + (picture ? 42 : 10),
			y: y + CARD.h - 21,
			size: 10.5,
			font: bold,
			color: rgb(1, 1, 1)
		});

		const { size, data } = encode(cardText(student.card_code), { ecc: 'M', border: 0 });
		const side = 88;
		const dot = side / size;
		const left = x + CARD.w - side - 12;
		const bottom = y + (CARD.h - 34 - side) / 2;
		// One rectangle for each run of dark squares, so that no white hairlines show in print.
		data.forEach((row, line) => {
			for (let from = 0; from < size; from += 1) {
				if (!row[from]) continue;
				let to = from;
				while (to + 1 < size && row[to + 1]) to += 1;
				page.drawRectangle({
					x: left + from * dot,
					y: bottom + side - (line + 1) * dot,
					width: (to - from + 1) * dot,
					height: dot + 0.1
				});
				from = to;
			}
		});

		const room = CARD.w - side - 32;
		const name = lines(student.name, 14, room, 3);
		name.forEach((line, at) =>
			page.drawText(line, { x: x + 10, y: y + CARD.h - 56 - at * 17, size: 14, font: bold })
		);
		lines(student.className, 9, room, 2).forEach((line, at) =>
			page.drawText(line, {
				x: x + 10,
				y: y + CARD.h - 60 - name.length * 17 - at * 11,
				size: 9,
				font: plain,
				color: SOFT
			})
		);
		page.drawText('Imbas di pintu kelas', {
			x: x + 10,
			y: y + 10,
			size: 8,
			font: plain,
			color: SOFT
		});
	});
	return (await pdf.save()) as Uint8Array<ArrayBuffer>;
}
