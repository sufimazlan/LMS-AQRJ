/** Money is always a whole number of sen. Ringgit text exists only on the screen. */

const MAX_SEN = 100_000_000;

/** Reads "1,234.50", "RM 12", "12.5". Returns null for anything that is not a sensible amount. */
export function parseRinggit(text: string): number | null {
	const clean = text.replace(/^\s*(rm|myr)\s*/i, '').replace(/[\s,]/g, '');
	const match = /^(\d{1,7})(?:\.(\d{0,2}))?$/.exec(clean);
	if (!match) return null;

	const sen = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
	return sen > 0 && sen <= MAX_SEN ? sen : null;
}

/** 123456 becomes "RM1,234.56". */
export function formatRM(sen: number): string {
	const sign = sen < 0 ? '-' : '';
	const [ringgit, cents] = (Math.abs(Math.round(sen)) / 100).toFixed(2).split('.');
	return `${sign}RM${ringgit.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${cents}`;
}

/** 12000 becomes "120.00", ready to be edited in a field. */
export function toField(sen: number): string {
	return (sen / 100).toFixed(2);
}
