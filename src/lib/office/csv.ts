import type { TransactionRow } from '#lib/supabase/database.types.js';
import { categoryLabel, methodLabel, unitLabel } from './catalog.js';

function cell(value: string | number): string {
	let text = String(value);
	// A leading = + - @ would run as a formula in Excel.
	if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
	return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** One row per transaction, ready for Excel. Voided rows are included and marked. */
export function toCsv(rows: TransactionRow[], names: Map<string, string>): string {
	const head = [
		'Tarikh',
		'Perniagaan',
		'Masuk (RM)',
		'Keluar (RM)',
		'Kategori',
		'Kaedah',
		'Nama',
		'Rujukan',
		'Catatan',
		'Direkod oleh',
		'Disemak',
		'Dibatalkan'
	];
	const body = rows.map((row) => [
		row.occurred_on,
		unitLabel(row.unit_id),
		row.direction === 'masuk' ? (row.amount_sen / 100).toFixed(2) : '',
		row.direction === 'keluar' ? (row.amount_sen / 100).toFixed(2) : '',
		categoryLabel(row.category),
		methodLabel(row.method),
		row.party,
		row.ref_no,
		row.note,
		names.get(row.created_by) ?? '',
		row.reviewed_at ? 'Ya' : 'Belum',
		row.voided_at ? `Ya: ${row.void_reason ?? ''}` : ''
	]);
	// The first character tells Excel that the file is UTF-8.
	return `\uFEFF${[head, ...body].map((line) => line.map(cell).join(',')).join('\r\n')}`;
}
