import { describe, expect, it } from 'vitest';
import { readReceipt } from './receipt.js';

const NOW = '2026-12-23';

describe('readReceipt', () => {
	it('reads a shop receipt with cash, change and rounding', () => {
		const guess = readReceipt(
			`MR D.I.Y. (M) SDN BHD (860671-D)
LOT 12, TAMAN SEJATI, 32000 SITIAWAN
TEL: 05-1234567
INVOICE NO: 0012-334455
DATE: 21/12/2026  14:32
MOP SET         1 X 19.90    19.90
SABUN LANTAI    2 X 7.80     15.60
SUB TOTAL                    35.50
ROUNDING                      0.00
TOTAL RM                     35.50
CASH                         50.00
CHANGE                       14.50`,
			NOW
		);
		expect(guess).toMatchObject({
			totalSen: 3550,
			day: '2026-12-21',
			party: 'MR D.I.Y. M SDN BHD'.replace(' M ', ' (M) '),
			refNo: '0012-334455',
			category: 'barang'
		});
	});

	it('reads a Malay utility bill', () => {
		const guess = readReceipt(
			`TENAGA NASIONAL BERHAD
Bil Elektrik Anda
No. Invois: 88123456
Tarikh Bil: 05 Dis 2026
Tunggakan RM 0.00
Caj Semasa RM 186.25
Jumlah Perlu Dibayar RM 186.25`,
			NOW
		);
		expect(guess).toMatchObject({ totalSen: 18625, day: '2026-12-05', category: 'bil' });
		expect(guess.party).toBe('TENAGA NASIONAL BERHAD');
	});

	it('prefers the total after rounding', () =>
		expect(
			readReceipt('Total 20.02\nRounding -0.02\nNett Total 20.00\nCash 50.00', NOW).totalSen
		).toBe(2000));

	it('finds an amount on the line below', () =>
		expect(readReceipt('KEDAI ALI\nJUMLAH\nRM 45.00\nTUNAI 50.00', NOW).totalSen).toBe(4500));

	it('repairs letters read as digits', () =>
		expect(readReceipt('T0TAL RM 1O8.S0', NOW).totalSen).toBe(10850));

	it('reads thousands', () =>
		expect(readReceipt('Grand Total: RM 1,250.00', NOW).totalSen).toBe(125000));

	it('falls back to the amount that appears twice', () =>
		expect(readReceipt('KEDAI ABU\nA 12.00\nB 30.00\n42.00\nVISA 42.00', NOW).totalSen).toBe(4200));

	it.each([
		['RESTORAN SELERA KAMPUNG\nTAMAN SEJATI, SITIAWAN\n4 TABLE 7 D', 'RESTORAN SELERA KAMPUNG'],
		['PETRONAS\nSTESEN MINYAK SITIAWAN Ia', 'PETRONAS'],
		['i HARMONI PERABOT TRADING P\nLOT 5', 'HARMONI PERABOT TRADING'],
		['7~ 3l%\nTAX INVOICE\nECO SHOP MARKETING SDN BHD', 'ECO SHOP MARKETING SDN BHD']
	])('finds the shop in %j', (text, party) => expect(readReceipt(text, NOW).party).toBe(party));

	it('ignores dates in the future and dates that do not exist', () => {
		expect(readReceipt('31/02/2026', NOW).day).toBeNull();
		expect(readReceipt('Expiry 01/01/2030\nDate 20-12-26', NOW).day).toBe('2026-12-20');
	});

	it('does not read a date or a phone number as money', () => {
		const guess = readReceipt('Tarikh 21.12.2026\nTel 05-691.22.33', NOW);
		expect(guess.totalSen).toBeNull();
	});

	it('gives empty suggestions for an unreadable photo', () =>
		expect(readReceipt('~~ .. ;', NOW)).toEqual({
			totalSen: null,
			amounts: [],
			day: null,
			party: '',
			refNo: '',
			category: null
		}));
});
