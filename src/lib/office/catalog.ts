import type { Direction, DocKind, UnitId } from '#lib/supabase/database.types.js';
import { m } from '#lib/paraglide/messages.js';

/**
 * The words behind the ids in the database. To add a category: add it here, in
 * messages/*.json, and to the check on `transactions` in a new migration.
 */
export const UNITS: UnitId[] = ['aqrj', 'cuci'];

export const unitLabel = (id: UnitId): string =>
	id === 'aqrj' ? m.urus_unit_aqrj() : m.urus_unit_cuci();

const INCOME: Record<UnitId, string[]> = {
	aqrj: ['yuran', 'sewa', 'program', 'ebook', 'derma', 'lain'],
	cuci: ['servis', 'lain']
};

const EXPENSE: Record<UnitId, string[]> = {
	aqrj: ['barang', 'bil', 'gaji', 'makanan', 'premis', 'minyak', 'iklan', 'perisian', 'lain'],
	cuci: ['barang', 'gaji', 'minyak', 'iklan', 'bil', 'lain']
};

export const categoriesFor = (unit: UnitId, direction: Direction): string[] =>
	(direction === 'masuk' ? INCOME : EXPENSE)[unit];

const CATEGORY: Record<string, () => string> = {
	yuran: m.urus_cat_yuran,
	sewa: m.urus_cat_sewa,
	program: m.urus_cat_program,
	ebook: m.urus_cat_ebook,
	servis: m.urus_cat_servis,
	derma: m.urus_cat_derma,
	gaji: m.urus_cat_gaji,
	premis: m.urus_cat_premis,
	bil: m.urus_cat_bil,
	barang: m.urus_cat_barang,
	minyak: m.urus_cat_minyak,
	makanan: m.urus_cat_makanan,
	iklan: m.urus_cat_iklan,
	perisian: m.urus_cat_perisian,
	lain: m.urus_cat_lain
};

export const categoryLabel = (id: string): string => CATEGORY[id]?.() ?? id;

export const METHODS = ['tunai', 'duitnow', 'pindahan', 'fpx', 'kad', 'lain'] as const;

const METHOD: Record<string, () => string> = {
	tunai: m.urus_method_tunai,
	duitnow: m.urus_method_duitnow,
	pindahan: m.urus_method_pindahan,
	fpx: m.urus_method_fpx,
	kad: m.urus_method_kad,
	lain: m.urus_method_lain
};

export const methodLabel = (id: string): string => METHOD[id]?.() ?? id;

export const directionLabel = (direction: Direction): string =>
	direction === 'masuk' ? m.urus_in() : m.urus_out();

export const kindLabel = (kind: DocKind): string =>
	kind === 'invois' ? m.urus_invoice() : m.urus_quote();
