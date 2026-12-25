// The plans and their prices. Apart from site.ts, so that app pages do not carry the home page's words.

import type { PlanId } from './plan-order.js';

export * from './plan-order.js';

export type Plan = {
	id: PlanId;
	name: string;
	/** Ringgit a month. 0 means free. */
	priceRm: number;
	summary: string;
	features: string[];
	highlight?: boolean;
};

export const PLANS: readonly Plan[] = [
	{
		id: 'percuma',
		name: 'Percuma',
		priceRm: 0,
		summary: 'Cuba dahulu. Tiada kad, tiada bayaran.',
		features: ['Tahap 1 dan 2', 'Video pelajaran pendek', 'Kuiz dan jejak kemajuan']
	},
	{
		id: 'asas',
		name: 'Asas',
		priceRm: 29,
		summary: 'Separuh pertama silibus: daripada kenal huruf hingga lancar Iqra’.',
		features: ['Tahap 1 hingga 4', 'Semua dalam pelan Percuma', 'Semakan bacaan oleh ustazah']
	},
	{
		id: 'penuh',
		name: 'Penuh',
		priceRm: 49,
		summary: 'Silibus penuh: Iqra’, tajwid, tilawah dan hafazan.',
		features: ['Semua 8 tahap', 'Semua dalam pelan Asas', 'Kelas talaqqi langsung dan sijil'],
		highlight: true
	}
];
